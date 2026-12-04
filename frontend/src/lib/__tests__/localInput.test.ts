import { describe, expect, it } from 'vitest'
import { applySmartInput, insertAt } from '../localInput'

function type(text: string, lang: 'yo' | 'ig' | 'ha') {
  // Simulate typing character by character with smart input on.
  let value = ''
  let caret = 0
  for (const ch of text) {
    value = value.slice(0, caret) + ch + value.slice(caret)
    caret += ch.length
    const r = applySmartInput(value, caret, lang)
    if (r) { value = r.text; caret = r.caret }
  }
  return value
}

describe('smart input', () => {
  it('types Yoruba dot-below letters and tones', () => {
    expect(type('Ile; I\\fe;/', 'yo')).toBe('Ilẹ Ìfẹ́')
    expect(type('s;o\\ro;/', 'yo')).toBe('ṣòrọ́')
    expect(type('E;ko/', 'yo')).toBe('Ẹkó')
  })

  it('types Igbo letters', () => {
    expect(type('Asu;su; Igbo', 'ig')).toBe('Asụsụ Igbo')
    expect(type('n;', 'ig')).toBe('ṅ')
  })

  it('types Hausa hooked letters', () => {
    expect(type('k;asa', 'ha')).toBe('ƙasa')
    expect(type('d;ad;i', 'ha')).toBe('ɗaɗi')
  })

  it('leaves text alone when no shortcut applies', () => {
    expect(type('x; t/ 1\\', 'yo')).toBe('x; t/ 1\\')
    // A letter only gets one tone mark
    expect(type('a//', 'yo')).toBe('á/')
    // Hausa has no ṣ
    expect(type('s;', 'ha')).toBe('s;')
  })

  it('produces NFC output', () => {
    const out = type('e;/', 'yo')
    expect(out).toBe(out.normalize('NFC'))
    expect(out).toBe('ẹ́'.normalize('NFC'))
  })

  it('inserts keyboard characters at the caret', () => {
    expect(insertAt('Ile', 2, 2, 'ẹ')).toEqual({ text: 'Ilẹe', caret: 3 })
    expect(insertAt('abc', 0, 3, 'ɓ')).toEqual({ text: 'ɓ', caret: 1 })
  })
})
