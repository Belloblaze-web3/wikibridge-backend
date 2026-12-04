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
  entity_type?: EntityType
}

export type EntityType = 'people' | 'places' | 'organizations' | 'events'

export const ENTITY_TYPE_OPTIONS: { value: EntityType; label: string }[] = [
  { value: 'people', label: 'People (born there)' },
  { value: 'places', label: 'Places (towns, landmarks, LGAs)' },
  { value: 'organizations', label: 'Organizations (universities, companies)' },
  { value: 'events', label: 'Events & festivals' },
]

export interface Evidence {
  no_target_article: boolean
  no_target_sitelink: boolean
  missing_properties: string[]
  source_reference_count: number | null
  location_match: boolean
  notes: string[]
  source_title?: string | null
  source_url?: string | null
  translate_url?: string | null
  wikidata_url?: string | null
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

export interface Place {
  id: string
  label: string
  description: string
}

export interface DraftRequest {
  title: string
  source_language: string
  target_language: string
  qid?: string
  max_paragraphs?: number
}

export interface DraftResponse {
  title: string
  target_title: string
  source_language: string
  target_language: string
  qid: string | null
  source_url: string
  source_paragraphs: string[]
  translated_paragraphs: string[]
  machine_translated: boolean
  engine: string
  wikitext: string
  edit_summary: string
  edit_url: string
  translate_url: string
  warnings: string[]
}

export interface LabelGapItem {
  qid: string
  label: string
  description: string
  sitelinks: number
  labels: Record<string, string>
  missing: string[]
  wikidata_url: string
}

export interface CoverageResponse {
  location_qid: string
  entity_type: EntityType
  sample: number
  total: number
  languages: { code: string; articles: number; labels: number }[]
}

export const placesApi = {
  search: (q: string) => api.get<Place[]>('/places/search', { params: { q } }).then(r => r.data),
}

export const draftsApi = {
  create: (data: DraftRequest) => api.post<DraftResponse>('/drafts', data).then(r => r.data),
}

export const localApi = {
  labelGaps: (location_qid: string, entity_type: EntityType, languages: string[], limit = 50) =>
    api.get<{ items: LabelGapItem[]; languages: string[] }>('/label-gaps', {
      params: { location_qid, entity_type, languages: languages.join(','), limit },
    }).then(r => r.data),
  coverage: (location_qid: string, entity_type: EntityType, languages: string[], sample = 200) =>
    api.get<CoverageResponse>('/coverage', {
      params: { location_qid, entity_type, languages: languages.join(','), sample },
    }).then(r => r.data),
}

export function errorMessage(e: unknown, fallback = 'Something went wrong'): string {
  const anyErr = e as { response?: { data?: { detail?: unknown } }; message?: string }
  const detail = anyErr?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join('; ') || fallback
  return anyErr?.message || fallback
}

export const reportsApi = {
  list: () => api.get<GapReportResponse[]>('/gap-reports').then(r => r.data),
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