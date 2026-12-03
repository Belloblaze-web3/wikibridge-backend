import { useMemo, useState } from 'react'
import { ENTITY_TYPE_OPTIONS, errorMessage, localApi, type EntityType, type LabelGapItem, type Place } from '../api'
import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Loading, LocalText, PlacePicker, Select } from '../components'
import { LOCAL_LANGUAGES } from '../lib/localInput'
import { copyText, downloadText, labelsToQuickStatements, toCsv } from '../lib/exporters'

export default function LabelsPage() {
  const [place, setPlace] = useState<Place | null>(null)
  const [entityType, setEntityType] = useState<EntityType>('people')
  const [languages, setLanguages] = useState<string[]>(['yo', 'ha', 'ig'])
  const [items, setItems] = useState<LabelGapItem[] | null>(null)
  const [suggestions, setSuggestions] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function search() {
    if (!place) return
    setLoading(true)
    setError('')
    setItems(null)
    try {
      const res = await localApi.labelGaps(place.id, entityType, languages, 60)
      setItems(res.items)
    } catch (e) {
      setError(errorMessage(e, 'Could not load missing labels'))
    } finally {
      setLoading(false)
    }
  }

  const entries = useMemo(
    () => Object.entries(suggestions)
      .filter(([, label]) => label.trim())
      .map(([key, label]) => { const [qid, lang] = key.split(':'); return { qid, lang, label } }),
    [suggestions],
  )
  const quickStatements = labelsToQuickStatements(entries)

  function toggleLang(code: string) {
    setLanguages(ls => (ls.includes(code) ? ls.filter(l => l !== code) : [...ls, code]))
  }

  async function copyBatch() {
    setNotice((await copyText(quickStatements)) ? 'Copied. Paste it into QuickStatements (opened in a new tab) and run it while logged in.' : 'Copy failed; select the text and copy it by hand.')
    window.open('https://quickstatements.toolforge.org/#/batch', '_blank', 'noopener,noreferrer')
  }

  function exportCsv() {
    const rows = (items ?? []).map(i => [i.qid, i.label, i.description, i.missing.join(' '), ...languages.map(l => suggestions[`${i.qid}:${l}`] || i.labels[l] || ''), i.wikidata_url])
    downloadText(`missing-labels-${place?.label ?? 'place'}.csv`, toCsv([['Wikidata ID', 'English name', 'Description', 'Missing in', ...languages.map(l => `Name (${l})`), 'Link'], ...rows]), 'text/csv')
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-semibold text-primary leading-tight">Name it in your language</h1>
        <p className="text-secondary mt-1">
          Many important Nigerian people, places and organisations have no name in Yoruba, Hausa or Igbo on Wikidata,
          so they show up in English (or not at all) on those Wikipedias, in search and in voice assistants.
          Adding a name takes 30 seconds and is a great first edit.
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
            <div>
              <span className="form-label">Languages</span>
              <div className="chip-row">
                {LOCAL_LANGUAGES.map(l => (
                  <button key={l.code} type="button" className={`chip ${languages.includes(l.code) ? 'chip-active' : ''}`} aria-pressed={languages.includes(l.code)} onClick={() => toggleLang(l.code)}>
                    {l.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <Button onClick={search} disabled={!place || languages.length === 0} loading={loading}>Find missing names</Button>
        </CardContent>
      </Card>

      {error && <Alert variant="destructive" title="Error">{error}</Alert>}
      {loading && <Loading className="min-h-[200px]" />}

      {items && !loading && (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>{items.length} items missing a name</CardTitle>
              <CardDescription>Most notable first. Type a name in any box; you can add them one by one on Wikidata or all at once with QuickStatements.</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!items.length}>Download CSV</Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: '28%' }}>Item</th>
                    {languages.map(l => <th key={l}>{LOCAL_LANGUAGES.find(x => x.code === l)?.name ?? l}</th>)}
                    <th style={{ width: 90 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(item => (
                    <tr key={item.qid}>
                      <td className="p-4">
                        <strong className="text-primary">{item.label}</strong>
                        <div className="text-xs text-secondary">{item.description}</div>
                      </td>
                      {languages.map(l => (
                        <td key={l} className="p-4" style={{ minWidth: 180 }}>
                          {item.labels[l] ? (
                            <span className="text-sm text-secondary" lang={l}>{item.labels[l]} ✓</span>
                          ) : (
                            <LocalText
                              language={l}
                              value={suggestions[`${item.qid}:${l}`] ?? ''}
                              onChange={v => setSuggestions(s => ({ ...s, [`${item.qid}:${l}`]: v }))}
                              placeholder={`Name in ${l}`}
                              ariaLabel={`${item.label} in ${l}`}
                              compact
                            />
                          )}
                        </td>
                      ))}
                      <td className="p-4">
                        <a className="btn btn-outline btn-sm" href={item.wikidata_url} target="_blank" rel="noopener noreferrer">Wikidata</a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {items.length === 0 && <div className="empty-state"><h3 className="empty-state-title">Nothing missing here</h3><p className="empty-state-description">Every notable item already has a name in these languages. Try another place or type.</p></div>}
          </CardContent>
        </Card>
      )}

      {entries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Add {entries.length === 1 ? 'this name' : `all ${entries.length} names`} at once</CardTitle>
            <CardDescription>
              This is a QuickStatements batch. QuickStatements is the community tool for bulk Wikidata edits; it runs under your own Wikimedia account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <textarea className="code-block" readOnly value={quickStatements} rows={Math.min(12, entries.length + 1)} aria-label="QuickStatements batch" />
            <div className="toolbar">
              <Button onClick={copyBatch}>Copy & open QuickStatements</Button>
            </div>
            {notice && <Alert variant="info">{notice}</Alert>}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
