import type { GapItem, GapReportResponse } from '../api'

export const GAP_LABELS: Record<string, string> = {
  article_gap: 'Missing article',
  translation_gap: 'Not linked / translation',
  wikidata_gap: 'Wikidata gap',
  quality_gap: 'Needs sources',
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  // BOM so Excel opens Yoruba/Igbo/Hausa characters correctly.
  return '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

export function reportToCsv(items: GapItem[]): string {
  const header = ['Title', 'Wikidata ID', 'Gap type', 'Score', 'Reasons', 'Source article', 'Translate link', 'Wikidata link', 'Edit link', 'Claimed by', 'Done']
  const rows = items.map(i => [
    i.title,
    i.qid ?? '',
    GAP_LABELS[i.gap_type] ?? i.gap_type,
    i.score,
    i.score_reasons.join(' '),
    i.evidence.source_url ?? '',
    i.evidence.translate_url ?? '',
    i.evidence.wikidata_url ?? '',
    i.edit_url,
    '',
    '',
  ])
  return toCsv([header, ...rows])
}

function wikiEscape(text: string): string {
  return text.replace(/\|/g, '&#124;').replace(/\[|\]/g, '')
}

/**
 * A sortable wikitable for an edit-a-thon / event page on Wikipedia or Meta.
 * Participants add their username in "Claimed by" so work is not duplicated.
 */
export function reportToWikitable(report: GapReportResponse, items: GapItem[]): string {
  const { source_language: src, target_language: tgt, topic } = report.request
  const lines = [
    `== Worklist: ${wikiEscape(topic)} (${src} → ${tgt}) ==`,
    `Generated with WikiScope. Add your username under "Claimed by" before you start, and tick "Done" when the article is published.`,
    '',
    '{| class="wikitable sortable"',
    '! # !! Article !! Wikidata !! Gap !! Score !! Start !! Claimed by !! Done',
  ]
  items.forEach((i, n) => {
    const title = wikiEscape(i.evidence.source_title || i.title)
    const article = i.evidence.source_title ? `[[:${src}:${title}|${title}]]` : title
    const wd = i.qid ? `[[d:${i.qid}|${i.qid}]]` : ''
    const start = i.evidence.translate_url
      ? `[${i.evidence.translate_url} Translate]`
      : `[${i.edit_url} Edit]`
    lines.push('|-')
    lines.push(`| ${n + 1} || ${article} || ${wd} || ${GAP_LABELS[i.gap_type] ?? i.gap_type} || ${i.score} || ${start} || || `)
  })
  lines.push('|}')
  return lines.join('\n') + '\n'
}

/** QuickStatements (v1) commands that add labels to Wikidata items. */
export function labelsToQuickStatements(entries: { qid: string; lang: string; label: string }[]): string {
  return entries
    .filter(e => /^Q\d+$/.test(e.qid) && e.label.trim())
    .map(e => `${e.qid}\tL${e.lang}\t"${e.label.trim().replace(/"/g, '').normalize('NFC')}"`)
    .join('\n')
}

export function downloadText(filename: string, text: string, mime = 'text/plain') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function slugify(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'report'
}
