import { Fragment, useMemo } from 'react'
import documentation from '../content/documentation.md?raw'
import { parseMarkdown, type Block, type Inline } from '../lib/markdown'

function InlineText({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) => {
        if (p.type === 'bold') return <strong key={i}>{p.text}</strong>
        if (p.type === 'code') return <code key={i}>{p.text}</code>
        if (p.type === 'link') {
          const external = /^https?:/.test(p.href)
          return (
            <a key={i} href={p.href} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
              {p.text}
            </a>
          )
        }
        return <Fragment key={i}>{p.text}</Fragment>
      })}
    </>
  )
}

function DocBlock({ block }: { block: Block }) {
  switch (block.type) {
    case 'heading': {
      const Tag = (`h${Math.min(block.level, 4)}`) as 'h1' | 'h2' | 'h3' | 'h4'
      return <Tag id={block.id}>{block.text}</Tag>
    }
    case 'paragraph':
      return <p><InlineText parts={block.content} /></p>
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul'
      return (
        <Tag>
          {block.items.map((item, i) => <li key={i}><InlineText parts={item} /></li>)}
        </Tag>
      )
    }
    case 'table':
      return (
        <div className="docs-table-wrap">
          <table>
            <thead>
              <tr>{block.header.map((c, i) => <th key={i}><InlineText parts={c} /></th>)}</tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>{row.map((c, i) => <td key={i}><InlineText parts={c} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'code':
      return <pre className="docs-code"><code>{block.text}</code></pre>
  }
}

export default function DocsPage() {
  const blocks = useMemo(() => parseMarkdown(documentation), [])
  const title = blocks.find(b => b.type === 'heading' && b.level === 1)
  const body = blocks.filter(b => b !== title)
  const toc = blocks.filter((b): b is Extract<Block, { type: 'heading' }> => b.type === 'heading' && b.level === 2)

  return (
    <div className="docs-layout animate-slide-up">
      <nav className="docs-toc" aria-label="Documentation contents">
        <p className="docs-toc-title">On this page</p>
        <ul>
          {toc.map(h => (
            <li key={h.id}><a href={`#${h.id}`} onClick={e => { e.preventDefault(); document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth' }) }}>{h.text}</a></li>
          ))}
        </ul>
      </nav>
      <article className="docs-content">
        <h1>{title && title.type === 'heading' ? title.text : 'Documentation'}</h1>
        {body.map((b, i) => <DocBlock key={i} block={b} />)}
      </article>
    </div>
  )
}
