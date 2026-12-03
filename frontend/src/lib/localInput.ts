/**
 * Typing helpers for Nigerian languages on an ordinary keyboard.
 *
 * Smart shortcuts (when enabled):
 *   letter + ;   adds the language's special form   e; -> ẹ   o; -> ọ   s; -> ṣ (Yoruba)
 *                                                  i; -> ị   u; -> ụ   n; -> ṅ (Igbo)
 *                                                  b; -> ɓ   d; -> ɗ   k; -> ƙ   y; -> ƴ (Hausa)
 *   vowel + /    high tone (acute)                 a/ -> á   ẹ/ -> ẹ́
 *   vowel + \    low tone (grave)                  a\ -> à   ọ\ -> ọ̀
 *
 * Output is always Unicode NFC, which is what Wikipedia stores.
 */

export type LocalLanguage = 'yo' | 'ig' | 'ha'

export const LOCAL_LANGUAGES: { code: LocalLanguage; name: string; native: string }[] = [
  { code: 'yo', name: 'Yoruba', native: 'Èdè Yorùbá' },
  { code: 'ha', name: 'Hausa', native: 'Harshen Hausa' },
  { code: 'ig', name: 'Igbo', native: 'Asụsụ Igbo' },
]

const DOT_MAP: Record<LocalLanguage, Record<string, string>> = {
  yo: { e: 'ẹ', o: 'ọ', s: 'ṣ', E: 'Ẹ', O: 'Ọ', S: 'Ṣ' },
  ig: { i: 'ị', o: 'ọ', u: 'ụ', n: 'ṅ', I: 'Ị', O: 'Ọ', U: 'Ụ', N: 'Ṅ' },
  ha: { b: 'ɓ', d: 'ɗ', k: 'ƙ', y: 'ƴ', B: 'Ɓ', D: 'Ɗ', K: 'Ƙ', Y: 'Ƴ' },
}

// Letters that can carry a tone mark in each language.
const TONE_BASES: Record<LocalLanguage, string> = {
  yo: 'aeiouẹọnmAEIOUẸỌNM',
  ig: 'aeiouịọụnmAEIOUỊỌỤNM',
  ha: 'aeiouAEIOU',
}

const ACUTE = '́'
const GRAVE = '̀'

/** Characters shown on the on-screen keyboard for each language. */
export const KEYBOARD_KEYS: Record<LocalLanguage, string[]> = {
  yo: ['ẹ', 'ọ', 'ṣ', 'Ẹ', 'Ọ', 'Ṣ', 'á', 'à', 'é', 'è', 'ẹ́', 'ẹ̀', 'í', 'ì', 'ó', 'ò', 'ọ́', 'ọ̀', 'ú', 'ù', 'ń', 'ǹ'],
  ig: ['ị', 'ọ', 'ụ', 'ṅ', 'Ị', 'Ọ', 'Ụ', 'Ṅ', 'á', 'à', 'é', 'è', 'í', 'ì', 'ị́', 'ị̀', 'ó', 'ò', 'ọ́', 'ọ̀', 'ú', 'ù', 'ụ́', 'ụ̀'],
  ha: ['ɓ', 'ɗ', 'ƙ', 'ƴ', 'Ɓ', 'Ɗ', 'Ƙ', 'Ƴ', 'ʼ', 'â', 'ā', 'ē', 'ī', 'ō', 'ū'],
}

export const SHORTCUT_HELP: Record<LocalLanguage, string> = {
  yo: 'e; → ẹ  ·  o; → ọ  ·  s; → ṣ  ·  a/ → á  ·  a\\ → à',
  ig: 'i; → ị  ·  o; → ọ  ·  u; → ụ  ·  n; → ṅ  ·  a/ → á  ·  a\\ → à',
  ha: 'b; → ɓ  ·  d; → ɗ  ·  k; → ƙ  ·  y; → ƴ  ·  a/ → á  ·  a\\ → à',
}

export function isLocalLanguage(code: string): code is LocalLanguage {
  return code === 'yo' || code === 'ig' || code === 'ha'
}

/** Strip combining marks to find the base letter of the last character. */
function baseLetter(ch: string): string {
  return ch.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC')
}

function hasToneMark(ch: string): boolean {
  return /[̀́]/.test(ch.normalize('NFD'))
}

/**
 * Apply a smart shortcut if the text just before the caret ends with one.
 * Returns null when nothing changed.
 */
export function applySmartInput(
  text: string,
  caret: number,
  lang: LocalLanguage,
): { text: string; caret: number } | null {
  if (caret < 2) return null
  const trigger = text[caret - 1]
  if (trigger !== ';' && trigger !== '/' && trigger !== '\\') return null

  // The character before the trigger may be a base letter plus combining marks.
  const before = text.slice(0, caret - 1)
  const match = before.match(/(\P{M}\p{M}*)$/u)
  if (!match) return null
  const prev = match[1]
  const start = before.length - prev.length

  let replacement: string | null = null
  if (trigger === ';') {
    // Only plain letters get the dot form (ẹ; stays as typed).
    const mapped = DOT_MAP[lang][prev]
    if (mapped) replacement = mapped
  } else {
    const base = baseLetter(prev)
    if (TONE_BASES[lang].includes(base) && !hasToneMark(prev)) {
      replacement = (prev + (trigger === '/' ? ACUTE : GRAVE)).normalize('NFC')
    }
  }
  if (replacement === null) return null

  const newText = text.slice(0, start) + replacement + text.slice(caret)
  return { text: newText, caret: start + replacement.length }
}

/** Insert a character at the caret (used by the on-screen keyboard). */
export function insertAt(text: string, start: number, end: number, insert: string) {
  const value = text.slice(0, start) + insert + text.slice(end)
  return { text: value.normalize('NFC'), caret: start + insert.normalize('NFC').length }
}
