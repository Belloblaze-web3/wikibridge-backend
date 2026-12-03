import { useEffect, useRef, useState } from 'react'
import { placesApi, errorMessage, type Place } from '../api'

/** Quick picks for Nigeria. Resolved to Wikidata ids by search, then shown for confirmation. */
export const NIGERIA_PRESETS = [
  'Nigeria',
  'Lagos State',
  'Oyo State',
  'Ogun State',
  'Osun State',
  'Kano State',
  'Kaduna State',
  'Sokoto State',
  'Borno State',
  'Enugu State',
  'Anambra State',
  'Imo State',
  'Rivers State',
  'Federal Capital Territory Nigeria',
  'Lagos',
  'Ibadan',
  'Kano',
  'Enugu',
]

/** Pick the most likely Nigerian match from search results. */
export function pickBest(results: Place[]): Place | null {
  return results.find(r => /nigeria/i.test(r.description) || r.label === 'Nigeria') ?? results[0] ?? null
}

export async function resolvePlace(name: string): Promise<Place | null> {
  return pickBest(await placesApi.search(name))
}

interface PlacePickerProps {
  value: Place | null
  onChange: (place: Place | null) => void
}

export function PlacePicker({ value, onChange }: PlacePickerProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    window.clearTimeout(timer.current)
    if (query.trim().length < 2) { setResults([]); return }
    timer.current = window.setTimeout(async () => {
      try {
        setError('')
        setResults(await placesApi.search(query.trim()))
      } catch (e) {
        setError(errorMessage(e, 'Place search failed'))
      }
    }, 300)
    return () => window.clearTimeout(timer.current)
  }, [query])

  async function choosePreset(name: string) {
    setBusy(name)
    setError('')
    try {
      const place = await resolvePlace(name)
      if (place) onChange(place)
      else setError(`Could not find “${name}” on Wikidata`)
    } catch (e) {
      setError(errorMessage(e, 'Place search failed'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="place-picker">
      {value ? (
        <div className="place-chosen">
          <div>
            <strong className="text-primary">{value.label}</strong>
            <span className="text-xs text-secondary"> · {value.description || 'Wikidata item'} · </span>
            <a className="text-xs text-link" href={`https://www.wikidata.org/wiki/${value.id}`} target="_blank" rel="noopener noreferrer">{value.id}</a>
          </div>
          <button type="button" className="local-link" onClick={() => onChange(null)}>Change</button>
        </div>
      ) : (
        <>
          <div className="chip-row" role="group" aria-label="Nigerian places">
            {NIGERIA_PRESETS.map(name => (
              <button key={name} type="button" className="chip" disabled={busy !== null} onClick={() => choosePreset(name)}>
                {busy === name ? 'Finding…' : name.replace(' Nigeria', '')}
              </button>
            ))}
          </div>
          <input
            className="form-input mt-2"
            placeholder="…or search any town, LGA, state or country (e.g. Abeokuta, Ile-Ife, Zaria)"
            value={query}
            onChange={e => setQuery(e.target.value)}
            aria-label="Search for a place"
          />
          {results.length > 0 && (
            <ul className="place-results" role="listbox">
              {results.map(r => (
                <li key={r.id}>
                  <button type="button" onClick={() => { onChange(r); setQuery(''); setResults([]) }}>
                    <strong>{r.label}</strong> <span className="text-xs text-secondary">{r.description} · {r.id}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}
