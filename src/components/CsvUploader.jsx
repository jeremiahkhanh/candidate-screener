import { useRef, useState } from 'react'
import Papa from 'papaparse'

export default function CsvUploader({ candidates, fileName, onLoad, onClear, disabled }) {
  const inputRef = useRef(null)
  const [error, setError] = useState('')

  function handleFile(file) {
    if (!file) return
    setError('')

    Papa.parse(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (header) => header.trim(),
      complete: ({ data, errors, meta }) => {
        // Papa reports per-row issues without failing the parse; only bail if nothing usable came out.
        const rows = data.filter((row) =>
          Object.values(row).some((value) => String(value ?? '').trim()),
        )

        if (!meta.fields?.length) {
          setError('Could not read a header row from that file.')
          return
        }
        if (rows.length === 0) {
          setError('That file has a header but no candidate rows.')
          return
        }
        if (errors.length) {
          setError(`Parsed ${rows.length} rows, but ${errors.length} line(s) looked malformed.`)
        }

        onLoad({ rows, fileName: file.name, columns: meta.fields })
      },
      error: (parseError) => setError(parseError.message),
    })
  }

  return (
    <section className="panel">
      <h2>
        <span className="step">2</span> Candidate CSV
      </h2>

      <p className="panel-hint">
        Any columns work — the first row is treated as headers and every field is passed to Claude.
        A <code>name</code> column is used for display if present.
      </p>

      <div className="upload-row">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          disabled={disabled}
          onChange={(event) => {
            handleFile(event.target.files?.[0])
            // Reset so re-selecting the same filename still fires onChange.
            event.target.value = ''
          }}
        />
        {candidates.length > 0 && (
          <button type="button" className="ghost" onClick={onClear} disabled={disabled}>
            Clear
          </button>
        )}
      </div>

      {candidates.length > 0 && (
        <p className="loaded">
          Loaded <strong>{candidates.length}</strong> candidate
          {candidates.length === 1 ? '' : 's'} from <code>{fileName}</code>.
        </p>
      )}

      {error && <p className="error">{error}</p>}
    </section>
  )
}
