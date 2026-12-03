import React, { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Link, useNavigate, useParams, Outlet } from 'react-router-dom'
import {
  wikisApi,
  reportsApi,
  type Wiki,
  type GapReportRequest,
  type GapReportResponse,
  type GapItem,
  type GapType,
} from './api'
import {
  Button,
  Input,
  Select,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Badge,
  ScoreBadge,
  Loading,
  Alert,
  Tour,
  useTour,
  LearnPage,
} from './components'
import { Sidebar } from './components/Sidebar'
import { useTheme } from './context/ThemeContext'


function Header({ onMenuClick }: { onMenuClick: () => void }) {
  return (
    <header className="header">
      <div className="flex items-center justify-between h-[60px] px-4 lg:px-6">
        <div className="flex items-center gap-3 lg:hidden">
          <Button variant="ghost" size="icon" onClick={onMenuClick} aria-label="Open menu">
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </Button>
          <Link to="/" className="flex items-center" aria-label="WikiScope Home">
            <img src="/WikiScope.png" alt="WikiScope" style={{ height: '40px', width: 'auto', borderRadius: '10px', objectFit: 'contain', display: 'block' }} />
          </Link>
        </div>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="border-t border-border-light bg-bg-tertiary py-4 px-4 lg:px-6">
      <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-secondary">
        <p>WikiScope v0.1.0 &mdash; Wikimedia Knowledge Gap Discovery</p>
        <div className="flex items-center gap-4">
          <a href="https://github.com/Belloblaze-web3/wikibridge-backend" target="_blank" rel="noopener noreferrer" className="hover:text-link transition-colors">
            GitHub
          </a>
          <a href="#" className="hover:text-link transition-colors">Documentation</a>
          <a href="#" className="hover:text-link transition-colors">Contribute</a>
        </div>
      </div>
    </footer>
  )
}

function Layout() {
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false)

  return (
    <div className="min-h-screen bg-bg-primary flex">
      <Sidebar 
        isMobileOpen={sidebarMobileOpen}
        onMobileToggle={() => setSidebarMobileOpen(!sidebarMobileOpen)}
        onMobileClose={() => setSidebarMobileOpen(false)}
      />
      <div className="main-content flex flex-col">
        <Header onMenuClick={() => setSidebarMobileOpen(true)} />
        <main className="flex-1 overflow-auto">
          <div className="page-content">
            <Outlet />
          </div>
        </main>
        <Footer />
      </div>
    </div>
  )
}

function Home() {
  const [reports, setReports] = useState<GapReportResponse[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const stored = localStorage.getItem('wikibridge_reports')
        setReports(stored ? JSON.parse(stored) : [])
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) return <Loading className="min-h-[300px]" />

  const totalReports = reports.length
  const totalItems = reports.reduce((s, r) => s + r.items.length, 0)
  const counts = reports.reduce(
    (acc, r) => {
      acc.article += r.counts.article_gap || 0
      acc.translation += r.counts.translation_gap || 0
      acc.wikidata += r.counts.wikidata_gap || 0
      acc.quality += r.counts.quality_gap || 0
      return acc
    },
    { article: 0, translation: 0, wikidata: 0, quality: 0 }
  )
  const maxCount = Math.max(1, counts.article, counts.translation, counts.wikidata, counts.quality)
  const recent = reports.slice(0, 5)

  const stats = [
    { label: 'Reports', value: totalReports, sub: 'Total created', color: 'var(--color-accent)' },
    { label: 'Gap Items', value: totalItems, sub: 'Across all reports', color: '#2563eb' },
    { label: 'Content Gaps', value: counts.article + counts.translation, sub: 'Article + translation', color: '#059669' },
    { label: 'Data/Quality', value: counts.wikidata + counts.quality, sub: 'Wikidata + quality', color: '#d97706' },
  ]

  const dist = [
    { label: 'Article', value: counts.article, cls: 'badge-article', bar: 'rgba(236,72,153,0.85)' },
    { label: 'Translation', value: counts.translation, cls: 'badge-translation', bar: 'rgba(139,92,246,0.85)' },
    { label: 'Wikidata', value: counts.wikidata, cls: 'badge-wikidata', bar: 'rgba(16,185,129,0.85)' },
    { label: 'Quality', value: counts.quality, cls: 'badge-quality', bar: 'rgba(245,158,11,0.85)' },
  ]

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-secondary mb-1">Overview</p>
          <h1 className="text-3xl font-bold text-primary leading-tight">Dashboard</h1>
          <p className="text-secondary mt-1">Track knowledge gaps and jump into your next action.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/reports"><Button variant="outline">All Reports</Button></Link>
          <Link to="/create"><Button>Create Report</Button></Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(s => (
          <Card key={s.label}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-secondary">{s.label}</p>
                <span style={{ width: 10, height: 10, borderRadius: 999, background: s.color, display: 'inline-block' }} />
              </div>
              <p className="text-3xl font-bold text-primary">{s.value}</p>
              <p className="text-xs text-secondary mt-1">{s.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle>Gap Distribution</CardTitle>
            <CardDescription>Breakdown by gap type across all reports</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {dist.map(d => (
              <div key={d.label}>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`badge ${d.cls}`}>{d.label}</span>
                  </div>
                  <span className="text-sm font-semibold text-primary">{d.value}</span>
                </div>
                <div style={{ height: 10, background: 'var(--color-bg-tertiary)', borderRadius: 999, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${(d.value / maxCount) * 100}%`, background: d.bar, borderRadius: 999, transition: 'width .3s ease' }} />
                </div>
              </div>
            ))}
            {totalItems === 0 && <p className="text-sm text-secondary pt-2">Create a report to populate analytics.</p>}
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Common tasks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link to="/create" className="flex items-center justify-between p-4 rounded-xl border border-border-light hover:bg-bg-hover hover:border-primary/30 transition-colors">
              <div>
                <p className="font-medium text-primary">New Gap Report</p>
                <p className="text-sm text-secondary">Search topics and find missing content</p>
              </div>
              <span className="text-primary font-medium">?</span>
            </Link>
            <Link to="/reports" className="flex items-center justify-between p-4 rounded-xl border border-border-light hover:bg-bg-hover hover:border-primary/30 transition-colors">
              <div>
                <p className="font-medium text-primary">Browse Reports</p>
                <p className="text-sm text-secondary">Review and filter existing findings</p>
              </div>
              <span className="text-primary font-medium">?</span>
            </Link>
            <Link to="/learn" className="flex items-center justify-between p-4 rounded-xl border border-border-light hover:bg-bg-hover hover:border-primary/30 transition-colors">
              <div>
                <p className="font-medium text-primary">Learn Workflow</p>
                <p className="text-sm text-secondary">Understand gap types and best practices</p>
              </div>
              <span className="text-primary font-medium">?</span>
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Reports</CardTitle>
            <CardDescription>{reports.length ? 'Latest activity' : 'No reports created yet'}</CardDescription>
          </div>
          {reports.length > 0 && <Link to="/reports" className="text-sm text-link hover:underline">View all</Link>}
        </CardHeader>
        <CardContent>
          {reports.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-border-light rounded-xl">
              <p className="text-lg font-medium text-primary">Your dashboard is ready</p>
              <p className="text-sm text-secondary mt-1 mb-4">Create a report to see analytics, distributions, and recent activity.</p>
              <Link to="/create"><Button>Create Your First Report</Button></Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border-light)', textAlign: 'left' }}>
                    <th className="text-xs font-medium text-secondary py-3 pr-4">Topic</th>
                    <th className="text-xs font-medium text-secondary py-3 pr-4">Languages</th>
                    <th className="text-xs font-medium text-secondary py-3 pr-4">Items</th>
                    <th className="text-xs font-medium text-secondary py-3 pr-4">Gaps</th>
                    <th className="text-xs font-medium text-secondary py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map(r => (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--color-border-light)' }}>
                      <td className="py-3 pr-4"><Link to={`/reports/${r.id}`} className="font-medium text-primary hover:underline">{r.request.topic}</Link></td>
                      <td className="py-3 pr-4 text-sm text-secondary">{r.request.source_language} ? {r.request.target_language}</td>
                      <td className="py-3 pr-4 text-sm text-primary font-medium">{r.items.length}</td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="article">{r.counts.article_gap || 0}</Badge>
                          <Badge variant="translation">{r.counts.translation_gap || 0}</Badge>
                          <Badge variant="wikidata">{r.counts.wikidata_gap || 0}</Badge>
                          <Badge variant="quality">{r.counts.quality_gap || 0}</Badge>
                        </div>
                      </td>
                      <td className="py-3 text-sm text-secondary">{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// Template data for quick start
const REPORT_TEMPLATES = [
  {
    id: 'women-scientists',
    name: 'Women Scientists',
    description: 'Find missing articles about notable women scientists across languages',
    topic: 'women scientists',
    source_language: 'en',
    target_language: 'yo',
    wiki: 'enwiki',
    location_qid: '',
    limit: 20,
  },
  {
    id: 'african-writers',
    name: 'African Writers',
    description: 'Discover missing articles about African authors and poets',
    topic: 'african writers',
    source_language: 'en',
    target_language: 'yo',
    wiki: 'enwiki',
    location_qid: 'Q15', // Africa
    limit: 20,
  },
  {
    id: 'nobel-laureates',
    name: 'Nobel Laureates',
    description: 'Find missing biographies of Nobel Prize winners',
    topic: 'nobel laureates',
    source_language: 'en',
    target_language: 'yo',
    wiki: 'enwiki',
    location_qid: '',
    limit: 20,
  },
  {
    id: 'historical-figures',
    name: 'Historical Figures',
    description: 'Missing articles about important historical personalities',
    topic: 'historical figures',
    source_language: 'en',
    target_language: 'yo',
    wiki: 'enwiki',
    location_qid: '',
    limit: 20,
  },
  {
    id: 'indigenous-leaders',
    name: 'Indigenous Leaders',
    description: 'Articles about indigenous leaders and activists worldwide',
    topic: 'indigenous leaders',
    source_language: 'en',
    target_language: 'yo',
    wiki: 'enwiki',
    location_qid: '',
    limit: 20,
  },
]

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English (en)' },
  { value: 'yo', label: 'Yoruba (yo)' },
  { value: 'ha', label: 'Hausa (ha)' },
  { value: 'ig', label: 'Igbo (ig)' },
  { value: 'fr', label: 'French (fr)' },
  { value: 'es', label: 'Spanish (es)' },
  { value: 'ar', label: 'Arabic (ar)' },
  { value: 'pt', label: 'Portuguese (pt)' },
  { value: 'sw', label: 'Swahili (sw)' },
  { value: 'zh', label: 'Chinese (zh)' },
]

const LOCATION_OPTIONS = [
  { value: '', label: 'No location filter' },
  { value: 'Q15', label: 'Africa' },
  { value: 'Q18', label: 'Asia' },
  { value: 'Q46', label: 'Europe' },
  { value: 'Q49', label: 'North America' },
  { value: 'Q18', label: 'South America' },
  { value: 'Q64', label: 'Oceania' },
  { value: 'Q1028', label: 'Nigeria' },
  { value: 'Q114', label: 'Kenya' },
  { value: 'Q1033', label: 'Ghana' },
  { value: 'Q911', label: 'South Africa' },
  { value: 'Q258', label: 'India' },
  { value: 'Q148', label: 'China' },
  { value: 'Q17', label: 'Japan' },
  { value: 'Q30', label: 'United States' },
  { value: 'Q145', label: 'United Kingdom' },
  { value: 'Q414', label: 'Argentina' },
  { value: 'Q155', label: 'Brazil' },
]

const LIMIT_OPTIONS = [
  { value: '10', label: '10 candidates' },
  { value: '20', label: '20 candidates' },
  { value: '30', label: '30 candidates' },
  { value: '50', label: '50 candidates' },
  { value: '100', label: '100 candidates' },
]

function CreateReport() {
  const navigate = useNavigate()
  const [wikis, setWikis] = useState<Wiki[]>([])
  const [form, setForm] = useState<GapReportRequest>({
    topic: '',
    location_qid: '',
    wiki: 'enwiki',
    source_language: 'en',
    target_language: 'yo',
    limit: 20,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showTemplates, setShowTemplates] = useState(false)

  useEffect(() => {
    async function loadWikis() {
      try {
        const w = await wikisApi.list()
        setWikis(w)
        if (w.length) setForm(f => ({ ...f, wiki: w[0].id }))
      } catch (e) {
        console.error(e)
      }
    }
    loadWikis()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const data = { ...form, location_qid: form.location_qid || undefined }
      const report = await reportsApi.create(data)
      const stored = localStorage.getItem('wikibridge_reports')
      const reports = stored ? JSON.parse(stored) : []
      reports.unshift(report)
      localStorage.setItem('wikibridge_reports', JSON.stringify(reports))
      navigate(`/reports/${report.id}`)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to create report'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  function applyTemplate(template: typeof REPORT_TEMPLATES[0]) {
    setForm({
      topic: template.topic,
      location_qid: template.location_qid || '',
      wiki: template.wiki,
      source_language: template.source_language,
      target_language: template.target_language,
      limit: template.limit,
    })
    setShowTemplates(false)
    setError('')
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-primary leading-tight">Create Gap Report</h1>
          <p className="text-secondary mt-1">Discover missing articles and translations across Wikipedias.</p>
        </div>
        <Button variant="outline" onClick={() => setShowTemplates(true)} className="shrink-0">
          <svg className="h-5 w-5 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
          </svg>
          Use Template
        </Button>
      </div>

      {error && <Alert variant="destructive" title="Error">{error}</Alert>}

      {/* Template Modal */}
      {showTemplates && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-bg-primary rounded-2xl shadow-4 max-w-xl w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6 border-b border-border-light flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-primary">Report Templates</h2>
                <p className="text-sm text-secondary mt-1">Select a template to fill the form, then click Create Report.</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setShowTemplates(false)}>
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </Button>
            </div>
            <div className="p-6 space-y-3">
              {REPORT_TEMPLATES.map(template => (
                <button key={template.id} type="button" className="w-full text-left p-4 rounded-xl border border-border-light hover:bg-bg-hover hover:border-primary/30 transition-colors" onClick={() => applyTemplate(template)}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium text-primary">{template.name}</h3>
                      <p className="text-sm text-secondary mt-0.5">{template.description}</p>
                      <div className="flex flex-wrap gap-2 mt-2 text-xs text-secondary">
                        <span className="px-2 py-0.5 rounded bg-bg-tertiary">Topic: {template.topic}</span>
                        <span className="px-2 py-0.5 rounded bg-bg-tertiary">{template.source_language} ? {template.target_language}</span>
                        <span className="px-2 py-0.5 rounded bg-bg-tertiary">Limit: {template.limit}</span>
                      </div>
                    </div>
                    <span className="text-sm font-medium text-primary shrink-0">Use</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <Card>
        <form onSubmit={handleSubmit}>
          <CardHeader>
            <CardTitle>Report Configuration</CardTitle>
            <CardDescription>Pick a topic and target language. Everything else is optional.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="lg:col-span-2">
                <label className="form-label">Topic <span className="text-error">*</span></label>
                <Input
                  list="topic-suggestions"
                  placeholder="Select or type a topic..."
                  value={form.topic}
                  onChange={e => setForm({ ...form, topic: e.target.value })}
                  required
                />
                <datalist id="topic-suggestions">
                  {REPORT_TEMPLATES.map(t => <option key={t.id} value={t.topic} />)}
                  <option value="women in technology" />
                  <option value="climate change activists" />
                  <option value="african entrepreneurs" />
                  <option value="indigenous knowledge" />
                  <option value="historical monuments" />
                </datalist>
              </div>

              <div>
                <label className="form-label">Source Wiki</label>
                <Select
                  options={wikis.map(w => ({ value: w.id, label: w.name }))}
                  value={form.wiki}
                  onChange={e => setForm({ ...form, wiki: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label">Location Filter</label>
                <Select
                  options={LOCATION_OPTIONS}
                  value={form.location_qid}
                  onChange={e => setForm({ ...form, location_qid: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label">Source Language</label>
                <Select
                  options={LANGUAGE_OPTIONS}
                  value={form.source_language}
                  onChange={e => setForm({ ...form, source_language: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label">Target Language</label>
                <Select
                  options={LANGUAGE_OPTIONS.filter(l => l.value !== form.source_language)}
                  value={form.target_language}
                  onChange={e => setForm({ ...form, target_language: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label">Max Candidates</label>
                <Select
                  options={LIMIT_OPTIONS}
                  value={form.limit}
                  onChange={e => setForm({ ...form, limit: Number(e.target.value) })}
                />
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col sm:flex-row gap-3 sm:justify-end sticky bottom-0 bg-bg-primary border-t border-border-light">
            <Link to="/" className="w-full sm:w-auto"><Button type="button" variant="outline" className="w-full">Cancel</Button></Link>
            <Button type="submit" loading={loading} size="lg" className="w-full sm:w-auto">
              {loading ? 'Creating...' : 'Create Report'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}

function ReportView() {
  const { id } = useParams<{ id: string }>()
  const [report, setReport] = useState<GapReportResponse | null>(null)
  const [items, setItems] = useState<GapItem[]>([])
  const [filter, setFilter] = useState<GapType | ''>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    if (!id) return
    try {
      const [r, i] = await Promise.all([
        reportsApi.get(id),
        reportsApi.listItems(id),
      ])
      setReport(r)
      setItems(i)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load report'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  async function handleFilterChange(type: GapType | '') {
    setFilter(type)
    if (!id) return
    try {
      const i = await reportsApi.listItems(id, type || undefined)
      setItems(i)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    load()
  }, [id, filter])

  if (loading) {
    return <Loading className="min-h-[300px]" />
  }

  if (error) {
    return <Alert variant="destructive" title="Error">{error}</Alert>
  }

  if (!report) return null

  const gapTypeLabels: Record<GapType, string> = {
    article_gap: 'Missing Article',
    translation_gap: 'Missing Translation',
    wikidata_gap: 'Wikidata Gap',
    quality_gap: 'Quality Gap',
  }

  const gapTypeVariants: Record<GapType, 'article' | 'translation' | 'wikidata' | 'quality'> = {
    article_gap: 'article',
    translation_gap: 'translation',
    wikidata_gap: 'wikidata',
    quality_gap: 'quality',
  }

  return (
    <div className="space-y-8 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-primary leading-tight truncate">{report.request.topic}</h1>
          <div className="flex flex-wrap gap-3 mt-2 text-sm text-secondary">
            <span className="flex items-center gap-1.5">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              {report.request.source_language} &rarr; {report.request.target_language}
            </span>
            <span className="flex items-center gap-1.5">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M3 9h18" />
                <path d="M9 21V9" />
              </svg>
              {report.items.length} candidates
            </span>
            <span className="flex items-center gap-1.5">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              {report.status}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by gap type">
          <Button
            variant={filter === '' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => handleFilterChange('')}
            aria-pressed={filter === ''}
          >
            All
          </Button>
          {(Object.keys(gapTypeLabels) as GapType[]).map(t => (
            <Button
              key={t}
              variant={filter === t ? 'primary' : 'outline'}
              size="sm"
              onClick={() => handleFilterChange(t)}
              aria-pressed={filter === t}
            >
              {gapTypeLabels[t]}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: '30%' }}>Title</th>
                  <th style={{ width: '15%', whiteSpace: 'nowrap' }}>Type</th>
                  <th style={{ width: '10%', whiteSpace: 'nowrap' }}>Score</th>
                  <th style={{ width: '35%' }}>Reasons</th>
                  <th style={{ width: '10%', whiteSpace: 'nowrap' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id}>
                    <td className="p-4">
                      <div>
                        <strong className="text-primary">{item.title}</strong>
                        {item.qid && (
                          <div className="text-xs font-mono text-muted mt-0.5">{item.qid}</div>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <Badge variant={gapTypeVariants[item.gap_type]}>
                        {gapTypeLabels[item.gap_type]}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <ScoreBadge score={item.score} />
                    </td>
                    <td className="p-4" style={{ maxWidth: '300px' }}>
                      <ul className="text-sm space-y-1 text-secondary">
                        {item.score_reasons.map((r, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <svg className="h-4 w-4 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
                              <path d="M12 6v6l4 2" />
                            </svg>
                            {r}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="p-4">
                      <a
                        href={item.edit_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary btn-sm"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                        <span>Edit</span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {items.length === 0 && (
            <div className="empty-state">
              <svg className="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <h3 className="empty-state-title">No items found</h3>
              <p className="empty-state-description">
                {filter ? `No ${gapTypeLabels[filter]} gaps found for this report.` : 'No candidates match the current filter.'}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function Settings() {
  const { theme, setTheme } = useTheme()

  return (
    <div className="max-w-xl mx-auto space-y-8 animate-slide-up">
      <div>
        <h1 className="text-2xl font-semibold text-primary leading-tight">Settings</h1>
        <p className="text-secondary mt-1">Manage your preferences</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Choose your preferred color theme</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <Button
              variant={theme === 'light' ? 'primary' : 'outline'}
              className="h-28 flex-col gap-2 p-6 text-left"
              onClick={() => setTheme('light')}
            >
              <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
              <span className="font-medium">Light</span>
              <span className="text-sm text-secondary">Light mode</span>
            </Button>
            <Button
              variant={theme === 'dark' ? 'primary' : 'outline'}
              className="h-28 flex-col gap-2 p-6 text-left"
              onClick={() => setTheme('dark')}
            >
              <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
              <span className="font-medium">Dark</span>
              <span className="text-sm text-secondary">Dark mode</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>About</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-secondary">
          <p>WikiScope v0.1.0</p>
          <p>Wikimedia Knowledge Gap Discovery</p>
          <p className="pt-3 border-t border-border-light">
            <a href="https://github.com/Belloblaze-web3/wikibridge-backend" target="_blank" rel="noopener noreferrer" className="text-link hover:underline">
              View on GitHub
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function PhabricatorTasks() {
  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-slide-up">
      <div>
        <h1 className="text-2xl font-semibold text-primary leading-tight">Phabricator Tasks</h1>
        <p className="text-secondary mt-1">Good first tasks from Wikimedia Phabricator</p>
      </div>

      <Card>
        <CardContent className="empty-state py-16">
          <svg className="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
            <line x1="12" y1="4" x2="12" y2="6" />
            <line x1="12" y1="18" x2="12" y2="20" />
          </svg>
          <h3 className="empty-state-title">Coming Soon</h3>
          <p className="empty-state-description">Phabricator integration will help newcomers find good first tasks to contribute to Wikimedia projects.</p>
        </CardContent>
      </Card>
    </div>
  )
}

function ReportsList() {
  const [reports, setReports] = useState<GapReportResponse[]>([])
  const [loading, setLoading] = useState(true)

  async function load() {
    try {
      const stored = localStorage.getItem('wikibridge_reports')
      setReports(stored ? JSON.parse(stored) : [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  if (loading) {
    return <Loading className="min-h-[300px]" />
  }

  return (
    <div className="space-y-8 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-primary leading-tight">All Reports</h1>
          <p className="text-secondary mt-1">Manage and view all your gap discovery reports</p>
        </div>
        <Link to="/create">
          <Button>
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            New Report
          </Button>
        </Link>
      </div>

      {reports.length === 0 ? (
        <Card>
          <CardContent className="empty-state py-16">
            <svg className="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
            <h3 className="empty-state-title">No reports yet</h3>
            <p className="empty-state-description">Create your first gap report to get started.</p>
            <Link to="/create"><Button>Create Report</Button></Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {reports.map(r => (
            <Card key={r.id} className="report-card transition-shadow">
              <CardContent className="p-5">
                <Link to={`/reports/${r.id}`} className="block">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <h3 className="card-title">{r.request.topic}</h3>
                      <div className="flex flex-wrap gap-3 mt-2 text-sm text-secondary">
                        <span className="flex items-center gap-1.5">
                          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                          {r.request.source_language} &rarr; {r.request.target_language}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="3" y="3" width="18" height="18" rx="2" />
                            <path d="M3 9h18" />
                            <path d="M9 21V9" />
                          </svg>
                          {r.items.length} items
                        </span>
                        <span className="flex items-center gap-1.5">
                          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                            <polyline points="22 4 12 14.01 9 11.01" />
                          </svg>
                          {r.status}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <Badge variant="article">{r.counts.article_gap || 0}</Badge>
                      <Badge variant="translation">{r.counts.translation_gap || 0}</Badge>
                      <Badge variant="wikidata">{r.counts.wikidata_gap || 0}</Badge>
                      <Badge variant="quality">{r.counts.quality_gap || 0}</Badge>
                    </div>
                  </div>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export default function App() {
  const tour = useTour()

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/create" element={<CreateReport />} />
          <Route path="/reports" element={<ReportsList />} />
          <Route path="/reports/:id" element={<ReportView />} />
          <Route path="/phabricator" element={<PhabricatorTasks />} />
          <Route path="/learn" element={<LearnPage />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
      <Tour
        isOpen={tour.isOpen}
        onClose={tour.onClose}
        onComplete={tour.onComplete}
      />
      {!tour.completed && (
        <Button
          variant="ghost"
          size="icon"
          className="fixed bottom-4 right-4 z-50 lg:hidden"
          onClick={tour.startTour}
          aria-label="Start tour"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
        </Button>
      )}
    </BrowserRouter>
  )
}