# Architecter

**From requirements to architecture.**

Architecter is an AI-assisted **system design studio**. You describe a product, state what you know about it, and Architecter helps you turn that into a structured, visual and defensible software architecture: components, connections, trade-offs, decisions and risks.

It is a practical engineering tool, not a chatbot and not a diagram generator. The project is a structured document (requirements, components, relationships, decisions, risks, alternatives); the diagram, the exports and the AI features are views and operations on that document.

<p align="center">
  <img src="docs/flow-animation.gif" alt="The Place an order flow animated step by step: a pulse of light travels along every connection, with a caption for each step" width="100%">
</p>

<p align="center"><em>The <strong>Place an order</strong> flow, simulated at 0.5× speed. Each pulse is one real connection of the architecture.</em></p>

**Live demo:** <https://architecter-rho.vercel.app> (runs with the built-in mock AI, so every feature can be tried without an account or an API key).

## Why the flow animation matters

Most diagram tools show you boxes and arrows and leave you to imagine how a request actually moves through the system. Architecter **plays the flow**:

- Pick a scenario (*Place an order*, *Browse a menu*, *Live delivery tracking*) and press **Simulate flow**.
- A pulse of light travels along each connection, in order. Synchronous calls are orange and asynchronous (event-based) ones are violet, so you can *see* where the system waits and where it does not.
- The active components glow, the rest fade back, and a caption explains each step in plain language ("Order Service asks the Payment Service to authorize the payment").
- Steps that happen in parallel (for example two services consuming the same event) light up together.
- Change the speed (0.5×, 1×, 2×) or stop at any moment. It respects the "reduce motion" setting of your system.

It turns a static diagram into something you can walk a teammate, a client or a student through, which is exactly where most architecture misunderstandings are caught.

## Contents

- [Quick tour](#quick-tour)
- [Capabilities at a glance](#capabilities-at-a-glance)
- [Features](#features)
- [How it works](#how-it-works)
- [Technology stack](#technology-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [AI configuration](#ai-configuration)
- [Sharing, exporting and printing](#sharing-exporting-and-printing)
- [Language and theme](#language-and-theme)
- [Import, export and documents](#import-export-and-documents)
- [Testing](#testing)
- [Security and privacy](#security-and-privacy)
- [Accessibility](#accessibility)
- [Deployment](#deployment)
- [Known limitations](#known-limitations)
- [License and attribution](#license-and-attribution)

## Quick tour

A five-minute walk through the main workflow. Everything works in the [live demo](https://architecter-rho.vercel.app) and in a local install; the AI steps use the built-in mock unless you configure Gemini (see [AI configuration](#ai-configuration)).

### 1. Describe what you are building

Open **New project**, give it a name and describe the product in your own words. Fill in the targets you actually know (users, availability, latency, budget) and **leave blank what you do not know**: Architecter never fills those in for you.

![Creating a project](docs/screenshots/new-project.jpg)

### 2. Analyze and review the requirements

In **Requirements**, press **Analyze requirements** (or **Upload document** for a `.txt`, `.md`, `.pdf` or `.docx` file). You get a review list: functional and non-functional requirements, targets found in your text, assumptions and the questions that are still open. **Nothing is added until you accept it**, and every item keeps its origin: *provided by you*, *assumption*, *recommendation* or *open question*.

![Reviewing extracted requirements before accepting them](docs/screenshots/analysis-review.jpg)

Accepted items land in the requirements workspace, each with its origin and priority:

![The requirements workspace](docs/screenshots/requirements.jpg)

### 3. Ask for an architecture, and approve it change by change

In **Architecture**, press **Suggest architecture**. The result is a *proposal*: a list of changes with a short reason and an origin tag each. Untick what you do not want, then approve. A snapshot of the previous state is saved first, and undo is always available.

![Reviewing an architecture proposal](docs/screenshots/proposal-review.jpg)

### 4. Watch the flows run

Press **Simulate flow**. This is where the diagram comes alive: a pulse of light follows each connection of the chosen scenario while a caption explains the step (see the animation at the top). Use the speed buttons to slow it down while presenting.

![A flow simulation in progress](docs/screenshots/architecture-simulation.jpg)

### 5. Inspect, explain and question every part

Click any component or connection to see its responsibilities, the reason it is there, how it fails and how it scales. **Explain** gives a plain-language walkthrough, **Analyze impact** shows what depends on it, and **Confirm** turns a suggestion into your own decision.

![Inspecting a component](docs/screenshots/component-details.jpg)

The **Advisor** tab answers questions about *your* architecture ("What happens if the API Gateway fails?", "How would it handle ten times the traffic?"), shows what its answer is based on, and says clearly which AI produced it.

![The architecture advisor](docs/screenshots/advisor.jpg)

### 6. Compare alternatives

In **Compare**, set how much each criterion matters to you and see a weighted ranking of the options (for example modular monolith vs. services), with advantages, disadvantages and cost *estimates* that state their assumptions.

![Comparing alternatives](docs/screenshots/compare.jpg)

### 7. Record decisions and risks

**Decisions (ADRs)** keeps Architecture Decision Records with a real lifecycle (proposed, accepted, superseded, deprecated). **Risks & quality** scores risks by likelihood and impact and tracks quality attributes.

![Architecture decision records](docs/screenshots/decisions.jpg)

![Risks and quality attributes](docs/screenshots/risks.jpg)

### 8. Keep and share your work

Projects are saved in your browser. From **Settings** (or the dashboard) export a JSON backup, Markdown documentation, the ADRs or a Mermaid diagram, and restore anything later with **Import backup**.

## Capabilities at a glance

| Capability | Where | What you get |
| --- | --- | --- |
| Requirements with provenance | Requirements | Items tagged as yours, assumed, recommended or unknown; assumptions to confirm; open questions |
| Document import | Requirements | `.txt`, `.md`, `.pdf`, `.docx` read in your browser; originals kept untouched |
| AI analysis, review first | Requirements | Extracted requirements that you accept item by item |
| Architecture proposals | Architecture | Change-by-change proposals, snapshot before applying, undo/redo |
| **Animated flow simulation** | Architecture | A pulse travels along every connection of a scenario, with step captions and speed control |
| Interactive diagram | Architecture | Zoom, pan, minimap, component and connection inspector, structural checks |
| Advisor, explanations, impact | Architecture | Answers grounded in your project, with references and the provider named |
| Alternatives | Compare | Weighted ranking, side-by-side criteria, cost estimates with assumptions |
| ADRs | Decisions | Records with lifecycle, supersede links, Markdown export |
| Risks and quality | Risks & quality | Likelihood × impact scoring, quality attribute scores |
| **Share a link** | Export and share | The whole project packed into the URL fragment; nothing is uploaded and there is no server copy |
| **Diagram as PNG or SVG** | Export and share | Rendered from the project data, crisp at any size, with a key and a title block |
| **Printable document** | Export and share | The whole project on one page, with the diagram on its own landscape page, ready to save as PDF |
| **Flow recording** | Export and share | A video of a flow playing step by step, drawn on a canvas rather than captured from the screen |
| **Spanish and English** | Everywhere | The whole interface in both, detected from the browser and remembered; a real model answers in the chosen language |
| **Light and dark theme** | Everywhere | Follows the system by default, applied before the first paint |
| Backups and restore | Dashboard, Settings | JSON, Markdown, Mermaid, workspace backup, validated import with conflict handling |
| Safe by default | Everywhere | Key kept on the server, usage limits, mock fallback that is always labelled |

## Features

**Requirements you can trust**

- Enter requirements, or upload a document (`.txt`, `.md`, `.pdf`, `.docx`) and review what was extracted before anything is added.
- Every item carries its origin: *provided by you*, *assumption*, *recommendation* or *open question*. Architecter never silently invents a critical requirement: missing information becomes a question.
- Assumptions can be confirmed or rejected. Targets such as budget or traffic are only filled in when you provide them.

**Architecture workspace**

- Interactive diagram (zoom, pan, minimap) with distinct component types, synchronous and asynchronous connections, and assumption markers.
- **Flow simulation:** pick a typical flow (for example *Place an order*) and watch a pulse of light travel along each connection, step by step, with a caption explaining what happens.
- Inspect any component or connection: responsibilities, rationale, failure mode, scaling, related risks and structural impact.
- Add, edit and delete components and connections. Deleting shows what would be affected first.
- Undo / redo and named **snapshots** you can restore.
- Architecture checks that flag orphan components, shared databases and clients bypassing the API.

**AI assistance with you in control**

- Requirements analysis, clarifying questions, architecture generation, component explanations, an architecture **advisor**, impact analysis, ADR drafts, risk suggestions and alternatives.
- AI output is always a **proposal**: architecture changes are listed change by change, you pick what to apply, a snapshot is saved first, and nothing changes until you approve.
- Every answer says which AI produced it (Gemini, the built-in mock, or a flagged fallback).

**Decisions, risks and comparison**

- Architecture Decision Records with a real lifecycle (proposed, accepted, superseded, deprecated).
- Risk register scored by likelihood and impact, and quality attributes with notes.
- Compare alternatives (for example modular monolith vs. services) with weighted criteria. Cost figures are always labelled as estimates and state their assumptions.

**Getting the work out**

- **Share a read-only link.** The whole project is compressed into the part of the URL after `#`, which browsers never send to a server. Nothing is uploaded, nothing is stored, and the recipient can watch the flow simulation before deciding to keep a copy.
- **Diagram as PNG or SVG**, built from the project data rather than screenshotted: vector-sharp, with a key for the component kinds in use and the project name.
- **Printable document** with everything in it (requirements, diagram, components, flows, decisions, risks, alternatives). The diagram gets its own landscape page, and the browser's print dialog saves it as a PDF.
- **Flow recording.** The chosen flow is played onto a canvas and saved as a video, so the animation can go in a slide deck or a message. It is drawn, not screen-captured, so it is clean at any window size.

**Your data**

- Multiple projects saved in your browser, with duplicate, delete, export and restore.
- Workspace backups, import with validation, version checks and conflict resolution.
- Exports generated from the real project data: JSON, Markdown documentation, ADRs and Mermaid diagrams.

## How it works

### Layers

Business logic never lives in React components, and AI never runs in the browser.

```mermaid
flowchart TB
  UI["UI components<br/>(Next.js App Router, Bootstrap 5)"] --> State["State and hooks<br/>(undo/redo history, project context)"]
  State --> Domain["Domain<br/>(Zod schemas, pure logic: architecture, ADRs,<br/>risks, comparison, snapshots, import/export)"]
  State --> Repo["Repositories<br/>(localStorage projects, IndexedDB documents)"]
  UI --> Client["Browser AI provider"]
  Client -->|"POST /api/ai/:task"| API["API route<br/>(validation, usage guard)"]
  API --> Service["AI service<br/>(provider choice, fallback)"]
  Service --> Gemini["Gemini provider<br/>(server only)"]
  Service --> Mock["Mock provider<br/>(deterministic)"]
  Gemini --> Domain
  Mock --> Domain
```

### What happens when you ask the AI something

```mermaid
sequenceDiagram
  participant U as You
  participant B as Browser
  participant A as /api/ai/:task
  participant G as Gemini (server)
  U->>B: Click "Suggest architecture"
  B->>A: Project data (no snapshots, no documents)
  A->>A: Validate request, check usage limits
  A->>G: Prompt + JSON schema (key stays on the server)
  G-->>A: JSON
  A->>A: Parse, validate with Zod, assign ids, verify references
  A-->>B: Result + which provider answered
  B->>B: Validate again with Zod
  B-->>U: Proposal to review, never applied automatically
```

If Gemini is not configured, fails, times out or hits a limit, the built-in mock answers instead and the interface says so.

### Domain model

The data model is defined once, as [Zod](https://zod.dev) schemas in [`src/domain/schemas.ts`](src/domain/schemas.ts); all TypeScript types are inferred from them. A project holds requirements, targets, assumptions, open questions, components, relationships, flows, ADRs, risks, quality attributes, alternatives, snapshots and source documents, and is validated as a whole (for example, a connection can never point at a component that does not exist).

### Project structure

```
src/
  app/            Next.js routes and the API route handlers (thin)
  components/     UI: diagram, panels, layout, projects, ui primitives
  domain/         Schemas, types and pure business logic (no React, no I/O)
  ai/             Provider interface, mock, Gemini provider, server service,
                  usage guard, browser client provider
  repositories/   Project storage (localStorage) and document store (IndexedDB)
  services/       Diagram layout, document text extraction
  state/          Undo/redo history, project context, hooks
  config/         Security headers
  mock/           The demo project
tests/            Vitest unit and integration tests
```

## Technology stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript (strict) |
| UI | Bootstrap 5 and custom CSS, Bootstrap Icons, Lexend font |
| Diagram | [React Flow](https://reactflow.dev) with dagre layout; animation with [Motion](https://motion.dev) |
| Validation | Zod 4 |
| AI | Google Gemini through `@google/genai`, server side only, behind a provider abstraction |
| Documents | `unpdf` (PDF), `mammoth` (DOCX), `jszip`, all running in the browser |
| Storage | `localStorage` behind a repository interface; IndexedDB for original uploaded files |
| Language | English and Spanish, with no dependency: typed dictionaries and a `useT()` hook |
| Theme | Bootstrap 5.3's `data-bs-theme` plus the project's own tokens, applied before the first paint |
| Exports | Hand-written SVG from the project data; PNG and video through a canvas; no export library |
| Tests | Vitest, `fake-indexeddb` |

Mermaid is used for **export only**. The diagram is rendered from the project's own data, so it can be inspected, edited and animated.

## Getting started

Requirements: **Node.js 20.9 or newer** and npm.

```bash
npm install
cp .env.example .env.local   # optional: add your Gemini key (see below)
npm run dev
```

Open <http://localhost:3000>. The app works without any configuration: with no Gemini key it uses the built-in mock AI and says so in the interface. A demo project (*QuickBite Delivery*) is added the first time you open it.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Unit and integration tests |
| `npm run check` | Lint, type check, tests and build, in that order |

## Environment variables

Read on the **server only** and never sent to the browser. Copy [`.env.example`](.env.example) to `.env.local` (it is git-ignored).

| Variable | Default | Meaning |
| --- | --- | --- |
| `AI_PROVIDER` | `auto` | `auto` uses Gemini when a key exists, `gemini` always tries Gemini, `mock` never calls an external API |
| `GEMINI_API_KEY` | *(empty)* | Your key from [Google AI Studio](https://aistudio.google.com/apikey) |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Model name. Names change over time: check Google's documentation |
| `AI_TIMEOUT_MS` | `20000` | Timeout of one model call (1000 to 55000) |
| `AI_MAX_ATTEMPTS` | `3` | Total attempts for temporary failures, including the first (1 to 4) |
| `AI_FALLBACK_TO_MOCK` | `true` | On failure, answer with the mock (flagged) instead of returning an error |
| `AI_RATE_LIMIT_PER_MINUTE` | `10` | Gemini requests per client IP per minute. `0` disables |
| `AI_DAILY_BUDGET` | `300` | Gemini requests per UTC day for the whole deployment. `0` means unlimited |

## AI configuration

**Providers.** The app talks to an `AIProvider` interface with two implementations: a deterministic **mock** (rules over your project data, no network) and **Gemini**. The server chooses between them from the environment; the browser never sees the key.

**Structured output.** Gemini is asked for JSON that matches a schema, and the response is validated again with Zod before it reaches the application. The model never chooses identifiers, statuses or timestamps: those are assigned by the application. References the model makes (components in a connection, components in a risk) are checked against the real project, and anything that cannot be verified is dropped. For impact analysis, dependents and dependencies come from the graph itself and the model only writes the summary.

**Reliability.**

- One timeout per call and a bounded number of attempts with exponential backoff and jitter.
- Only temporary failures are retried (429 with a short wait, 5xx, network, timeouts, malformed output). Authentication errors and daily quota exhaustion fail immediately, because retrying would only waste quota.
- Malformed JSON and schema violations are rejected and retried a limited number of times.
- On failure the built-in mock answers and the interface shows a notice with the reason. Set `AI_FALLBACK_TO_MOCK=false` to return an error instead.
- Error messages shown to users never contain raw provider text, and logs never contain keys or user content. In development only, a redacted diagnostic line is printed to help configuration.

**Free-tier note.** Google's free tier has small limits (on the model used during development: 5 requests per minute and 20 per day). When the quota is used up the app falls back to the mock and says so; it is not an error in Architecter.

**Usage limits for public deployments.** Only requests that would call Gemini are counted. There is a per-client rate limit (`429` with `Retry-After`) and a global daily budget; when the budget is used up the mock answers, flagged. If the limiting code itself ever fails, the guard **fails safe**: the request is answered by the mock and the paid model is not called.

## Sharing, exporting and printing

Everything is in one place: **Export and share**, in the architecture toolbar and in a project's Settings.

| What | Produces | Notes |
| --- | --- | --- |
| Share a read-only link | A URL | The project rides in the fragment (`/s#…`), which is never sent to a server. Snapshots and uploaded documents are left out, and the dialog says so. A full project comes to roughly 12,000 characters; past 8,000 you are warned that some chat apps cut long links |
| Diagram as PNG | `.png` | Twice the screen resolution, scaled down automatically for very large diagrams |
| Diagram as SVG | `.svg` | Vector, editable in other tools. The same file is embedded in the printable document |
| Printable document | A page to print | `@media print` hides the application chrome and forces the light palette; the diagram prints on its own landscape page |
| Record the flow | `.webm` (or `.mp4`) | Needs a browser that can record a canvas. The codec the browser chooses decides the extension |
| JSON, Markdown, ADRs, Mermaid | Text files | As before, generated from the project data |

Opening a shared link shows the project read-only, with the interactive diagram and the flow
simulation. **Save in my browser** copies it in; if a project with that id is already there, both
are kept.

## Language and theme

The interface is available in **English and Spanish**. The language is taken from the browser the
first time and remembered afterwards; the switch is in the top bar, next to the theme. The chosen
language travels with every AI request, so a configured Gemini answers in it.

The **theme** follows your operating system by default, with light and dark available explicitly.
Both the theme and the language are applied by a tiny same-origin script before the first paint,
so there is no flash of the wrong theme and assistive technology never reads the wrong language.

Not translated: text an AI produces (the built-in mock composes English from fixed rules, and is
labelled as a mock wherever it appears), the demo project's own content, and the browser tab's
title.

## Import, export and documents

**Projects** are stored in your browser (`localStorage`), one entry per project, so a damaged entry cannot affect the others. Entries are validated when loaded; unreadable ones are reported and kept until you decide to download or remove them. If the browser's storage is full or blocked, Architecter tells you and offers a backup download.

**Export** from the dashboard or a project's Settings: JSON backup, Markdown documentation, ADRs and a Mermaid diagram. They are generated from the project data, never from a separate AI summary.

**Import** accepts a project file or a whole-workspace backup. You see everything the file contains, and every validation problem, **before** anything is saved. If a project already exists you choose to keep both, replace it or skip it; projects are never merged. Backups from older schema versions are migrated; files from newer versions are refused with a clear message. Source documents keep their extracted text in backups, but the original files are not included.

**Documents.** `.txt`, `.md`, `.pdf` (up to 5 MB, 150 pages) and `.docx` (up to 5 MB) are read in your browser; nothing is uploaded. Files are validated by size and by their actual signature, not only their extension, and `.docx` archives are checked against zip bombs. You see the extracted text, then choose *Attach only* or *Attach and analyze*. The original file is kept untouched in IndexedDB and can be downloaded again. Extracted requirements always go through a review step.

## Testing

```bash
npm test
```

More than 320 tests cover the domain logic, schemas, import and migration, the storage layer (including corrupted data and a full browser storage), document validation and extraction with real PDF and DOCX files, the AI provider (retries, timeouts, malformed output, quota handling, fallback), the HTTP handler, the usage guard, security headers, the diagram geometry and SVG export, the share-link codec (including truncated and hostile input), the flow recorder's timing, both translation dictionaries and a **full end-to-end workflow** from a description to a restored backup.

Calls to the real Gemini API are **not** part of the automated suite (they need a key and consume quota). The Gemini provider is tested against a fake model client, and was verified manually against the real API. CI runs lint, type check, tests, a production build and a dependency audit ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

## Security and privacy

- The Gemini key is read on the server only. The browser bundle contains no key and no SDK, and a test checks it.
- All structured AI output is validated with Zod before it enters the application, and again in the browser.
- No raw HTML is ever rendered (there is no `dangerouslySetInnerHTML`; a test enforces it). Document text, AI text and exports are displayed as plain text.
- API input is validated with strict schemas and size limits. Uploaded files are validated and processed in the browser.
- Security headers on every response: a Content Security Policy that only allows this origin (production), `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` and HSTS.
- Your projects never leave your browser, except the project data you send to the AI when you use an AI feature. If you configure Gemini, that data is sent to Google under Google's terms.

## Accessibility

Semantic landmarks and headings, a skip link, labelled controls, a visible focus ring, native `<dialog>` modals (focus is trapped, Escape closes, focus returns to the opener), text alternatives for ratings and icons, errors announced to assistive technology, AA contrast, and `prefers-reduced-motion` respected, including in the flow animation. An automated script checked control names, labels, duplicate ids, heading order, language, landmarks and computed contrast on every screen. It has not been tested with a screen reader.

## Deployment

Architecter is a standard Next.js app and is prepared for [Vercel](https://vercel.com). Nothing is deployed automatically.

1. Push the repository to GitHub.
2. Import it in Vercel (framework preset: Next.js, defaults are fine).
3. Add the environment variables from the table above. For a public site, set at least `GEMINI_API_KEY`, `AI_RATE_LIMIT_PER_MINUTE` and `AI_DAILY_BUDGET`. Without a key the site works with the mock.
4. Deploy.

Things to know:

- The AI route allows up to 60 seconds, well inside the current platform default. If your host caps function duration below that, lower `AI_TIMEOUT_MS` and `AI_MAX_ATTEMPTS` accordingly.
- The usage guard keeps its counters **in memory of each server instance**. On serverless hosting, instances do not share counters, so limits are approximate. For strict enforcement put a shared store (for example Redis) behind the same `AIGuard` interface, or use your host's rate limiting.
- Never commit `.env.local`. Rotate the key immediately if it is ever exposed.

## Known limitations

- **Storage is per browser.** Projects live in `localStorage`: no accounts, no sync between devices, and a limit of a few MB. Back up regularly.
- **Backups exclude original documents** (only their extracted text).
- **Scanned PDFs are not supported** (no OCR), and PDFs with columns or tables may extract out of order.
- **The analysis reads at most 12,000 characters** of a document; the interface says when text is cut.
- **AI quality depends on the model** and can be wrong. Treat every proposal as a draft to review.
- **Usage limits are per instance** on serverless hosting (see above).
- The diagram is laid out automatically and nodes cannot be dragged; there are no infrastructure boundary boxes yet.
- **A share link carries the whole project**, so anyone who has it can read the project and a link already sent cannot be taken back. Snapshots and uploaded documents are deliberately left out.
- **Recording a flow needs a browser that can record a canvas** (a recent Chrome, Edge or Firefox). Where it cannot, the action says so and points at the PNG export.
- **The interface is translated, the content is not.** The built-in mock answers in English whatever the language, and so does the demo project; a configured Gemini answers in the chosen language. The browser tab's title stays in English, because it comes from the framework's metadata and is re-applied after hydration.
- Mobile layouts were checked at 360 px in a desktop browser, not on physical devices, and a screen reader has not been used.
- The Gemini model name and the response schema support can change on Google's side.

## License and attribution

Architecter is released under the [Architecter License](LICENSE): the permissive **MIT License plus an attribution requirement**. You are free to use, modify, distribute and even sell it, **as long as you credit the original author**:

> **Based on Architecter by laynierdev**, <https://github.com/laynierdev/architecter>

How the credit must be given depends on how you use it:

| If you... | You must... |
| --- | --- |
| Fork, copy or redistribute the code, or build a derivative work | Keep the `LICENSE` file and copyright notice, and include the credit above in your README or main documentation |
| Run it (or something derived from it) as an app or service that other people can access, free or paid | Show the credit somewhere your users can see it, such as an *About*, *Credits* or footer area (this app does it in the dashboard footer and in Settings) |
| Write, publish, teach or research with it | Cite it. GitHub's **Cite this repository** button uses [`CITATION.cff`](CITATION.cff) |

The credit may not be removed or hidden, and modified versions must be marked as modified.

> **Note.** Because it adds a condition to MIT, this license is *source-available with attribution* rather than a license approved by the [Open Source Initiative](https://opensource.org/licenses). It is plain-language and was not reviewed by a lawyer: if the exact legal wording matters for you, have it reviewed.

### Third-party credits

Diagrams are rendered with [React Flow](https://reactflow.dev) (xyflow), whose attribution is left visible in the diagram corner, animated with [Motion](https://motion.dev), and laid out with [dagre](https://github.com/dagrejs/dagre). Icons are [Bootstrap Icons](https://icons.getbootstrap.com). Each dependency keeps its own license.
