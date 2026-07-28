import Papa from 'papaparse'
import { candidateLabel, RECOMMENDATION_LABELS } from './candidates.js'

const COLUMNS = ['rank', 'candidate', 'score', 'recommendation', 'reasoning', 'strengths', 'gaps']

/**
 * Mirrors the on-screen table: scored candidates in rank order, then any that failed.
 * Failures keep a row (with an empty score) so the export accounts for every uploaded
 * candidate rather than silently dropping the ones that errored.
 */
export function buildResultsCsv({ scored, failed }, candidates) {
  const rows = [
    ...scored.map((entry, i) => ({
      rank: i + 1,
      candidate: candidateLabel(candidates[entry.index], entry.index),
      score: entry.data.score,
      recommendation:
        RECOMMENDATION_LABELS[entry.data.recommendation] ?? entry.data.recommendation,
      reasoning: entry.data.reasoning,
      strengths: (entry.data.strengths ?? []).join('; '),
      gaps: (entry.data.gaps ?? []).join('; '),
    })),
    ...failed.map((entry) => ({
      rank: '',
      candidate: candidateLabel(candidates[entry.index], entry.index),
      score: '',
      recommendation: 'Failed',
      reasoning: entry.error,
      strengths: '',
      gaps: '',
    })),
  ]

  return Papa.unparse(rows, { columns: COLUMNS })
}

export function resultsFileName(jobTitle) {
  const slug = (jobTitle ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const date = new Date().toISOString().slice(0, 10)
  return `${slug || 'candidate-screening'}-${date}.csv`
}

export function downloadCsv(csv, fileName) {
  // Leading BOM so Excel reads it as UTF-8 rather than the local ANSI codepage.
  const BOM = '﻿'
  const blob = new Blob([BOM, csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()

  URL.revokeObjectURL(url)
}
