import { Link } from 'react-router-dom'
import { Card, CardContent, Button } from './'

const GUIDES = [
  { title: 'Create a report', desc: 'Pick a topic, source/target language, and optional location filter.', to: '/create', cta: 'Create Report' },
  { title: 'Review gaps', desc: 'Open a report to see missing articles, translations, Wikidata, and quality gaps.', to: '/reports', cta: 'View Reports' },
  { title: 'Find tasks', desc: 'Browse Phabricator tasks related to knowledge gaps and Wikimedia tools.', to: '/phabricator', cta: 'Open Tasks' },
]

const GAP_TYPES = [
  { label: 'Article Gap', desc: 'No article exists in the target language.', cls: 'badge-article' },
  { label: 'Translation Gap', desc: 'Article exists in source but not target language.', cls: 'badge-translation' },
  { label: 'Wikidata Gap', desc: 'Missing key Wikidata properties.', cls: 'badge-wikidata' },
  { label: 'Quality Gap', desc: 'Source article needs more references/quality.', cls: 'badge-quality' },
]

export function LearnPage() {
  return (
    <div className="space-y-8 animate-slide-up">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-primary">Learn WikiScope</h1>
          <p className="text-secondary mt-1 max-w-2xl">How to discover, prioritize, and fill knowledge gaps across Wikimedia projects.</p>
        </div>
        <Link to="/create"><Button>Create Report</Button></Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {GUIDES.map(g => (
          <Card key={g.title}>
            <CardContent className="p-5 h-full flex flex-col">
              <h2 className="text-lg font-semibold text-primary">{g.title}</h2>
              <p className="text-sm text-secondary mt-2 flex-1">{g.desc}</p>
              <Link to={g.to} className="mt-4 inline-flex"><Button variant="outline" size="sm">{g.cta}</Button></Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-6">
          <h2 className="text-xl font-semibold text-primary mb-4">How it works</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ['1. Choose scope', 'Set topic, wiki, source/target language, and optional location.'],
              ['2. Generate report', 'WikiScope analyzes candidates and scores gap priority.'],
              ['3. Take action', 'Open edit links to create or improve content.'],
            ].map(([t, d]) => (
              <div key={t} className="p-4 rounded-xl bg-bg-tertiary">
                <p className="font-medium text-primary">{t}</p>
                <p className="text-sm text-secondary mt-1">{d}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-6">
            <h2 className="text-xl font-semibold text-primary mb-4">Gap types</h2>
            <div className="space-y-3">
              {GAP_TYPES.map(g => (
                <div key={g.label} className="flex items-start gap-3 p-3 rounded-lg border border-border-light">
                  <span className={`badge ${g.cls}`}>{g.label}</span>
                  <p className="text-sm text-secondary">{g.desc}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <h2 className="text-xl font-semibold text-primary mb-4">Best practices</h2>
            <ul className="space-y-3 text-sm text-secondary">
              <li className="flex gap-2"><span className="text-primary">?</span><span>Use specific topics for higher-quality candidates.</span></li>
              <li className="flex gap-2"><span className="text-primary">?</span><span>Apply location filters for regional knowledge gaps.</span></li>
              <li className="flex gap-2"><span className="text-primary">?</span><span>Check notability and reliable sources before creating articles.</span></li>
              <li className="flex gap-2"><span className="text-primary">?</span><span>Prioritize high-score gaps for maximum impact.</span></li>
            </ul>
            <div className="mt-5 pt-4 border-t border-border-light">
              <p className="text-sm font-medium text-primary mb-2">Resources</p>
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                <a href="https://en.wikipedia.org/wiki/Wikipedia:Notability" target="_blank" rel="noopener noreferrer" className="text-link hover:underline">Notability</a>
                <a href="https://en.wikipedia.org/wiki/Wikipedia:Reliable_sources" target="_blank" rel="noopener noreferrer" className="text-link hover:underline">Reliable sources</a>
                <a href="https://www.mediawiki.org/wiki/API:Main_page" target="_blank" rel="noopener noreferrer" className="text-link hover:underline">MediaWiki API</a>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
