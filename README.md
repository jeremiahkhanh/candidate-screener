# Candidate Screener

Upload a CSV of candidates, define the job criteria, and Claude scores each candidate
against those criteria. Results come back as a ranked table with per-candidate reasoning,
strengths, and gaps.

## Setup

```sh
npm install
cp .env.example .env    # then add your ANTHROPIC_API_KEY
```

If you already authenticate with `ant auth login`, leave `ANTHROPIC_API_KEY` unset — the
SDK picks up the stored profile automatically.

## Run

```sh
npm run dev
```

That starts both processes: the Express API on `http://localhost:3001` and the Vite dev
server on `http://localhost:5173`. Open the Vite URL.

To run them separately: `npm run server` and `npm run web`.

Try it with `sample-candidates.csv` in the repo root against a role like
*Senior Backend Engineer* / `Go, PostgreSQL, Kubernetes` / 5 years / Austin, TX or remote /
$140,000–$180,000.

## Architecture

```
Browser (React)  ──/api/score-candidate──▶  Express (server/)  ──▶  Claude API
   CSV parsing, form, table                 holds the API key
```

**The API key is only ever on the server.** The browser never sees it — Vite proxies
`/api` to the Express process. This is why there's a backend at all: calling the Anthropic
API directly from React would ship your key to every visitor. (The SDK's
`dangerouslyAllowBrowser` flag exists but is exactly that.)

| File | Role |
| --- | --- |
| `server/index.js` | Express app, request validation, error mapping |
| `server/scoring.js` | Prompt construction and the Claude call |
| `src/lib/api.js` | Bounded-concurrency worker pool (4 at a time), progressive results |
| `src/lib/candidates.js` | Derives a display name from arbitrary CSV columns |
| `src/lib/exportCsv.js` | Builds and downloads the results CSV |
| `src/components/` | Criteria form, CSV uploader, ranked results table |

One candidate is scored per request, so the table fills in progressively and a single
failure doesn't sink the batch. Failed rows are listed separately at the bottom rather
than being ranked as low scorers.

## Exporting results

**Export CSV** in the results panel header downloads the ranked table as
`<job-title>-<date>.csv`, with columns `rank, candidate, score, recommendation, reasoning,
strengths, gaps`. Strengths and gaps are flattened to semicolon-separated lists.

Candidates that failed to score keep a row, with a blank rank and score, `Failed` as the
recommendation, and the error in the reasoning column — so the export accounts for every
uploaded candidate rather than silently dropping the ones that errored.

The file is written with a UTF-8 BOM so Excel opens it correctly instead of falling back
to the local ANSI codepage. The export contains only the columns above; it does not carry
through the original columns from your uploaded CSV.

## Model configuration

Set in `server/scoring.js`:

- **Model** — `claude-haiku-4-5`, the cheapest and fastest tier. Scoring is a judgment
  task, so expect coarser calibration than an Opus- or Sonnet-tier model would give.
  `claude-sonnet-5` is the middle option; `claude-opus-5` the most capable.
- **Structured outputs** — the response shape is enforced by a Zod schema
  (`ScoreSchema`), so the score, recommendation enum, reasoning, strengths, and gaps are
  guaranteed to parse.
- **No effort parameter.** `output_config.effort` errors on Haiku 4.5 — it arrived with
  the 4.6+ models. If you move to Sonnet 5 or Opus 5, add `effort: 'high'` back into
  `output_config` to control reasoning depth.
- **Prompt caching is inactive on this model.** The instructions and criteria sit in
  `system` behind a cache breakpoint, but Haiku 4.5 requires a 4096-token minimum prefix
  and this one is ~870 tokens, so nothing caches (measured: read and write both 0 across
  repeat calls). The marker is harmless and resumes working on a larger model or a longer
  rubric. Watch `usage.cacheReadInputTokens` to confirm.
- **No refusal fallbacks.** The server-side `fallbacks` beta is an Opus 5 / Fable 5
  feature and does not apply here, so this is a plain non-beta call. The
  `stop_reason === 'refusal'` guard is still in place.

## Scoring rubric

The rubric lives in `SYSTEM_INSTRUCTIONS` in `server/scoring.js` — edit it there. It
currently tells the model to weigh required skills and experience most heavily, to treat
missing CSV data as an explicit gap rather than a pass or fail, and to score each
candidate independently rather than relative to others in the batch.

## Caveats

- **Scores are not a hiring decision.** Treat them as a first-pass sort over a long list.
  The model only sees what's in the CSV, and it will say so in `gaps` when a criterion
  isn't answerable from the data.
- **Bias.** Any column you include influences the score. If your CSV carries names,
  ages, schools, or addresses, that data reaches the model. Consider stripping columns
  that shouldn't affect screening before uploading.
- No test suite.
