# How to edit this portfolio

All portfolio content lives in **one structured file**: `src/data/portfolio-content.json`.
`src/data/portfolio.ts` re-exports it for compatibility, and `src/data/certificates.json`
is kept in sync automatically.

## Owner-Only Portfolio Editor (`/admin`)

Regular visitors **never** see any edit button, manage link, or admin badge anywhere on
the public portfolio.

To open the editor yourself:

1. Press **`Ctrl + Shift + E`** (or **`Alt + Shift + E`**) anywhere on the site, or visit `/admin` directly.
2. Sign in with your owner Google account (**`abhinivesh437@gmail.com`**).
3. Once signed in, an **Owner Mode** bar appears in the bottom-right corner and discreet **Edit** pills appear next to each section header — only in your browser session.

Inside `/admin`, you can **Add**, **Edit**, **Reorder (up/down)**, and **Delete** items across every section:

- **Projects** — Title, category, subtitle, description, tech tags, cover image (upload or link), GitHub repo link, Live App link, demo button label, optional APK link.
- **Certificates** — Title, issuer, completion date, topics, PDF upload/link, card preview image upload/link.
- **Skills** — Skill groups and individual skills (with icon picker).
- **Experience & Hackathons** — Timeline entries with optional date and result badges.
- **Achievements** — Cards (the KPI counters update automatically).
- **Education** — Current and previous academic entries.
- **Profile, About & Socials** — Name, headlines, hero bio, location, college, About paragraphs, email, LinkedIn, GitHub, and resume PDF.

Every save validates your changes, updates the live portfolio cache immediately, and commits
`src/data/portfolio-content.json` and `src/data/certificates.json` directly to GitHub.

## The one rule

A link you don't have yet stays `""` (empty). The site then shows a tidy
"Coming soon" state instead of a broken button. Never paste a made-up URL.
