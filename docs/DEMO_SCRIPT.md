# 5-minute demo script

The story: *local knowledge exists, but not in local languages. WikiScope shows the gap, finds the exact articles, helps you write them in Yoruba, Hausa or Igbo, and turns the list into an edit-a-thon.*

Before the demo, open each page once so Wikidata answers are cached (15 minutes).

| # | Screen | What to show | What to say |
|---|--------|--------------|-------------|
| 1 | **Language Coverage** → Lagos State → **Organizations** | The headline and the bar chart | Read the real numbers on screen. In a live test on 3 December 2026: "Of the 115 best-known organisations in Lagos State on English Wikipedia, only 27 have a Yoruba article." Famous people are better covered (145 of 200 in Yoruba), so organisations, places and events tell the stronger story. |
| 2 | Press **Find missing articles** next to Yoruba | The ranked report with scores and reasons | "WikiScope asks Wikidata for the exact articles that exist in English but not Yoruba, ranked by how notable they are. Every score is explained." |
| 3 | Press **Draft** on the top row | Side-by-side English and Yoruba | "One click machine-translates the opening paragraphs with MinT, Wikimedia's own translation service, which supports Yoruba, Hausa and Igbo." |
| 4 | Type `Ile; I\fe;/` in the Yoruba box | It becomes *Ilẹ Ìfẹ́* | "Most contributors don't have a Yoruba keyboard. Smart typing turns `e;` into ẹ and `a/` into á, and the on-screen letters work on any phone or laptop." |
| 5 | Tick the three checks, press **Copy wikitext & open Wikipedia** | The yo.wikipedia edit page | "Nothing is published automatically. A human reviews every sentence and publishes under their own account, with a licence-compliant edit summary." |
| 6 | Back on the report: **Copy as wikitable** | Paste into a sandbox or event page preview | "Organisers paste this straight into an edit-a-thon page, and participants claim rows." |
| 7 | **Add Local Names** → Kano State → Places | Type a Hausa name, show the QuickStatements batch | "The quickest win: give places and people their names in Hausa, Yoruba and Igbo on Wikidata. One batch adds them all." |

## Talking points for judges

- **Wikimedia APIs used:** Wikidata Query Service (SPARQL), Wikidata API and EntityData, MediaWiki Action API (wikitext, TextExtracts, page checks), MediaWiki REST search, MinT through cxserver, Content Translation links, QuickStatements format.
- **Responsible by design:** no bot edits, review checklist before publishing, attribution edit summary, User-Agent with contact.
- **Works anywhere:** runs with no database, caches slow queries, and falls back to the English text if machine translation is down.
- **Disclosure (required by the rules):** say the project was built during the hackathon with AI coding assistance (Claude), and that you reviewed and tested it (`npm test` runs the backend and frontend test suites). Make sure that is true before the demo.
