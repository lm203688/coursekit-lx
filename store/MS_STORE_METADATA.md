# CourseKit — Microsoft Store Metadata (EN)

> All user-visible store copy is English. Product name: **CourseKit**. Publisher: **LxStudio**.

## Identity

| Field | Value |
|---|---|
| Product name | CourseKit — Materials to course slides and quizzes |
| Publisher | LxStudio |
| Category | Productivity |
| Age rating | Everyone (E) — no adult content, no data collection beyond local processing |
| Primary language | English (United States) |
| Price tier | Free with optional one-time Pro upgrade ($24 one-time) via Paddle (out-of-band) |

## PWABuilder inputs

| Field | Value |
|---|---|
| App URL | https://lm203688.github.io/coursekit-lx/ |
| Web manifest URL | https://lm203688.github.io/coursekit-lx/manifest.webmanifest |
| Package name | com.lxstudio.coursekit |
| Publisher display name | LxStudio |
| Support URL | https://lm203688.github.io/coursekit-lx/ |

## Short description (38 chars, limit 100)

> Materials to course slides and quizzes

## Long description

Turn notes, handouts, or a web page into a course outline, slides, and a section quiz with your own Gemini key. Preview as Markdown or HTML and export. No servers, no accounts, no telemetry.

**Everything is stored on your device.** No servers, no accounts, no telemetry. AI features use your own key (Google Gemini); requests go directly from your app to that provider — we are not in the middle.

**Free** — no account, no sign-up:
- Up to 2 courses/month + AI generation
- up to 20 AI generations/month

**Pro (one-time, via Paddle)**: Everything in Free, no monthly limits ($24 once).

**FAQ**

- **Does it produce PowerPoint files?** No. It exports Markdown and a printable HTML deck. You print the HTML deck to PDF from your browser. No .pptx is produced.
- **Can it host or sell courses?** No. v1 generates course content only. Hosting and selling are out of scope.
- **Where is my material stored?** On your device in IndexedDB. Nothing is uploaded to us; generation sends only the pasted material from your browser to your provider.
- **What does Pro cost?** $24 one-time, no subscription.

## Keywords (8)

course, slides, quiz, teaching, education, lesson plan, learning, local

## Screenshots (1920×1080, English captions — CAPTURE ON A REAL DEVICE BEFORE SUBMITTING)

| File | Caption |
|---|---|
| `screenshots/01-shot1.png` | Paste notes, a handout, or a web page and turn it into a course |
| `screenshots/02-shot2.png` | Generates outline + slide deck + section quiz in one pass |
| `screenshots/03-shot3.png` | Preview as Markdown or a printable HTML deck |
| `screenshots/04-shot4.png` | Export Markdown or printable HTML (print to PDF from your browser) |
| `screenshots/05-shot5.png` | Bring-your-own-key Gemini, session-only, zero upload |

## Icons

- 44×44 (store), 50×50, 120×120, 192×192, 512×512 (repo `icons/`, all generated at assembly).
- Design: product icon glyph, no text.

## Legal / privacy URLs (live)

- Privacy policy: https://lm203688.github.io/coursekit-lx/pages/privacy.html
- Terms of service: https://lm203688.github.io/coursekit-lx/pages/terms.html
- Refund policy: https://lm203688.github.io/coursekit-lx/pages/refund.html

## Release notes

v1.0.0 initial release.

## Open item — out-of-band Paddle (O3)

The Pro upgrade is purchased through **Paddle** (out-of-band checkout), not Microsoft IAP. This path is validated live on PicPress Pro and TextLoom (both MSIX + out-of-band Paddle). If certification flags in-app payments, submit the free-tier store build and keep the PWA (with Paddle Pro) as the full version.
