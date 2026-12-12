# How to edit this portfolio

Most personal content lives in **one file**: `src/data/portfolio.ts`.
Certificates are easier: use **Manage certificates** in the Certifications section,
sign in with your owner Google account, then add, edit, upload, delete or reorder them.
Each certificate save updates the live collection and automatically copies
`src/data/certificates.json` to your GitHub repository.

After you save a change to other content, Lovable pushes it to your connected
GitHub repository by itself, and the live site updates when you publish again.

## The one rule

A link you don't have yet stays `""` (empty). The site then shows a tidy
"Coming soon" state instead of a broken button. Never paste a made-up URL.

---

## Certificates

Use the portfolio's **Manage certificates** button. The owner editor supports:

- **Add or edit** the title, issuer, completion date and comma-separated topics.
- **Upload** a PDF certificate (up to 10 MB) and an optional JPG, PNG or WebP card image.
- **Paste HTTPS links** instead of uploading files.
- **Reorder** with the up/down buttons or **delete** with confirmation.
- **Retry GitHub sync** if the live save succeeds but GitHub is temporarily unavailable.

The Issuer / Topic / Year filters and AI certificate finder use the same live
collection, so they update automatically. Empty images show a clean placeholder;
empty certificate links hide the working link rather than inventing one.

The `certifications` array in `src/data/portfolio.ts` remains the initial fallback
for a fast first paint. The editable database collection replaces it after loading.
`src/data/certificates.json` is the automatic GitHub copy — do not edit that copy
by hand because the next owner-editor save replaces it.

---

## Projects

The `projects` array. Each card has `title`, `category`, `subtitle`,
`description`, `tech` (the badges), `image`, `github`, `demo` and `apk`.

- `githubLabel` changes the GitHub button's text (e.g. `"View on GitHub"`).
- `apk` is a direct `https://` link to an Android APK. Leave it `""` and the
  "Download APK" button is hidden entirely — it only appears for a real link.
- A project with no GitHub or demo link yet: leave that field `""`.

## Skills

`skillGroups` — five groups, each with `title`, `icon`, `blurb` and `skills`.
Add a skill by adding `{ name: "R", icon: "python" }`. The `icon` value must be
one of the names listed in the `SkillIcon` type near the top of the file; use an
existing one if you're unsure.

## Experience, Achievements, Education

- `experience` — timeline entries. `date` and `result` are optional; empty
  strings hide them.
- `achievements` — the achievement cards, plus the counters above them, which
  are counted from this list rather than written by hand.
- `education` — current and previous study. `period` and `note` are optional.

## Contact details and links

`socials` holds `email`, `linkedin` and `github`. These feed the contact cards,
the hero icons, the footer and the search-engine profile data, all at once.
`profile.resumeUrl` is the resume the hero and Resume section download.

## Navigation

`navItems` is the menu. Add a line there only if a section with that `id`
already exists on the page, otherwise the link goes nowhere.

---

## Before you save

- Keep every `{ ... },` block complete — a missing comma or quote stops the
  whole site from building.
- Keep the `import` lines at the top unless you're sure a certificate you
  deleted was the only user of that file.
- If the preview goes blank, the last change you made is the one to undo.
