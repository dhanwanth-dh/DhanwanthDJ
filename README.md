# Dhanwanth DJ, portfolio

A portrait made of project screenshots. Scroll and it breaks apart into a flight through the work.

Vite, React, TypeScript and Three.js.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve that build on http://localhost:4173
npm run check      # with preview running: uses the site in Chrome and reports anything broken
```

## Change the content

| What | Where |
|---|---|
| Name, intro, about, email, social links | `src/content/site.ts` |
| Education, internships, skills, awards, certificates, AI section, coding profiles | `src/content/profile.ts` |
| Resume | replace `public/Dhanwanth_DJ_Resume.pdf` |
| Projects: title, text, tags, links, order | `src/content/projects.json` |
| Screenshots | `src/assets/` |
| Portrait | `src/assets/layout/portrait-cutout.png` (transparent background, 3:4) |
| Portrait tone and tile count | `src/content/portrait.config.json` |
| Signature | record with `tools/signature-recorder.html`, save as `src/data/signature.json` |

**Add a project:** put its screenshots in `src/assets/`, add an entry to `projects.json`, run `npm run assets`.

In `projects.json`:

- `featured` (1, 2, 3…) puts a project in the Selected list, in that order.
- `redact` on an image blurs areas out, as `[x, y, width, height]` in fractions of the picture.
- `link` is the live site, `repo` the code. Leave either out if there is none.

Files named in `src/content/hidden-images.json` stay in `src/assets/` but are not shown.

## Put it online

Made for Vercel. For the contact form to deliver messages, create a form at formspree.io and set `FORMSPREE_URL` in the
Vercel project settings. Until then the form offers visitors a ready-made email instead. On another host, set `SITE_URL`
when building so link previews get a full address.

The original screenshots in `src/assets/` are not in this repository. The site is built from the finished copies in `public/`, so they are only needed to run `npm run assets`.

## Deploy

Import the repository in Vercel; it is recognised as a Vite project. Add `FORMSPREE_URL` under Environment Variables so the contact form can deliver messages.
