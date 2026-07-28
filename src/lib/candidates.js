const NAME_KEYS = ['name', 'full name', 'fullname', 'candidate', 'candidate name']
const FIRST_KEYS = ['first name', 'firstname', 'first']
const LAST_KEYS = ['last name', 'lastname', 'surname', 'last']

function pick(row, keys) {
  for (const [key, value] of Object.entries(row)) {
    if (keys.includes(key.trim().toLowerCase()) && String(value ?? '').trim()) {
      return String(value).trim()
    }
  }
  return ''
}

/**
 * CSV columns are whatever the recruiter's ATS exported, so derive a display name
 * instead of requiring a fixed schema.
 */
export function candidateLabel(row, index) {
  const direct = pick(row, NAME_KEYS)
  if (direct) return direct

  const composed = [pick(row, FIRST_KEYS), pick(row, LAST_KEYS)].filter(Boolean).join(' ')
  if (composed) return composed

  const firstFilled = Object.values(row).find((value) => String(value ?? '').trim())
  return firstFilled ? String(firstFilled).trim() : `Row ${index + 1}`
}

export const RECOMMENDATION_LABELS = {
  strong_match: 'Strong match',
  possible_match: 'Possible match',
  weak_match: 'Weak match',
  not_a_match: 'Not a match',
}
