import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { scoreCandidate } from './scoring.js'

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }))
app.use(express.json({ limit: '2mb' }))

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    // Report whether *some* credential source is present without echoing it.
    credentialsConfigured: Boolean(
      process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN,
    ),
  })
})

app.post('/api/score-candidate', async (req, res) => {
  const { criteria, candidate } = req.body ?? {}

  if (!criteria || typeof criteria !== 'object') {
    return res.status(400).json({ error: 'Request body must include a `criteria` object.' })
  }
  if (!candidate || typeof candidate !== 'object') {
    return res.status(400).json({ error: 'Request body must include a `candidate` object.' })
  }

  try {
    const result = await scoreCandidate(criteria, candidate)
    res.json(result)
  } catch (error) {
    // Surface the upstream status where there is one so the client can distinguish
    // "retry this" (429/5xx) from "fix the request" (4xx).
    const status = error?.status && error.status >= 400 && error.status < 600 ? error.status : 500
    console.error('[score-candidate]', error?.message ?? error)
    res.status(status).json({ error: error?.message ?? 'Scoring failed.' })
  }
})

app.listen(PORT, () => {
  console.log(`candidate-screener API listening on http://localhost:${PORT}`)
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    console.warn(
      'No ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN in the environment. ' +
        'Set one in .env, or run `ant auth login` to use a stored profile.',
    )
  }
})
