import { describe, expect, it } from 'vitest'
import { labelsToQuickStatements, reportToCsv, reportToWikitable } from '../exporters'
import type { GapItem, GapReportResponse } from '../../api'

const item: GapItem = {
  id: 'i1', report_id: 'r1', gap_type: 'article_gap', title: 'Fela Kuti', qid: 'Q1', wiki: 'enwiki',
  language: 'yo', score: 75, score_reasons: ['No article, yet.', 'Has "quotes"'], update_hints: [],
  evidence: {
    no_target_article: true, no_target_sitelink: true, missing_properties: [], source_reference_count: 1,
    location_match: true, notes: [], source_title: 'Fela Kuti', source_url: 'https://en.wikipedia.org/wiki/Fela_Kuti',
    translate_url: 'https://yo.wikipedia.org/wiki/Special:ContentTranslation?page=Fela_Kuti&from=en&to=yo',
    wikidata_url: 'https://www.wikidata.org/wiki/Q1',
  },
  edit_url: 'https://yo.wikipedia.org/w/index.php?title=Fela_Kuti&action=edit', created_at: '',
}
const report = {
  id: 'r1', status: 'completed', counts: {}, items: [item], created_at: '', completed_at: null, metadata: {},
  request: { topic: 'People from Lagos', wiki: 'enwiki', source_language: 'en', target_language: 'yo', limit: 10 },
} as GapReportResponse

describe('exporters', () => {
  it('builds CSV with escaping and a BOM', () => {
    const csv = reportToCsv([item])
    expect(csv.startsWith('﻿Title,')).toBe(true)
    expect(csv).toContain('"No article, yet. Has ""quotes"""')
    expect(csv.trim().split('\r\n')).toHaveLength(2)
  })

  it('builds a sortable wikitable with claim columns', () => {
    const wt = reportToWikitable(report, [item])
    expect(wt).toContain('{| class="wikitable sortable"')
    expect(wt).toContain('[[:en:Fela Kuti|Fela Kuti]] || [[d:Q1|Q1]] || Missing article || 75 || [https://yo.wikipedia.org/wiki/Special:ContentTranslation?page=Fela_Kuti&from=en&to=yo Translate] || || ')
    expect(wt.trim().endsWith('|}')).toBe(true)
  })

  it('builds QuickStatements label commands', () => {
    const qs = labelsToQuickStatements([
      { qid: 'Q1', lang: 'yo', label: ' Fẹlá "Aníkúlápó" ' },
      { qid: 'Q2', lang: 'ha', label: '' },
      { qid: 'bad', lang: 'ig', label: 'x' },
    ])
    expect(qs).toBe('Q1\tLyo\t"Fẹlá Aníkúlápó"')
  })
})
