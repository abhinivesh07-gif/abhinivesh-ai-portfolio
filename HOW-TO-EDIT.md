# How to edit this portfolio

Everything about you lives in **one file**: `src/data/portfolio.ts`.
Components only read from it, so you never need to touch the design code.

After you save a change, Lovable pushes it to your connected GitHub repository
by itself, and the live site updates when you publish again.

## The one rule

A link you don't have yet stays `""` (empty). The site then shows a tidy
"Coming soon" state instead of a broken button. Never paste a made-up URL.

---

## Certificates

Find the `certifications` array. One card = one object:

```ts
{
  title: "AI Fundamentals: Foundations for Understanding AI",
  topics: ["AI & ML"],          // filter chips: add or rename freely
  issuer: "IBM SkillsBuild",    // shows next to the building icon
  date: "Nov 2026",             // shows next to the calendar icon
  image: certIbmImg.url,        // the picture on the card
  url: certIbmPdf.url,          // what "View Certificate" opens
}
```

- **Change text** (title, issuer, date, topics): just edit the words. The
  Issuer / Topic / Year filters update on their own — nothing else to change.
- **Reorder cards**: move the whole object up or down in the list.
- **Delete a card**: remove its whole `{ ... },` block.
- **Empty `image`** (`""`) shows a clean placeholder graphic instead of a photo.
- **Empty `url`** (`""`) disables the "View Certificate" button.

### Adding a certificate with a new picture

The picture has to be stored somewhere the site can load it. Two ways:

1. **Paste a public link** — easiest, no upload needed:

   ```ts
   {
     title: "My New Course",
     topics: ["AI & ML"],
     issuer: "Some Academy",
     date: "Dec 2026",
     image: "https://example.com/my-certificate.jpg",
     url: "https://example.com/my-certificate.pdf",
   }
   ```

2. **Reuse an existing certificate's picture** — copy an `image:` / `url:`
   line from another card in the same list, then change the words.

The `cert-*.asset.json` files under `src/assets/certificates/` are pointers
into Lovable's own storage. They are created by an upload, so don't write one
by hand — the file it points at wouldn't exist. If you want a certificate
stored the same way as the others, send the PDF in chat and it gets added for
you.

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
