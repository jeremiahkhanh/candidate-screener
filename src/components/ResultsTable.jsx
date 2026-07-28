import { useMemo, useState } from 'react'
import { candidateLabel, RECOMMENDATION_LABELS } from '../lib/candidates.js'
import { buildResultsCsv, downloadCsv, resultsFileName } from '../lib/exportCsv.js'

function scoreTier(score) {
  if (score >= 80) return 'strong'
  if (score >= 60) return 'possible'
  if (score >= 40) return 'weak'
  return 'none'
}

function Row({ entry, rank, candidate }) {
  const [open, setOpen] = useState(false)
  const name = candidateLabel(candidate, entry.index)

  if (entry.status === 'error') {
    return (
      <tr className="row-error">
        <td>—</td>
        <td>{name}</td>
        <td colSpan="2">
          <span className="badge none">Failed</span>
        </td>
        <td>{entry.error}</td>
      </tr>
    )
  }

  const { score, recommendation, reasoning, strengths, gaps } = entry.data
  const tier = scoreTier(score)

  return (
    <>
      <tr>
        <td className="rank">{rank}</td>
        <td className="name">{name}</td>
        <td>
          <div className="score">
            <span className={`score-value ${tier}`}>{score}</span>
            <span className="score-bar" aria-hidden="true">
              <span className={`score-fill ${tier}`} style={{ width: `${score}%` }} />
            </span>
          </div>
        </td>
        <td>
          <span className={`badge ${tier}`}>
            {RECOMMENDATION_LABELS[recommendation] ?? recommendation}
          </span>
        </td>
        <td>
          <p className="reasoning">{reasoning}</p>
          {(strengths?.length > 0 || gaps?.length > 0) && (
            <button type="button" className="link" onClick={() => setOpen((v) => !v)}>
              {open ? 'Hide details' : 'Show strengths and gaps'}
            </button>
          )}
        </td>
      </tr>
      {open && (
        <tr className="detail">
          <td colSpan="5">
            <div className="detail-grid">
              <div>
                <h4>Strengths</h4>
                {strengths?.length ? (
                  <ul>
                    {strengths.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">None identified.</p>
                )}
              </div>
              <div>
                <h4>Gaps</h4>
                {gaps?.length ? (
                  <ul>
                    {gaps.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">None identified.</p>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

export default function ResultsTable({ results, candidates, jobTitle }) {
  // Rank by score; failures sink to the bottom so they never look like low scorers.
  const ranked = useMemo(() => {
    const entries = results.filter(Boolean)
    const scored = entries
      .filter((e) => e.status === 'scored')
      .sort((a, b) => b.data.score - a.data.score)
    const failed = entries.filter((e) => e.status === 'error')
    return { scored, failed }
  }, [results])

  if (ranked.scored.length === 0 && ranked.failed.length === 0) return null

  function handleExport() {
    downloadCsv(buildResultsCsv(ranked, candidates), resultsFileName(jobTitle))
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>
          <span className="step">3</span> Ranked results
        </h2>
        <button type="button" className="ghost" onClick={handleExport}>
          Export CSV
        </button>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Candidate</th>
              <th scope="col">Score</th>
              <th scope="col">Recommendation</th>
              <th scope="col">Reasoning</th>
            </tr>
          </thead>
          <tbody>
            {ranked.scored.map((entry, i) => (
              <Row
                key={entry.index}
                entry={entry}
                rank={i + 1}
                candidate={candidates[entry.index]}
              />
            ))}
            {ranked.failed.map((entry) => (
              <Row
                key={entry.index}
                entry={entry}
                rank={null}
                candidate={candidates[entry.index]}
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
