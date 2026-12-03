import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { draftsApi, errorMessage, type DraftResponse } from '../api'
import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Loading, LocalText, Select } from '../components'
import { copyText } from '../lib/exporters'

const LANGS = [
  { value: 'yo', label: 'Yoruba (yo)' },
  { value: 'ha', label: 'Hausa (ha)' },
  { value: 'ig', label: 'Igbo (ig)' },
  { value: 'sw', label: 'Swahili (sw)' },
  { value: 'fr', label: 'French (fr)' },
]

const REFERENCES_HEADING: Record<string, string> = {
  yo: 'Àwọn ìtọ́kasí', ha: 'Manazarta', ig: 'Edensibia', en: 'References', fr: 'Références', sw: 'Marejeo',
}

export function buildWikitext(paragraphs: string[], src: string, tgt: string, sourceTitle: string, headingOverride?: string) {
  const body = paragraphs.map(p => p.trim()).filter(Boolean).join('\n\n')
  const heading = headingOverride?.trim() || REFERENCES_HEADING[tgt] || 'References'
  return `${body}\n\n<!-- Draft prepared with WikiScope from [[:${src}:${sourceTitle}]]. Review every sentence and add reliable sources before publishing. -->\n\n== ${heading} ==\n{{reflist}}\n`
}

export default function DraftPage() {
  const [params, setParams] = useSearchParams()
  const [title, setTitle] = useState(params.get('title') || '')
  const [from] = useState(params.get('from') || 'en')
  const [to, setTo] = useState(params.get('to') || 'yo')
  const qid = params.get('qid') || undefined

  const [draft, setDraft] = useState<DraftResponse | null>(null)
  const [paragraphs, setParagraphs] = useState<string[]>([])
  const [targetTitle, setTargetTitle] = useState('')
  const [heading, setHeading] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [checks, setChecks] = useState([false, false, false])
  const [copied, setCopied] = useState('')

  async function generate(t = title, target = to) {
    if (!t.trim()) return
    setLoading(true)
    setError('')
    setDraft(null)
    setChecks([false, false, false])
    try {
      const d = await draftsApi.create({ title: t.trim(), source_language: from, target_language: target, qid, max_paragraphs: 3 })
      setDraft(d)
      setParagraphs(d.translated_paragraphs)
      setTargetTitle(d.target_title)
      setHeading(REFERENCES_HEADING[target] || 'References')
      setParams({ title: t.trim(), from, to: target, ...(qid ? { qid } : {}) }, { replace: true })
    } catch (e) {
      setError(errorMessage(e, 'Could not create a draft'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (params.get('title')) generate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const wikitext = useMemo(
    () => (draft ? buildWikitext(paragraphs, draft.source_language, draft.target_language, draft.title, heading) : ''),
    [draft, paragraphs, heading],
  )
  const reviewed = checks.every(Boolean)
  const editUrl = draft
    ? `https://${draft.target_language}.wikipedia.org/w/index.php?title=${encodeURIComponent(targetTitle.trim().replace(/ /g, '_'))}&action=edit`
    : '#'

  async function copy(label: string, text: string) {
    setCopied((await copyText(text)) ? label : 'Copy failed. Select the text and copy it by hand.')
    window.setTimeout(() => setCopied(''), 2500)
  }

  async function copyAndOpen() {
    await copy('Wikitext copied. Paste it into the edit box, then paste the edit summary.', wikitext)
    window.open(editUrl, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-semibold text-primary leading-tight">Write it in your language</h1>
        <p className="text-secondary mt-1">
          Start a missing article from its English version. WikiScope machine-translates the opening paragraphs with
          Wikimedia’s own MinT service, you correct them with the typing helper, then publish on Wikipedia under your own account.
        </p>
      </div>

      <Card>
        <CardContent className="p-5">
          <form className="grid gap-3" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr) auto', alignItems: 'end' }}
            onSubmit={e => { e.preventDefault(); generate() }}>
            <div>
              <label className="form-label">English Wikipedia article</label>
              <input className="form-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Fela Kuti, Osun-Osogbo Sacred Grove" required />
            </div>
            <Select label="Write in" options={LANGS} value={to} onChange={e => setTo(e.target.value)} />
            <Button type="submit" loading={loading}>{draft ? 'Re-translate' : 'Create draft'}</Button>
          </form>
        </CardContent>
      </Card>

      {error && <Alert variant="destructive" title="Could not create the draft">{error}</Alert>}
      {loading && <Loading className="min-h-[200px]" />}

      {draft && !loading && (
        <>
          {draft.warnings.map((w, i) => <Alert key={i} variant="warning">{w}</Alert>)}

          <Card>
            <CardHeader>
              <CardTitle>1. Correct the translation</CardTitle>
              <CardDescription>
                Left: the English text from <a className="text-link" href={draft.source_url} target="_blank" rel="noopener noreferrer">{draft.title}</a>.
                Right: {draft.machine_translated ? 'the MinT machine translation' : 'text for you to translate'}. Fix names, tone marks and meaning.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="form-label">Article title in {draft.target_language}</label>
                <LocalText value={targetTitle} onChange={setTargetTitle} language={draft.target_language} showKeyboard={false} ariaLabel="Article title" compact />
              </div>
              {draft.source_paragraphs.map((src, i) => (
                <div key={i} className="two-col">
                  <div className="source-para" lang={draft.source_language}>{src}</div>
                  <LocalText
                    multiline
                    rows={5}
                    language={draft.target_language}
                    value={paragraphs[i] ?? ''}
                    onChange={v => setParagraphs(ps => ps.map((p, j) => (j === i ? v : p)))}
                    ariaLabel={`Paragraph ${i + 1} in ${draft.target_language}`}
                    showKeyboard={i === 0}
                  />
                </div>
              ))}
              <div style={{ maxWidth: 360 }}>
                <label className="form-label">References section heading</label>
                <LocalText value={heading} onChange={setHeading} language={draft.target_language} showKeyboard={false} ariaLabel="References heading" compact />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Check before you publish</CardTitle>
              <CardDescription>Machine translation makes mistakes. Wikipedia editors remove unchecked machine translation.</CardDescription>
            </CardHeader>
            <CardContent className="review-list">
              {[
                'I have read and corrected every sentence.',
                'Names, places and tone marks are correct.',
                'I will add at least one reliable source after publishing (or before).',
              ].map((text, i) => (
                <label key={i}>
                  <input type="checkbox" checked={checks[i]} onChange={e => setChecks(c => c.map((v, j) => (j === i ? e.target.checked : v)))} />
                  <span>{text}</span>
                </label>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>3. Publish on {draft.target_language}.wikipedia.org</CardTitle>
              <CardDescription>Copy the wikitext, open the edit page, paste, then paste the edit summary (it credits the English article, as the CC BY-SA licence requires).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <textarea className="code-block" readOnly value={wikitext} aria-label="Wikitext" rows={10} />
              <div>
                <label className="form-label">Edit summary</label>
                <input className="form-input" readOnly value={draft.edit_summary} aria-label="Edit summary" />
              </div>
              <div className="toolbar">
                <Button disabled={!reviewed || !targetTitle.trim()} onClick={copyAndOpen}>Copy wikitext & open Wikipedia</Button>
                <Button variant="outline" onClick={() => copy('Edit summary copied.', draft.edit_summary)}>Copy edit summary</Button>
                <a className="btn btn-outline" href={draft.translate_url} target="_blank" rel="noopener noreferrer">Use Content Translation instead</a>
                {draft.qid && <a className="btn btn-ghost" href={`https://www.wikidata.org/wiki/${draft.qid}`} target="_blank" rel="noopener noreferrer">Wikidata {draft.qid}</a>}
              </div>
              {!reviewed && <p className="text-xs text-secondary">Tick all three checks to unlock publishing.</p>}
              {copied && <Alert variant="success">{copied}</Alert>}
            </CardContent>
          </Card>
        </>
      )}

      {!draft && !loading && !error && (
        <p className="text-sm text-secondary">
          Tip: open a report and press <strong>Draft</strong> on any missing article, or <Link className="text-link" to="/create">create a report</Link> first.
        </p>
      )}
    </div>
  )
}
