# Automatic Multilingual Content Translation (Phase 3.3)

This portfolio includes an **optional, build-time** multilingual translation engine for Markdown content authored in **English (`en`)**, **French (`fr-FR`)**, or **European Portuguese (`pt-PT`)**.

Automatic translation is **disabled by default (`CONTENT_TRANSLATION_ENABLED=false`)**. Standard builds (`npm run build`), development (`npm run dev`), and deployments run with zero external API calls and zero API credentials.

---

## 1. Architecture & Scope

### Supported Content
The build-time engine (`scripts/translation/`) operates exclusively on eligible, published Markdown files under:
- `content/articles/` — Technical blog articles
- `content/projects/` — Optional project case study write-ups
- `content/labs/` — Optional cybersecurity laboratory write-ups

### Preserved Static Data
Existing manually translated JSON files are **never modified or overwritten** by the translation engine:
- `src/data/projects.json`
- `src/data/labs.json`
- `src/i18n/{en,fr,pt}.json`

### Reusable Markdown Outputs & Stable URLs
When enabled, the engine writes missing or stale translations as reusable sibling Markdown files (`<slug>.<lang>.md`) alongside the source file, sharing the same `contentId` and `slug`. The static publisher (`scripts/generate-content.mjs`) then generates standard standalone pages and cross-links:
- `/{lang}/blog/{slug}/`
- `/{lang}/projects/{slug}/`
- `/{lang}/labs/{slug}/`

---

## 2. Environment Variables & Credentials

### Security Rules
- **Never** prefix translation keys or secrets with `VITE_`. Frontend browser bundles must remain 100% credential-free. The CLI actively aborts if any secret-like `VITE_*` variable is detected.
- **Never** commit `.env` files or API keys to Git.
- In CI/CD, store credentials exclusively in **GitHub Actions Secrets** (or encrypted local environment variables).
- All error messages pass through secret redaction so credentials are never printed to terminal logs.

### Configuration Reference (`.env.example`)
| Variable | Default | Required | Purpose |
| --- | --- | --- | --- |
| `CONTENT_TRANSLATION_ENABLED` | `false` | No | Master switch. Must be explicitly `"true"` to call an external provider. |
| `TRANSLATION_PROVIDER` | `gemini` | Only when enabled | Provider adapter: `gemini` (preferred) or `openai-compatible`. |
| `TRANSLATION_MODEL` | `gemini-helium` | No | Model identifier for the chosen provider. |
| `TRANSLATION_API_KEY` | *(empty)* | Only when enabled | Build-time API key (also falls back to `GEMINI_API_KEY` for Gemini). |
| `TRANSLATION_ENDPOINT` | *(empty)* | Only for `openai-compatible` | Custom chat-completions endpoint URL for alternative providers. |
| `TRANSLATION_MAX_REQUESTS_PER_RUN` | `12` | No | Hard cap on external API requests per execution. |
| `TRANSLATION_MAX_CHARS_PER_RUN` | `60000` | No | Hard cap on total source characters sent per execution. |
| `TRANSLATION_MAX_CHARS_PER_ITEM` | `25000` | No | Hard cap on source characters per individual document. |
| `TRANSLATION_TIMEOUT_MS` | `45000` | No | Per-request timeout in milliseconds. |
| `TRANSLATION_CACHE_PATH` | `.cache/translations-cache.json` | No | Persistent SHA-256 translation cache location (gitignored). |

### Provider Independence
The translation engine communicates through a minimal provider interface (`scripts/translation/providers.mjs`):
- **`gemini`** *(preferred default)* — Uses `@google/genai` (installed strictly in `devDependencies`) via the Interactions API with `store: false`, structured JSON schema output, and exponential retry on transient errors.
- **`openai-compatible`** — Allows switching to any OpenAI-compatible translation endpoint by setting `TRANSLATION_PROVIDER=openai-compatible`, `TRANSLATION_ENDPOINT`, `TRANSLATION_MODEL`, and `TRANSLATION_API_KEY`.
- **`mock`** — Deterministic offline adapter used exclusively for automated verification without external network traffic.

---

## 3. CLI Commands

Four npm commands manage the full workflow:

```bash
# 1. Estimate workload, cache hits, outdated files, and secret checks (0 API requests, 0 credentials)
npm run translate:dry-run

# 2. Translate missing or stale unapproved Markdown files (no-op unless CONTENT_TRANSLATION_ENABLED=true)
npm run translate:missing

# 3. Check for outdated or missing translations across EN, FR, and PT
npm run translate:check

# 4. Validate multilingual Markdown/JSON integrity, safe URLs, and secret exclusion
npm run translate:validate
```

Add `--json` to any command (`node scripts/translate-content.mjs --dry-run --json`) for machine-readable CI output.

---

## 4. Technical Accuracy & Protected Content

Before any text leaves the local build machine, `scripts/translation/protector.mjs` masks technical tokens into deterministic `@@PROT_NNNN@@` placeholders and verifies after translation that **every single token is restored verbatim** with zero omissions or mutations:
- Fenced code blocks (` ```...``` `) and inline code spans (`` `...` ``)
- Lab command payloads (`commands[].code` are never sent for translation; only `title` and `note` are translated)
- Markdown link destinations and image `src` paths (while keeping human-readable link labels, image `alt` text, and `caption` translatable)
- Bare URLs (`https://...`, `http://...`)
- CVE identifiers (`CVE-YYYY-NNNNN`), MITRE ATT&CK technique IDs (`T1110`, `T1059.004`), IPv4/CIDR/IPv6 addresses, ISO timestamps, CLI flags, and Unix/Windows file paths
- Protected cybersecurity acronyms and product names (`SOC`, `SIEM`, `Wazuh`, `Microsoft Azure`, `auditd`, `OWASP`, `MITRE ATT&CK`, `TCP/IP`, etc.)

All provider responses are treated as **untrusted input**: `validateUntrustedTranslatedText()` rejects raw `<script>`, `<iframe>`, `<object>`, `<embed>`, inline event handlers (`on*=`), and `javascript:` / `vbscript:` / unsafe `data:` payloads before anything is written to disk.

---

## 5. Privacy & Secret Exclusion Rules

The engine refuses to translate or transmit:
- Any file with `status: draft` (or any status other than `published`)
- Any file with `visibility: private` (or any visibility other than `public`)
- Any file with `containsSensitiveData: true`
- Any file opting out via `translate: false`
- Templates (`_*`), hidden files/folders (`.*`), `README.md`, and files inside `drafts/` or `private/`
- Any `.pdf` file or CV assets
- Any file matching built-in credential/secret detectors (private key headers, API keys, GitHub tokens, AWS keys, JWTs, hardcoded secret assignments). Secret hits also fail `npm run translate:validate`.

---

## 6. Caching, Cost Controls & Fallback Behavior

1. **SHA-256 Caching**: Each source document's translatable fields and body are hashed (`sourceHash`). Unchanged documents are served from `.cache/translations-cache.json` or skipped if their sibling file already matches `sourceHash` — resulting in **0 API calls** on repeat builds.
2. **Dry-Run First**: Run `npm run translate:dry-run` before enabling translation to inspect exact request and character counts against your configured limits.
3. **Hard Guardrails**: If `TRANSLATION_MAX_REQUESTS_PER_RUN`, `TRANSLATION_MAX_CHARS_PER_RUN`, or `TRANSLATION_MAX_CHARS_PER_ITEM` is reached, remaining items fall back cleanly without failing the static build.
4. **Graceful Original-Language Fallback**: If translation is disabled, fails, times out, or fails security validation, no broken file is written. On standalone pages, when a visitor selects a language not yet published for that document, the UI displays a localized notice clearly identifying the original/available language.

---

## 7. Manual Review, Approval & Publication Workflow

1. **Author content** in `en`, `fr`, or `pt` using the Obsidian templates (`content/{articles,projects,labs}/_template.md`) with `status: draft`.
2. **Sanitize & publish**: Remove any private hostnames, IPs, or sensitive logs, verify `visibility: public` and `containsSensitiveData: false`, then set `status: published`.
3. **Validate & dry-run**:
   ```bash
   npm run translate:validate
   npm run translate:dry-run
   ```
4. **Generate missing translations** *(optional, local or dedicated CI job with secrets)*:
   ```bash
   CONTENT_TRANSLATION_ENABLED=true TRANSLATION_PROVIDER=gemini TRANSLATION_API_KEY="***" npm run translate:missing
   ```
   Generated sibling files (`<slug>.fr.md`, `<slug>.pt.md`, etc.) are saved with:
   ```yaml
   translationState: generated
   translationReviewed: false
   sourceLang: en
   sourceHash: "<sha256>"
   ```
5. **Human review & locking**: Review and edit the generated Markdown file. To permanently prevent automatic overwrites on future runs, set:
   ```yaml
   translationState: approved
   translationReviewed: true
   ```
   *(Alternatively, list the language code under `approvedTranslations: [fr, pt]` in the source file. Manually authored files without `translationState: generated` are also automatically locked.)*
6. **Detect outdated translations**: When the source document is edited later, run `npm run translate:check`. Locked/reviewed translations are **never overwritten**, and instead are flagged so you can manually review and update them.
7. **Build static site**:
   ```bash
   npm run build
   ```
   Keep `CONTENT_TRANSLATION_ENABLED=false` in production build environments so deployments remain fast, deterministic, and credential-free.
