import React, { useLayoutEffect, useRef, useState } from 'react'
import {
  applySmartInput,
  insertAt,
  isLocalLanguage,
  KEYBOARD_KEYS,
  SHORTCUT_HELP,
  type LocalLanguage,
} from '../lib/localInput'

const SMART_KEY = 'wikiscope_smart_typing'

function useSmartTyping(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(() => localStorage.getItem(SMART_KEY) !== '0')
  return [on, (v: boolean) => { localStorage.setItem(SMART_KEY, v ? '1' : '0'); setOn(v) }]
}

type FieldEl = HTMLInputElement | HTMLTextAreaElement

interface LocalTextProps {
  value: string
  onChange: (value: string) => void
  language: string
  multiline?: boolean
  rows?: number
  placeholder?: string
  ariaLabel?: string
  /** Show the on-screen keyboard (default: true for multiline). */
  showKeyboard?: boolean
  dir?: 'ltr' | 'rtl'
  /** Only show the typing tools while the field has focus (for tables). */
  compact?: boolean
}

/**
 * A text field with Yoruba / Igbo / Hausa typing help:
 * an on-screen keyboard for special letters and tone marks, plus optional
 * smart shortcuts (e; → ẹ, a/ → á). Works with any physical keyboard.
 */
export function LocalText({
  value, onChange, language, multiline = false, rows = 4, placeholder, ariaLabel, showKeyboard, dir, compact = false,
}: LocalTextProps) {
  const [focused, setFocused] = useState(false)
  const ref = useRef<FieldEl | null>(null)
  const [smart, setSmart] = useSmartTyping()
  const lang: LocalLanguage | null = isLocalLanguage(language) ? language : null
  const keyboardVisible = lang !== null && (showKeyboard ?? multiline)
  const [open, setOpen] = useState(false)
  const pendingCaret = useRef<number | null>(null)

  // Restore the caret right after React re-renders the new value, before the
  // next keystroke can land (a requestAnimationFrame here loses fast typing).
  useLayoutEffect(() => {
    const el = ref.current
    if (el && pendingCaret.current !== null) {
      el.focus()
      el.setSelectionRange(pendingCaret.current, pendingCaret.current)
      pendingCaret.current = null
    }
  }, [value])

  function setValueAndCaret(text: string, caret: number) {
    pendingCaret.current = caret
    onChange(text)
  }

  function handleChange(e: React.ChangeEvent<FieldEl>) {
    const el = e.target
    const caret = el.selectionStart ?? el.value.length
    if (smart && lang) {
      const r = applySmartInput(el.value, caret, lang)
      if (r) { setValueAndCaret(r.text, r.caret); return }
    }
    onChange(el.value)
  }

  function press(ch: string) {
    const el = ref.current
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    const r = insertAt(value, start, end, ch)
    setValueAndCaret(r.text, r.caret)
  }

  const common = {
    value,
    onChange: handleChange,
    placeholder,
    'aria-label': ariaLabel,
    lang: language,
    dir,
    spellCheck: true,
  }

  return (
    <div
      className="local-text"
      onFocus={() => setFocused(true)}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false) }}
    >
      {multiline ? (
        <textarea
          ref={el => { ref.current = el }}
          className="form-input local-textarea"
          rows={rows}
          {...common}
        />
      ) : (
        <input ref={el => { ref.current = el }} className="form-input" {...common} />
      )}
      {lang && (!compact || focused) && (
        <div className="local-tools">
          <label className="local-toggle" title={SHORTCUT_HELP[lang]}>
            <input type="checkbox" checked={smart} onChange={e => setSmart(e.target.checked)} />
            <span>Smart typing</span>
          </label>
          {smart && <span className="local-help">{SHORTCUT_HELP[lang]}</span>}
          {!keyboardVisible && (
            <button type="button" className="local-link" onClick={() => setOpen(o => !o)}>
              {open ? 'Hide letters' : 'Special letters'}
            </button>
          )}
        </div>
      )}
      {lang && (!compact || focused) && (keyboardVisible || open) && (
        <div className="local-keyboard" role="group" aria-label="Special letters">
          {KEYBOARD_KEYS[lang].map(k => (
            <button
              key={k}
              type="button"
              className="local-key"
              onMouseDown={e => e.preventDefault()}
              onClick={() => press(k)}
              aria-label={`Insert ${k}`}
            >
              {k}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
