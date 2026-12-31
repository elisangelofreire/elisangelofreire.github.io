# Projects & Cybersecurity Labs Publishing Guide (Phase 3.2)

This guide explains how standalone static detail pages for **Project Case Studies** (`/{lang}/projects/{slug}/`) and **Cybersecurity Laboratories** (`/{lang}/labs/{slug}/`) are generated, updated, published, and removed without duplicating JSON data or exposing private content.

---

## 1. Architecture Overview

The unified build-time generator (`scripts/generate-content.mjs`) combines:

1. **Structured JSON catalogs (source of truth for existing public entries):**
   - `src/data/projects.json` — only items in `projects` with `"published": true` generate standalone pages. Entries inside `plannedRoadmap` (`"published": false`) are **never** given detail pages.
   - `src/data/labs.json` — only items in `labs` with `"published": true` generate standalone pages.
2. **Optional Markdown write-ups (Obsidian-compatible):**
   - `content/projects/` — optional detailed case-study write-ups and standalone Markdown projects.
   - `content/labs/` — optional detailed lab walkthroughs, sanitized commands, evidence, and MITRE ATT&CK references.
3. **Generated static outputs (excluded from Git via `.gitignore`):**
   - `/{en,fr,pt}/projects/{slug}/index.html`
   - `/{en,fr,pt}/labs/{slug}/index.html`
   - `src/data/generated/projects-manifest.json`
   - `src/data/generated/labs-manifest.json`

Every build cleans previously generated `/{lang}/{blog,projects,labs}/` folders before emitting fresh pages, so deleted or unpublished entries never leave stale HTML behind.

---

## 2. Adding or Enriching a Project Case Study

### Option A — Enrich an existing JSON project with Markdown (no data duplication)

1. Copy `content/projects/_template.md` to a new file in `content/projects/` (for example, `content/projects/interactive-javascript-quiz.en.md`).
2. Set `projectId` and `slug` to match the existing project's `id` in `src/data/projects.json` (e.g., `interactive-javascript-quiz`).
3. Set `language` (`en`, `fr`, or `pt`) and keep `status: "draft"` while writing.
4. Add only the optional sections that have real, verified content (`architecture`, `implementation`, `challengesAndSolutions`, `resultsAndEvidence`, `relatedLabs`, `relatedArticles`, `references`, and/or Markdown body sections). Empty fields are automatically hidden on the rendered page.
5. Change `status: "published"` when ready and run `npm run build`.

### Option B — Publish a new project

- **Structured multilingual entry:** Add a verified object to `projects` in `src/data/projects.json` with `"published": true` and accurate `status` (`completed`, `in-progress`, `maintaining`, `archived`, or `unverified`).
- **Markdown-authored project:** Create a Markdown file in `content/projects/` with a unique lowercase kebab-case `slug`, `title`, `description`, `language`, and `status: "published"`. It will automatically appear on `/projects/`, on the homepage portfolio grid, and at `/{lang}/projects/{slug}/`.

---

## 3. Adding or Enriching a Cybersecurity Laboratory

### Option A — Enrich an existing JSON lab with Markdown (e.g., `LAB-001`)

1. Copy `content/labs/_template.md` to a new file in `content/labs/` (for example, `content/labs/lab-001.en.md`).
2. Set `labId: "LAB-001"` and `slug: "lab-001"` to match the existing entry in `src/data/labs.json`.
3. Fill only genuinely completed and sanitized sections:
   - `objectives`, `architecture`, `configurationAndMethodology`
   - `commands` (rendered with accessible copy-code buttons)
   - `observationsAndFindings`, `securityRecommendations`, `lessonsLearned`
   - `screenshots` (sanitized images stored under `static/images/labs/...` or validated `https://` URLs — never `.pdf` or `..`)
   - `mitreAttack` (include MITRE ATT&CK references **only** where genuinely observed or applicable in the lab)
   - `relatedProjects`, `relatedArticles`, `relatedSkills`, `references`
4. Keep `status: "draft"` until reviewed, then switch to `status: "published"` and rebuild.

### Option B — Publish a new lab

- Add a verified entry to `src/data/labs.json` (`"published": true`) and/or author a published Markdown file in `content/labs/`.

---

## 4. Previewing, Updating, and Removing Content

- **Preview locally:** Run `npm run dev` (automatically runs `node scripts/generate-content.mjs` before starting Vite).
- **Regenerate static pages only:** Run `npm run content:build`.
- **Production build:** Run `npm run build` (runs content generation + Vite MPA bundling + PDF privacy build guard).
- **Update content:** Edit the JSON entry or Markdown file and rebuild.
- **Unpublish or remove:**
  - For Markdown files: change `status: "published"` back to `status: "draft"`, or delete the `.md` file.
  - For JSON entries: set `"published": false` or remove the item from `projects`/`labs`.
  - Run `npm run build` (or `npm run content:build`). The generator deletes all previously emitted directories before regenerating, guaranteeing zero stale HTML files remain.

---

## 5. Content Integrity & Security Safeguards

- **No fabrication:** Never invent projects, metrics, screenshots, CVEs, or MITRE ATT&CK mappings. Always distinguish `planned`, `in-progress`, `completed`, and `unverified` items accurately.
- **Strict exclusions:** Files starting with `_` or `.`, `README.md`, `drafts/`, `private/`, items with `status !== "published"`, `visibility !== "public"`, or `containsSensitiveData: true`, and `plannedRoadmap` items are never published.
- **Markdown hardening:** Raw HTML is disabled (`html: false`), executable JavaScript frontmatter (`---js`) fails the build, slugs are strictly validated against `^[a-z0-9]+(?:-[a-z0-9]+)*$`, duplicate output paths fail the build, and external links receive `target="_blank" rel="noopener noreferrer"`.
- **Privacy protection:** Never commit credentials, private IPs, raw confidential logs, or private CV PDFs. The Vite privacy guard blocks `.pdf` access in dev and fails production builds if any `.pdf` file enters `dist/`.
- **Automatic translation:** Remains disabled (`CONTENT_TRANSLATION_ENABLED=false`) in Phase 3.2; no external API credentials are used or required.

---

## 6. Unpublished Draft Example (Lab Write-Up)

```markdown
---
labId: "LAB-001"
title: "Home SOC Lab — Containerized Wazuh SIEM & Linux auditd"
slug: "lab-001"
description: "Draft walkthrough documenting isolated Ubuntu auditd telemetry forwarding into containerized Wazuh."
language: "en"
status: "draft"
visibility: "public"
containsSensitiveData: false
labStatus: "in-progress"
category: "siem-log-analysis"
difficulty: "Foundational / Hands-on"
date: "2026-03-01"
environment: "Ubuntu Linux · Docker · Wazuh SIEM · auditd"
commands:
  - title: "Check active auditd rules"
    language: "bash"
    code: |
      sudo auditctl -l
---

## Verification Notes

Keep `status: "draft"` until all telemetry logs and screenshots have been sanitized and verified.
```
