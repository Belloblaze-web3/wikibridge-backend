import { describe, expect, it } from 'vitest'
import { parseInline, parseMarkdown, slugify } from '../markdown'

describe('markdown', () => {
  it('parses headings, lists, tables and code', () => {
    const blocks = parseMarkdown('# Title\n\n## 2. User guide\n\n- one\n- **two**\n\n| A | B |\n| --- | --- |\n| `x|y` | z |\n\n```bash\nnpm test\n```\n\nPlain text.')
    expect(blocks.map(b => b.type)).toEqual(['heading', 'heading', 'list', 'table', 'code', 'paragraph'])
    expect(blocks[1]).toMatchObject({ id: '2-user-guide' })
    const table = blocks[3] as Extract<(typeof blocks)[number], { type: 'table' }>
    expect(table.rows[0][0]).toEqual([{ type: 'code', text: 'x|y' }])
  })

  it('parses inline marks and slugifies accents', () => {
    expect(parseInline('Run `npm` and **go** to https://example.org.')).toEqual([
      { type: 'text', text: 'Run ' },
      { type: 'code', text: 'npm' },
      { type: 'text', text: ' and ' },
      { type: 'bold', text: 'go' },
      { type: 'text', text: ' to ' },
      { type: 'link', text: 'https://example.org', href: 'https://example.org' },
      { type: 'text', text: '.' },
    ])
    expect(slugify('Yorùbá ẹ guide')).toBe('yoruba-e-guide')
  })
})
