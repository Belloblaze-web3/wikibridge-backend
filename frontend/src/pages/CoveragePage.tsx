import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ENTITY_TYPE_OPTIONS, errorMessage, localApi, type CoverageResponse, type EntityType, type Place } from '../api'
import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Loading, PlacePicker, Select } from '../components'

const LANG_NAMES: Record<string, string> = { en: 'English', yo: 'Yoruba', ha: 'Hausa', ig: 'Igbo', sw: 'Swahili', fr: 'French', pcm: 'Nigerian Pidgin' }
const COMPARE = ['en', 'yo', 'ha', 'ig', 'pcm']

function pct(n: number, total: number) {
  return total ? Math.round((n / total) * 1000) / 10 : 0
}

export default function CoveragePage() {
  const [place, setPlace] = useState<Place | null>(null)
  const [entityType, setEntityType] = useState<EntityType>('people')
  const [data, setData] = useState<CoverageResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function run() {
    if (!place) return
    setLoading(true)
    setError('')
    setData(null)
    try {
      setData(await localApi.coverage(place.id, entityType, COMPARE, 200))
    } catch (e) {
      setError(errorMessage(e, 'Could not measure coverage'))
    } finally {
      setLoading(false)
    }
  }

  const typeLabel = ENTITY_TYPE_OPTIONS.find(o => o.value === entityType)?.label.split(' (')[0].toLowerCase() ?? entityType
  const chart = data?.languages.map(l => ({
    name: LANG_NAMES[l.code] ?? l.code,
    'Has a Wikipedia article': pct(l.articles, data.total),
    'Has a name on Wikidata': pct(l.labels, data.total),
  })) ?? []
  const local = data?.languages.filter(l => l.code !== 'en') ?? []
  const anArticle = (code: string) => (/^[AEIOU]/.test(LANG_NAMES[code] ?? code) ? 'an' : 'a')

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-semibold text-primary leading-tight">Language coverage</h1>
        <p className="text-secondary mt-1">
          How much of a place’s most notable knowledge exists in Nigerian languages? We take the {200} most widely covered
          {' '}items with an English Wikipedia article and check which ones also exist in Yoruba, Hausa, Igbo and Nigerian Pidgin.
        </p>
      </div>

      <Card>
        <CardContent className="p-5 space-y-4">
          <div>
            <label className="form-label">Place</label>
            <PlacePicker value={place} onChange={setPlace} />
          </div>
          <div className="grid gap-4 grid-cols-2" style={{ alignItems: 'end' }}>
            <Select label="What" options={ENTITY_TYPE_OPTIONS} value={entityType} onChange={e => setEntityType(e.target.value as EntityType)} />
            <Button onClick={run} disabled={!place} loading={loading}>Measure coverage</Button>
          </div>
        </CardContent>
      </Card>

      {error && <Alert variant="destructive" title="Error">{error}</Alert>}
      {loading && <Loading className="min-h-[200px]" />}

      {data && place && !loading && (
        data.total === 0 ? (
          <Alert variant="info">No {typeLabel} with an English article were found for {place.label}. Try a bigger place or another type.</Alert>
        ) : (
          <>
            <Card>
              <CardContent className="p-6">
                <p className="headline">
                  Of the <strong>{data.total}</strong> most notable {typeLabel} from <strong>{place.label}</strong> on English Wikipedia,
                  {' '}{local.map((l, i) => (
                    <span key={l.code}>
                      {i > 0 && (i === local.length - 1 ? ' and ' : ', ')}
                      <strong>{l.articles}</strong> ({pct(l.articles, data.total)}%) have {anArticle(l.code)} {LANG_NAMES[l.code]} article
                    </span>
                  ))}.
                </p>
                {local.length > 0 && (
                  <p className="text-secondary mt-3">
                    That leaves{' '}
                    {local.map((l, i) => (
                      <span key={l.code}>
                        {i > 0 && (i === local.length - 1 ? ' and ' : ', ')}
                        <strong className="text-primary">{data.total - l.articles}</strong> missing in {LANG_NAMES[l.code]}
                      </span>
                    ))}.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Coverage by language (%)</CardTitle>
                <CardDescription>Articles need writing; names on Wikidata are a quick first step.</CardDescription>
              </CardHeader>
              <CardContent>
                <div style={{ width: '100%', height: 320 }}>
                  <ResponsiveContainer>
                    <BarChart data={chart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-medium)" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                      <Tooltip formatter={v => `${v}%`} />
                      <Legend verticalAlign="top" height={32} />
                      <Bar dataKey="Has a Wikipedia article" fill="#8b5cf6" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                      <Bar dataKey="Has a name on Wikidata" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="table-container mt-4">
                  <table className="table">
                    <thead><tr><th>Language</th><th>Articles</th><th>Names</th><th></th></tr></thead>
                    <tbody>
                      {data.languages.map(l => (
                        <tr key={l.code}>
                          <td className="p-3">{LANG_NAMES[l.code] ?? l.code}</td>
                          <td className="p-3">{l.articles} / {data.total}</td>
                          <td className="p-3">{l.labels} / {data.total}</td>
                          <td className="p-3">
                            {l.code !== 'en' && l.articles < data.total && (
                              <div className="action-links">
                                <Link className="btn btn-primary btn-sm" to={`/create?place=${place.id}&placeLabel=${encodeURIComponent(place.label)}&type=${entityType}&to=${l.code}`}>Find missing articles</Link>
                                {['yo', 'ha', 'ig'].includes(l.code) && l.labels < data.total && (
                                  <Link className="btn btn-outline btn-sm" to="/labels">Add names</Link>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        )
      )}
    </div>
  )
}
