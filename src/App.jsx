import { useRef, useState } from 'react'
import CriteriaForm from './components/CriteriaForm.jsx'
import CsvUploader from './components/CsvUploader.jsx'
import ResultsTable from './components/ResultsTable.jsx'
import { screenCandidates } from './lib/api.js'
import './App.css'

const EMPTY_CRITERIA = {
  jobTitle: '',
  requiredSkills: '',
  minYearsExperience: '',
  location: '',
  salaryMin: '',
  salaryMax: '',
  notes: '',
}

function App() {
  const [criteria, setCriteria] = useState(EMPTY_CRITERIA)
  const [candidates, setCandidates] = useState([])
  const [fileName, setFileName] = useState('')
  const [results, setResults] = useState([])
  const [running, setRunning] = useState(false)
  const abortRef = useRef(null)

  const completed = results.filter(Boolean).length
  const missing = []
  if (!criteria.jobTitle.trim()) missing.push('a job title')
  if (!criteria.requiredSkills.trim()) missing.push('required skills')
  if (candidates.length === 0) missing.push('a candidate CSV')
  const canRun = missing.length === 0 && !running

  function handleLoad({ rows, fileName: name }) {
    setCandidates(rows)
    setFileName(name)
    setResults([])
  }

  function handleClear() {
    setCandidates([])
    setFileName('')
    setResults([])
  }

  async function handleRun() {
    const controller = new AbortController()
    abortRef.current = controller
    setResults(new Array(candidates.length))
    setRunning(true)

    try {
      await screenCandidates({
        criteria,
        candidates,
        concurrency: 4,
        signal: controller.signal,
        onResult: (entry) =>
          setResults((prev) => {
            const next = [...prev]
            next[entry.index] = entry
            return next
          }),
      })
    } finally {
      setRunning(false)
      abortRef.current = null
    }
  }

  function handleStop() {
    abortRef.current?.abort()
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Candidate Screener</h1>
        <p>
          Score a CSV of candidates against your job criteria with Claude, ranked by fit with
          reasoning for every result.
        </p>
      </header>

      <CriteriaForm criteria={criteria} onChange={setCriteria} disabled={running} />

      <CsvUploader
        candidates={candidates}
        fileName={fileName}
        onLoad={handleLoad}
        onClear={handleClear}
        disabled={running}
      />

      <section className="panel run-panel">
        <div className="run-row">
          <button type="button" className="primary" onClick={handleRun} disabled={!canRun}>
            {running
              ? `Scoring… ${completed}/${candidates.length}`
              : `Score ${candidates.length || ''} candidate${candidates.length === 1 ? '' : 's'}`.trim()}
          </button>

          {running && (
            <button type="button" className="ghost" onClick={handleStop}>
              Stop
            </button>
          )}

          {!running && missing.length > 0 && (
            <p className="panel-hint">Add {missing.join(', ')} to start.</p>
          )}
        </div>

        {running && (
          <div className="progress" role="progressbar" aria-valuenow={completed} aria-valuemin={0} aria-valuemax={candidates.length}>
            <div
              className="progress-fill"
              style={{ width: `${candidates.length ? (completed / candidates.length) * 100 : 0}%` }}
            />
          </div>
        )}
      </section>

      <ResultsTable results={results} candidates={candidates} jobTitle={criteria.jobTitle} />
    </div>
  )
}

export default App
