import React, { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Link, useNavigate, useParams, useSearchParams, Outlet } from 'react-router-dom'
import {
  wikisApi,
  reportsApi,
  errorMessage,
  ENTITY_TYPE_OPTIONS,
  type EntityType,
  type Place,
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
  PlacePicker,
  resolvePlace,
} from './components'
import DraftPage from './pages/DraftPage'
import LabelsPage from './pages/LabelsPage'
import CoveragePage from './pages/CoveragePage'
import DocsPage from './pages/DocsPage'
import { GAP_LABELS, copyText, downloadText, reportToCsv, reportToWikitable, slugify } from './lib/exporters'
import { Sidebar } from './components/Sidebar'
import { useTheme } from './context/ThemeContext'
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line } from 'recharts'


function Header({ onMenuClick }: { onMenuClick: () => void }) {
  return (
    <header className="header">
      <div className="flex items-center justify-between h-[60px] px-4 lg:px-6 gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenuClick} aria-label="Open menu">
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
          </Button>
          <Link to="/" className="flex items-center lg:hidden" aria-label="WikiScope Home">
            <img src="/WikiScope.png" alt="WikiScope" style={{ height: '40px', width: 'auto', borderRadius: '10px', objectFit: 'contain', display: 'block' }} />
          </Link>
          <div className="hidden lg:block">
            <p className="text-sm font-semibold text-primary">WikiScope</p>
            <p className="text-xs text-secondary">Wikimedia knowledge gap discovery</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/reports"><Button variant="ghost" size="sm">Reports</Button></Link>
          <Link to="/learn"><Button variant="ghost" size="sm">Learn</Button></Link>
          <Link to="/create"><Button size="sm">Find gaps</Button></Link>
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
      <div className={`main-content flex flex-col ${localStorage.getItem('wikibridge_sidebar_collapsed') === '1' ? 'sidebar-collapsed' : ''}`} id="main-content">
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

const LOCAL_REPORTS_KEY = 'wikibridge_reports'

function readLocalReports(): GapReportResponse[] {
  try {
    const stored = localStorage.getItem(LOCAL_REPORTS_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

/** Reports from the server, falling back to this browser's history if the server is unreachable. */
async function loadReports(): Promise<GapReportResponse[]> {
  try {
    const server = await reportsApi.list()
    if (server.length) return server
  } catch (e) {
    console.warn('Using local report history', e)
  }
  return readLocalReports()
}

function forgetLocalReport(id: string) {
  localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify(readLocalReports().filter(r => r.id !== id)))
}

function Home() {
  const [reports, setReports] = useState<GapReportResponse[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadReports().then(setReports).finally(() => setLoading(false))
  }, [])

  if (loading) return <Loading className="min-h-[300px]" />

  const totalReports = reports.length
  const totalItems = reports.reduce((s, r) => s + r.items.length, 0)
  const counts = reports.reduce((acc, r) => {
    acc.article += r.counts.article_gap || 0
    acc.translation += r.counts.translation_gap || 0
    acc.wikidata += r.counts.wikidata_gap || 0
    acc.quality += r.counts.quality_gap || 0
    return acc
  }, { article: 0, translation: 0, wikidata: 0, quality: 0 })

  const pieData = [
    { name: 'Article', value: counts.article, fill: '#ec4899' },
    { name: 'Translation', value: counts.translation, fill: '#8b5cf6' },
    { name: 'Wikidata', value: counts.wikidata, fill: '#10b981' },
    { name: 'Quality', value: counts.quality, fill: '#f59e0b' },
  ]
  const barData = reports.slice(0, 6).map(r => ({
    name: r.request.topic.length > 10 ? r.request.topic.slice(0, 10) + '…' : r.request.topic,
    Article: r.counts.article_gap || 0,
    Translation: r.counts.translation_gap || 0,
    Wikidata: r.counts.wikidata_gap || 0,
    Quality: r.counts.quality_gap || 0,
  }))
  const trendData = [...reports].reverse().slice(-7).map((r, i) => ({ name: `R${i + 1}`, items: r.items.length }))
  const recent = reports.slice(0, 5)
  const hasData = totalItems > 0

  const kpis = [
    { label: 'Reports', value: totalReports, icon: '▦' },
    { label: 'Items', value: totalItems, icon: '☰' },
    { label: 'Content', value: counts.article + counts.translation, icon: '✎' },
    { label: 'Data/QC', value: counts.wikidata + counts.quality, icon: '◆' },
  ]

  return (
    <div className="space-y-5 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-primary">Dashboard</h1>
          <p className="text-sm text-secondary">Knowledge gap analytics & quick actions</p>
        </div>
        <div className="flex gap-2">
          <Link to="/reports"><Button variant="outline" size="sm">Reports</Button></Link>
          <Link to="/create"><Button size="sm">Create Report</Button></Link>
        </div>
      </div>

      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        {kpis.map(k => (
          <Card key={k.label}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-secondary uppercase tracking-wide">{k.label}</p>
                <span className="text-base">{k.icon}</span>
              </div>
              <p className="text-2xl font-bold text-primary mt-1">{k.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader className="pb-2"><CardTitle className="text-base">Gap Distribution</CardTitle><CardDescription>By gap type</CardDescription></CardHeader>
          <CardContent className="pt-0">
            <div style={{ width: '100%', height: 220 }}>
              {hasData ? (
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={80} paddingAngle={2}>
                      {pieData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : <div className="h-full flex items-center justify-center text-sm text-secondary">No data yet</div>}
            </div>
            <div className="grid grid-cols-2 gap-2 mt-1 text-xs">
              {pieData.map(d => <div key={d.name} className="flex items-center gap-2"><span style={{width:8,height:8,borderRadius:99,background:d.fill}}></span><span className="text-secondary">{d.name}</span><span className="ml-auto font-medium text-primary">{d.value}</span></div>)}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-2"><CardTitle className="text-base">Gaps by Report</CardTitle><CardDescription>Recent reports breakdown</CardDescription></CardHeader>
          <CardContent className="pt-0">
            <div style={{ width: '100%', height: 260 }}>
              {barData.length ? (
                <ResponsiveContainer>
                  <BarChart data={barData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-medium)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="Article" stackId="a" fill="#ec4899" />
                    <Bar dataKey="Translation" stackId="a" fill="#8b5cf6" />
                    <Bar dataKey="Wikidata" stackId="a" fill="#10b981" />
                    <Bar dataKey="Quality" stackId="a" fill="#f59e0b" radius={[4,4,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="h-full flex items-center justify-center text-sm text-secondary">Create reports to see chart</div>}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="pb-2"><CardTitle className="text-base">Quick Actions</CardTitle><CardDescription>Start fast</CardDescription></CardHeader>
          <CardContent className="pt-0 space-y-2">
            {[
              { to: '/coverage', label: 'Language coverage', sub: 'How much is missing?' },
              { to: '/create', label: 'Find missing articles', sub: 'By place or topic' },
              { to: '/draft', label: 'Write a draft', sub: 'Translate with MinT' },
              { to: '/labels', label: 'Add local names', sub: 'Quick Wikidata wins' },
            ].map(a => (
              <Link key={a.to} to={a.to} className="flex items-center justify-between p-3 rounded-lg border border-border-light hover:bg-bg-hover no-underline">
                <div><p className="text-sm font-medium text-primary">{a.label}</p><p className="text-xs text-secondary">{a.sub}</p></div>
                <span className="text-secondary">→</span>
              </Link>
            ))}
            <div className="pt-2">
              <p className="text-xs text-secondary mb-1">Items trend</p>
              <div style={{ width: '100%', height: 70 }}>
                {trendData.length > 1 ? (
                  <ResponsiveContainer><LineChart data={trendData}><Line type="monotone" dataKey="items" stroke="#FF753A" strokeWidth={2} dot={false} /><Tooltip /></LineChart></ResponsiveContainer>
                ) : <div className="text-xs text-secondary">Need more reports</div>}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between py-4">
          <div><CardTitle className="text-base">Recent Reports</CardTitle><CardDescription>Latest activity</CardDescription></div>
          {reports.length > 0 && <Link to="/reports"><Button variant="ghost" size="sm">View all</Button></Link>}
        </CardHeader>
        <CardContent className="pt-0">
          {reports.length === 0 ? (
            <div className="py-8 text-center"><p className="text-sm text-secondary mb-3">No reports yet. Create one to see analytics.</p><Link to="/create"><Button size="sm">Create Report</Button></Link></div>
          ) : (
            <div className="overflow-x-auto">
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr style={{ borderBottom: '1px solid var(--color-border-light)' }}>
                  <th className="text-left text-xs text-secondary font-medium py-2 pr-3">Topic</th>
                  <th className="text-left text-xs text-secondary font-medium py-2 pr-3">Lang</th>
                  <th className="text-left text-xs text-secondary font-medium py-2 pr-3">Items</th>
                  <th className="text-left text-xs text-secondary font-medium py-2">Gaps</th>
                </tr></thead>
                <tbody>
                  {recent.map(r => (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--color-border-light)' }}>
                      <td className="py-2 pr-3"><Link to={`/reports/${r.id}`} className="text-sm font-medium text-primary hover:text-link">{r.request.topic}</Link></td>
                      <td className="py-2 pr-3 text-xs text-secondary">{r.request.source_language}→{r.request.target_language}</td>
                      <td className="py-2 pr-3 text-sm text-primary">{r.items.length}</td>
                      <td className="py-2"><div className="flex gap-1 flex-wrap"><Badge variant="article">{r.counts.article_gap||0}</Badge><Badge variant="translation">{r.counts.translation_gap||0}</Badge><Badge variant="wikidata">{r.counts.wikidata_gap||0}</Badge><Badge variant="quality">{r.counts.quality_gap||0}</Badge></div></td>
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

// Ready-made reports for Nigerian languages. Places are found on Wikidata by name.
interface ReportTemplate {
  id: string
  name: string
  description: string
  mode: 'place' | 'topic'
  place?: string
  entity_type?: EntityType
  topic?: string
  target_language: string
}

const REPORT_TEMPLATES: ReportTemplate[] = [
  { id: 'lagos-people-yo', name: 'People from Lagos State → Yoruba', description: 'Notable people born in Lagos State with no Yoruba Wikipedia article', mode: 'place', place: 'Lagos State', entity_type: 'people', target_language: 'yo' },
  { id: 'kano-places-ha', name: 'Places in Kano State → Hausa', description: 'Towns, LGAs and landmarks in Kano State missing from Hausa Wikipedia', mode: 'place', place: 'Kano State', entity_type: 'places', target_language: 'ha' },
  { id: 'enugu-people-ig', name: 'People from Enugu State → Igbo', description: 'Notable people born in Enugu State with no Igbo Wikipedia article', mode: 'place', place: 'Enugu State', entity_type: 'people', target_language: 'ig' },
  { id: 'osun-events-yo', name: 'Festivals & events in Osun State → Yoruba', description: 'Festivals and historic events in Osun State missing in Yoruba', mode: 'place', place: 'Osun State', entity_type: 'events', target_language: 'yo' },
  { id: 'nigeria-orgs-ha', name: 'Nigerian organisations → Hausa', description: 'Universities, companies and non-profits in Nigeria missing in Hausa', mode: 'place', place: 'Nigeria', entity_type: 'organizations', target_language: 'ha' },
  { id: 'musicians-yo', name: 'Nigerian musicians → Yoruba (topic search)', description: 'Search English Wikipedia for “Nigerian musicians” and check Yoruba coverage', mode: 'topic', topic: 'Nigerian musicians', target_language: 'yo' },
]

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English (en)' },
  { value: 'yo', label: 'Yoruba (yo)' },
  { value: 'ha', label: 'Hausa (ha)' },
  { value: 'ig', label: 'Igbo (ig)' },
  { value: 'pcm', label: 'Nigerian Pidgin (pcm)' },
  { value: 'fr', label: 'French (fr)' },
  { value: 'es', label: 'Spanish (es)' },
  { value: 'ar', label: 'Arabic (ar)' },
  { value: 'pt', label: 'Portuguese (pt)' },
  { value: 'sw', label: 'Swahili (sw)' },
  { value: 'zh', label: 'Chinese (zh)' },
]

const LIMIT_OPTIONS = [
  { value: '10', label: '10 candidates' },
  { value: '20', label: '20 candidates' },
  { value: '30', label: '30 candidates' },
  { value: '50', label: '50 candidates' },
  { value: '100', label: '100 candidates' },
]

function entityPhrase(type: EntityType, place: string) {
  switch (type) {
    case 'people': return `People from ${place}`
    case 'places': return `Places in ${place}`
    case 'organizations': return `Organisations in ${place}`
    case 'events': return `Events & festivals in ${place}`
  }
}

function CreateReport() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [wikis, setWikis] = useState<Wiki[]>([])
  const [mode, setMode] = useState<'place' | 'topic'>('place')
  const [place, setPlace] = useState<Place | null>(null)
  const [form, setForm] = useState<GapReportRequest>({
    topic: '',
    location_qid: '',
    wiki: 'enwiki',
    source_language: 'en',
    target_language: params.get('to') || 'yo',
    limit: 20,
    entity_type: (params.get('type') as EntityType) || 'people',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showTemplates, setShowTemplates] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    wikisApi.list().then(w => setWikis(w.filter(x => x.id.endsWith('wiki')))).catch(console.error)
    const placeId = params.get('place')
    if (placeId) setPlace({ id: placeId, label: params.get('placeLabel') || placeId, description: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function createReport(payload: GapReportRequest) {
    setLoading(true)
    setError('')
    setNotice('')
    try {
      const data = { ...payload, location_qid: payload.location_qid || undefined }
      const report = await reportsApi.create(data)
      const reports = readLocalReports()
      reports.unshift(report)
      localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify(reports.slice(0, 50)))
      if (report.items.length === 0) {
        setNotice('Report created, but no gaps were found. Try a bigger place, another type, or a broader topic.')
        return
      }
      navigate(`/reports/${report.id}`)
    } catch (e: unknown) {
      setError(errorMessage(e, 'Failed to create report'))
    } finally {
      setLoading(false)
    }
  }

  function payloadFor(m: 'place' | 'topic', f: GapReportRequest, p: Place | null): GapReportRequest | null {
    if (m === 'place') {
      if (!p) { setError('Choose a place first.'); return null }
      return { ...f, wiki: `${f.source_language}wiki`, location_qid: p.id, topic: entityPhrase(f.entity_type || 'people', p.label) }
    }
    if (f.topic.trim().length < 2) { setError('Type a topic first.'); return null }
    return { ...f, location_qid: '', entity_type: 'people' }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const payload = payloadFor(mode, form, place)
    if (payload) await createReport(payload)
  }

  async function applyTemplate(t: ReportTemplate) {
    setShowTemplates(false)
    setError('')
    const next: GapReportRequest = { ...form, target_language: t.target_language, entity_type: t.entity_type || 'people', topic: t.topic || '' }
    setMode(t.mode)
    setForm(next)
    let p: Place | null = null
    if (t.mode === 'place' && t.place) {
      setLoading(true)
      try {
        p = await resolvePlace(t.place)
      } catch (e) {
        setError(errorMessage(e, 'Could not find the place'))
        setLoading(false)
        return
      }
      setPlace(p)
    }
    const payload = payloadFor(t.mode, next, p)
    if (payload) await createReport(payload)
    else setLoading(false)
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-primary leading-tight">Find missing articles</h1>
          <p className="text-secondary mt-1">Pick a Nigerian place and a language. WikiScope lists the most notable topics that have an English article but none in your language.</p>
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
      {notice && <Alert variant="info" title="Notice">{notice}</Alert>}

      {showTemplates && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-bg-primary rounded-2xl shadow-4 max-w-xl w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6 border-b border-border-light flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-primary">Report Templates</h2>
                <p className="text-sm text-secondary mt-1">Ready-made reports for Yoruba, Hausa and Igbo.</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setShowTemplates(false)} aria-label="Close">
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </Button>
            </div>
            <div className="p-6 space-y-3">
              {REPORT_TEMPLATES.map(template => (
                <button key={template.id} type="button" className="w-full text-left p-4 rounded-xl border border-border-light hover:bg-bg-hover transition-colors" onClick={() => applyTemplate(template)}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium text-primary">{template.name}</h3>
                      <p className="text-sm text-secondary mt-0.5">{template.description}</p>
                    </div>
                    <span className="text-sm font-medium text-primary shrink-0">Run</span>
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
            <CardDescription>
              <span className="mode-switch" role="group" aria-label="Search mode">
                <button type="button" aria-pressed={mode === 'place'} onClick={() => setMode('place')}>By place (recommended)</button>
                <button type="button" aria-pressed={mode === 'topic'} onClick={() => setMode('topic')}>By topic</button>
              </span>
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {mode === 'place' ? (
              <div className="space-y-4">
                <div>
                  <label className="form-label">Place <span className="text-error">*</span></label>
                  <PlacePicker value={place} onChange={setPlace} />
                </div>
                <Select
                  label="What to look for"
                  options={ENTITY_TYPE_OPTIONS}
                  value={form.entity_type}
                  onChange={e => setForm({ ...form, entity_type: e.target.value as EntityType })}
                />
              </div>
            ) : (
              <div className="grid gap-4 grid-cols-2">
                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Topic <span className="text-error">*</span></label>
                  <Input
                    list="topic-suggestions"
                    placeholder="e.g. Nigerian musicians, Yoruba kings, Nollywood actors"
                    value={form.topic}
                    onChange={e => setForm({ ...form, topic: e.target.value })}
                  />
                  <datalist id="topic-suggestions">
                    {['Nigerian musicians', 'Nollywood actors', 'Nigerian writers', 'Yoruba kings', 'Igbo festivals', 'Hausa cuisine', 'Nigerian women scientists'].map(t => <option key={t} value={t} />)}
                  </datalist>
                </div>
                <Select
                  label="Search in"
                  options={wikis.map(w => ({ value: w.id, label: w.name }))}
                  value={form.wiki}
                  onChange={e => setForm({ ...form, wiki: e.target.value })}
                />
              </div>
            )}

            <div className="grid gap-4 grid-cols-2">
              <Select
                label="Source language"
                options={LANGUAGE_OPTIONS}
                value={form.source_language}
                onChange={e => setForm({ ...form, source_language: e.target.value })}
              />
              <Select
                label="Missing in (target language)"
                options={LANGUAGE_OPTIONS.filter(l => l.value !== form.source_language)}
                value={form.target_language}
                onChange={e => setForm({ ...form, target_language: e.target.value })}
              />
              <Select
                label="Max candidates"
                options={LIMIT_OPTIONS}
                value={String(form.limit)}
                onChange={e => setForm({ ...form, limit: Number(e.target.value) })}
              />
            </div>
          </CardContent>

          <CardFooter className="flex flex-col sm:flex-row gap-3 sm:justify-end sticky bottom-0 bg-bg-primary border-t border-border-light">
            <Link to="/" className="w-full sm:w-auto"><Button type="button" variant="outline" className="w-full">Cancel</Button></Link>
            <Button type="submit" loading={loading} size="lg" className="w-full sm:w-auto">
              {loading ? 'Searching Wikidata…' : 'Find gaps'}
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
  const [exportNotice, setExportNotice] = useState('')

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
      const status = (e as { response?: { status?: number } })?.response?.status
      setError(status === 404
        ? 'This report is no longer on the server (it may have restarted without a database). Create it again from the Create page.'
        : errorMessage(e, 'Failed to load report'))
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (loading) {
    return <Loading className="min-h-[300px]" />
  }

  if (error) {
    return <Alert variant="destructive" title="Error">{error}</Alert>
  }

  if (!report) return null

  const gapTypeLabels = GAP_LABELS as Record<GapType, string>
  const base = slugify(`${report.request.topic}-${report.request.target_language}`)

  async function copyWikitable() {
    const ok = await copyText(reportToWikitable(report!, items))
    setExportNotice(ok
      ? 'Worklist copied as a wikitable. Paste it into your edit-a-thon page on Wikipedia or Meta-Wiki.'
      : 'Copy failed. Use “Download wikitable” instead.')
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

      <Card className="no-print">
        <CardContent className="p-4">
          <div className="toolbar">
            <strong className="text-sm text-primary">Edit-a-thon worklist:</strong>
            <Button size="sm" variant="outline" onClick={copyWikitable} disabled={!items.length}>Copy as wikitable</Button>
            <Button size="sm" variant="outline" onClick={() => downloadText(`${base}.wiki.txt`, reportToWikitable(report, items))} disabled={!items.length}>Download wikitable</Button>
            <Button size="sm" variant="outline" onClick={() => downloadText(`${base}.csv`, reportToCsv(items), 'text/csv')} disabled={!items.length}>Download CSV</Button>
            <Button size="sm" variant="ghost" onClick={() => window.print()}>Print</Button>
          </div>
          {exportNotice && <p className="text-sm text-secondary mt-2">{exportNotice}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: '30%' }}>Title</th>
                  <th style={{ width: '15%', whiteSpace: 'nowrap' }}>Type</th>
                  <th style={{ width: '10%', whiteSpace: 'nowrap' }}>Score</th>
                  <th style={{ width: '30%' }}>Reasons</th>
                  <th style={{ width: '15%', whiteSpace: 'nowrap' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id}>
                    <td className="p-4">
                      <div>
                        {item.evidence.source_url
                          ? <a className="text-primary" style={{ fontWeight: 600 }} href={item.evidence.source_url} target="_blank" rel="noopener noreferrer">{item.title}</a>
                          : <strong className="text-primary">{item.title}</strong>}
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
                      <div className="action-links">
                        {item.evidence.no_target_article && item.evidence.source_title && (
                          <Link
                            className="btn btn-primary btn-sm"
                            to={`/draft?${new URLSearchParams({ title: item.evidence.source_title, from: report.request.source_language, to: report.request.target_language, ...(item.qid ? { qid: item.qid } : {}) })}`}
                          >
                            Draft
                          </Link>
                        )}
                        {item.evidence.translate_url && (
                          <a className="btn btn-outline btn-sm" href={item.evidence.translate_url} target="_blank" rel="noopener noreferrer">Translate</a>
                        )}
                        {!item.evidence.no_target_article && (
                          <a className="btn btn-outline btn-sm" href={item.edit_url} target="_blank" rel="noopener noreferrer">Edit</a>
                        )}
                        {item.evidence.wikidata_url && (
                          <a className="btn btn-ghost btn-sm" href={item.evidence.wikidata_url} target="_blank" rel="noopener noreferrer">Wikidata</a>
                        )}
                      </div>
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
  const [deletingId, setDeletingId] = useState<string | null>(null)

  async function load() {
    try {
      setReports(await loadReports())
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this report? This action cannot be undone.')) return
    setDeletingId(id)
    try {
      await reportsApi.delete(id)
    } catch (e) {
      // Already gone from the server (e.g. after a restart): still remove it here.
      console.warn(e)
    } finally {
      forgetLocalReport(id)
      setReports(prev => prev.filter(r => r.id !== id))
      setDeletingId(null)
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
                      <Button
                        variant="destructive"
                        size="sm"
                        className="ml-auto shrink-0"
                        onClick={e => { e.preventDefault(); e.stopPropagation(); handleDelete(r.id); }}
                        disabled={deletingId === r.id}
                        aria-label="Delete report"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </Button>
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
          <Route path="/documentation" element={<DocsPage />} />
          <Route path="/draft" element={<DraftPage />} />
          <Route path="/labels" element={<LabelsPage />} />
          <Route path="/coverage" element={<CoveragePage />} />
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