import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { z } from 'zod'

// Resolves credentials from the environment: ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN,
// or an `ant auth login` profile. Never hardcode a key.
const client = new Anthropic()

const MODEL = 'claude-haiku-4-5'

const ScoreSchema = z.object({
  score: z
    .number()
    .describe('Overall fit for the role, 0-100. 0 = no fit, 100 = ideal candidate.'),
  recommendation: z
    .enum(['strong_match', 'possible_match', 'weak_match', 'not_a_match'])
    .describe('Bucketed hiring recommendation.'),
  reasoning: z
    .string()
    .describe(
      'Two to four sentences explaining the score, referencing specific evidence from the candidate row.',
    ),
  strengths: z.array(z.string()).describe('Concrete ways the candidate meets the criteria.'),
  gaps: z
    .array(z.string())
    .describe('Concrete ways the candidate falls short, or unknowns the CSV does not answer.'),
})

const SYSTEM_INSTRUCTIONS = `You are screening job candidates against a role's criteria for a recruiter.

For each candidate you receive a set of CSV fields. Score how well that candidate fits the criteria.

Rules:
- Judge only on the evidence in the candidate's fields. Do not invent experience, skills, or history that is not stated.
- When a criterion cannot be evaluated because the CSV does not contain that information, say so in "gaps" rather than assuming the candidate fails or passes it.
- Weigh the required skills and years of experience most heavily, then location and salary fit.
- A candidate who meets every required skill and the experience bar should score in the 80-100 range. A candidate missing most required skills should score below 40.
- Salary: a candidate whose expectation is above the top of the range is a real concern; note it as a gap rather than zeroing the score.
- Be calibrated and specific. Do not inflate scores to be encouraging, and do not deflate them to seem rigorous. Cite the actual field values that drove your score.
- Score each candidate on their own merits against the criteria, not relative to other candidates you have seen.`

function criteriaBlock(criteria) {
  const range =
    criteria.salaryMin || criteria.salaryMax
      ? `${criteria.salaryMin || 'no minimum'} to ${criteria.salaryMax || 'no maximum'}`
      : 'not specified'

  return `<role_criteria>
Job title: ${criteria.jobTitle || 'not specified'}
Required skills: ${criteria.requiredSkills || 'not specified'}
Minimum years of experience: ${criteria.minYearsExperience || 'not specified'}
Location: ${criteria.location || 'not specified'}
Salary range: ${range}
${criteria.notes ? `Additional notes: ${criteria.notes}` : ''}
</role_criteria>`
}

function candidateBlock(candidate) {
  const fields = Object.entries(candidate)
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '')
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n')

  return `<candidate>\n${fields || '(no data)'}\n</candidate>\n\nScore this candidate against the role criteria.`
}

export async function scoreCandidate(criteria, candidate) {
  // Haiku 4.5 predates the 4.6+ request surface: `output_config.effort` errors on it, and
  // the server-side `fallbacks` beta does not apply, so this is a plain non-beta call.
  //
  // The stable prefix (instructions + criteria) is kept in `system` with a cache
  // breakpoint, but Haiku 4.5 has a 4096-token minimum cacheable prefix and this one is
  // ~870 tokens, so nothing actually caches — measured cache read/write are both 0 across
  // repeat calls. The marker is left in place so caching resumes automatically on a
  // larger model or a longer rubric; it costs nothing while inactive.
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 16000,
    system: [
      { type: 'text', text: SYSTEM_INSTRUCTIONS },
      { type: 'text', text: criteriaBlock(criteria), cache_control: { type: 'ephemeral' } },
    ],
    output_config: {
      format: zodOutputFormat(ScoreSchema),
    },
    messages: [{ role: 'user', content: candidateBlock(candidate) }],
  })

  // A safety decline is an HTTP 200 with empty or partial `content`, so check stop_reason
  // before reading it.
  if (response.stop_reason === 'refusal') {
    const category = response.stop_details?.category ?? 'unspecified'
    throw new Error(`Claude declined to score this candidate (category: ${category}).`)
  }

  if (response.stop_reason === 'max_tokens') {
    throw new Error('Response was truncated before a complete score was returned.')
  }

  const text = response.content.find((block) => block.type === 'text')?.text
  if (!text) throw new Error('Claude returned no text content to parse.')

  const parsed = ScoreSchema.parse(JSON.parse(text))

  return {
    ...parsed,
    // Structured outputs cannot express numeric bounds, so clamp defensively.
    score: Math.max(0, Math.min(100, Math.round(parsed.score))),
    usage: {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      cacheReadInputTokens: response.usage.cache_read_input_tokens,
      cacheCreationInputTokens: response.usage.cache_creation_input_tokens,
    },
  }
}
