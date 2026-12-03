import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  headers: { 'Content-Type': 'application/json' },
})

export interface Wiki {
  id: string
  language: string
  name: string
}

export interface GapReportRequest {
  topic: string
  location_qid?: string
  wiki: string
  source_language: string
  target_language: string
  limit: number
}

export interface Evidence {
  no_target_article: boolean
  no_target_sitelink: boolean
  missing_properties: string[]
  source_reference_count: number | null
  location_match: boolean
  notes: string[]
}

export type GapType = 'article_gap' | 'translation_gap' | 'wikidata_gap' | 'quality_gap'

export interface GapItem {
  id: string
  report_id: string
  gap_type: GapType
  title: string
  qid: string | null
  wiki: string
  language: string
  score: number
  score_reasons: string[]
  update_hints: string[]
  evidence: Evidence
  edit_url: string
  created_at: string
}

export interface GapReportResponse {
  id: string
  status: string
  request: GapReportRequest
  counts: Record<string, number>
  items: GapItem[]
  created_at: string
  completed_at: string | null
  metadata: Record<string, unknown>
}

export const wikisApi = {
  list: () => api.get<Wiki[]>('/wikis').then(r => r.data),
}

export const searchApi = {
  suggestions: (q: string, wiki: string) =>
    api.get<{ wiki: string; query: string; pages: unknown[] }>('/search/suggestions', { params: { q, wiki } }).then(r => r.data),
}

export const reportsApi = {
  create: (data: GapReportRequest) =>
    api.post<GapReportResponse>('/gap-reports', data).then(r => r.data),
  get: (id: string) =>
    api.get<GapReportResponse>(`/gap-reports/${id}`).then(r => r.data),
  listItems: (id: string, gapType?: string) =>
    api.get<GapItem[]>(`/gap-reports/${id}/items`, { params: { type: gapType } }).then(r => r.data),
  getItem: (id: string) =>
    api.get<GapItem>(`/gap-items/${id}`).then(r => r.data),
  delete: (id: string) =>
    api.delete<{ status: string; id: string }>(`/gap-reports/${id}`).then(r => r.data),
}

export default api