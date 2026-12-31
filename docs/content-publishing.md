# Content Publishing Guide (Phase 3.1 — Markdown Publishing Engine)

This guide explains how to author, preview, publish, update, and remove technical articles using Markdown and Obsidian while preserving strict security, privacy, and multi-language URL conventions.

---

## 1. Directory & Output Structure

- **Source directory**: `content/articles/`
- **Template**: `content/articles/_template.md` (compatible with Obsidian Properties)
- **Generated static article pages** (automatically rebuilt on `npm run content:build` / `npm run build` and gitignored):
  - `/en/blog/<slug>/index.html`
  - `/fr/blog/<slug>/index.html`
  - `/pt/blog/<slug>/index.html`
- **Generated manifest** (automatically consumed by the homepage and `/blog/` directory):
  - `src/data/generated/articles-manifest.json`

> **Automatic translation notice**: Automatic AI translation remains **disabled** (`CONTENT_TRANSLATION_ENABLED=false`) in Phase 3.1. No API keys or external translation services are required.

---

## 2. Frontmatter Schema Reference

Every Markdown article uses YAML frontmatter at the top of the file:

| Field | Required | Type / Values | Notes |
| --- | --- | --- | --- |
| `title` | Yes | String | Display title and `<title>` / OpenGraph title |
| `slug` | Yes | Kebab-case string (`a-z`, `0-9`, `-`) | Output URL segment: `/<language>/blog/<slug>/` |
| `description` | Yes | String | Summary for blog cards and SEO meta description |
| `author` | Optional | String | Defaults to `Elisângelo Freire` |
| `date` | Yes | `YYYY-MM-DD` | Original publication date (used for newest-first sorting) |
| `updated` | Optional | `YYYY-MM-DD` | Last revision date (defaults to `date`) |
| `language` | Yes | `en` \| `fr` \| `pt` | Target language route (`pt` = European Portuguese) |
| `category` | Yes | One of `src/data/articles.json` categories | `cybersecurity`, `linux`, `azure`, `web-security`, `programming`, `ai`, `career-transition` |
| `tags` | Optional | List of strings | Displayed as badges on cards and article headers |
| `status` | Yes | `draft` \| `published` | **Only `published` articles are generated into production** |
| `coverImage` | Optional | `https://...` or relative image path | Allowed extensions: `.webp`, `.png`, `.jpg`, `.jpeg`, `.avif`, `.svg` |
| `relatedProjects` | Optional | List of project IDs | Matches `id` entries in `src/data/projects.json` |
| `relatedLabs` | Optional | List of lab IDs | Matches `id` entries in `src/data/labs.json` (e.g., `LAB-01`) |
| `references` | Optional | List of `{ label, url }` | Validated `https://` or `http://` external references |

---

## 3. Writing an Article (Obsidian or Code Editor)

1. Open `content/articles/` in Obsidian or your editor.
2. Duplicate `content/articles/_template.md` and rename it without a leading underscore, for example:
   - `content/articles/wazuh-auditd-ubuntu-en.md`
   - or organized by folder: `content/articles/wazuh-auditd-ubuntu/en.md`
3. Keep `status: draft` while writing.
4. Write standard Markdown using headings (`##`, `###`), lists, tables, blockquotes, images, and fenced code blocks (` ```bash `, ` ```yaml `, etc.).
   - Table of Contents is generated automatically from `##` and `###` headings (when 2 or more headings exist).
   - Reading time is calculated automatically (~200 words/minute).
   - Every fenced code block automatically receives a language header and an accessible **Copy code** button.

---

## 4. Previewing Locally

Run the content generator and local development server:

```bash
npm run dev
```

- Draft articles (`status: draft`) are **excluded** by default so they never leak into builds.
- To preview an article locally before publishing publicly, temporarily set `status: published`, run `npm run content:build`, and open:
  - `http://localhost:3000/en/blog/<slug>/` (or `/fr/blog/<slug>/`, `/pt/blog/<slug>/`)
  - `http://localhost:3000/blog/` (full directory)
  - `http://localhost:3000/` (homepage displays the 3 most recent published articles)
- Change `status` back to `draft` and re-run `npm run content:build` if the article is not ready to commit or deploy.

---

## 5. Publishing, Updating, and Removing Articles

### Publishing
1. Verify no private hostnames, internal IP addresses, credentials, personal phone numbers, or sensitive logs appear in the text.
2. Set `status: published` and confirm `date` (`YYYY-MM-DD`).
3. Run the verification commands:
   ```bash
   npm run lint
   npm run build
   ```
4. Verify the emitted page exists in `dist/<language>/blog/<slug>/index.html`.

### Updating an Existing Article
1. Edit the Markdown file in `content/articles/`.
2. Update the `updated: YYYY-MM-DD` field.
3. Run `npm run build` — the static HTML page and `articles-manifest.json` regenerate automatically.

### Unpublishing or Removing an Article
- **To unpublish**: change `status: published` back to `status: draft`.
- **To remove permanently**: delete the Markdown file from `content/articles/`.
- Run `npm run build` (or `npm run content:build`). The generator **wipes previously generated `/en/blog/`, `/fr/blog/`, and `/pt/blog/` directories** before regenerating, guaranteeing zero stale HTML pages remain in the workspace or `dist/`.

---

## 6. Built-In Security & Privacy Controls

- **Raw HTML disabled**: `markdown-it` runs with `html: false`; raw HTML tags in Markdown are escaped as text.
- **Safe frontmatter parsing**: Executable JavaScript frontmatter engines are explicitly disabled in `gray-matter`.
- **Strict URL validation**: `javascript:`, `data:`, `vbscript:`, protocol-relative (`//`), and `.pdf` links/images are rejected. External links receive `target="_blank" rel="noopener noreferrer"`.
- **Slug & path-traversal protection**: Slugs must match `^[a-z0-9]+(?:-[a-z0-9]+)*$`, and every generated file path is verified to remain strictly inside the target directory. Duplicate `(language, slug)` paths fail the build immediately.
- **Strict exclusion**: Files/folders starting with `_` or `.`, `README.md`, `drafts/`, `private/`, `status !== published`, `visibility: private`, and `containsSensitiveData: true` never enter production builds.

---

## 7. Unpublished Markdown Example (`status: draft`)

Copy the example below into a new file inside `content/articles/` to start a draft (excluded from builds until `status` is changed to `published`):

```markdown
---
title: "Monitoring Linux Authentication Events with auditd and Wazuh"
slug: "linux-auth-monitoring-auditd-wazuh"
description: "Practical notes on configuring Linux auditd rules on Ubuntu and correlating authentication events inside a containerized Wazuh SIEM lab."
author: "Elisângelo Freire"
date: 2026-02-01
updated: 2026-02-01
language: en
category: linux
tags:
  - Linux
  - auditd
  - Wazuh
  - SOC
status: draft
coverImage: ""
relatedProjects: []
relatedLabs:
  - LAB-01
references:
  - label: "Wazuh Documentation — Log Data Collection"
    url: "https://documentation.wazuh.com/current/user-manual/capabilities/log-data-collection/index.html"
  - label: "Ubuntu Server — Security Auditing with auditd"
    url: "https://ubuntu.com/server/docs"
---

## 1. Objective and Lab Scope

This draft documents how local authentication telemetry from an isolated Ubuntu workstation is forwarded to a containerized Wazuh manager for Tier 1 SOC triage practice.

> Never publish real production hostnames, credentials, or personal network identifiers.

## 2. Reviewing Active auditd Rules

Before adding custom rules, verify the current kernel audit configuration:

```bash
sudo auditctl -l
sudo systemctl status auditd --no-pager
```

## 3. Baseline Watch Rules Summary

| Target File | Watch Key | Security Purpose |
| --- | --- | --- |
| `/etc/passwd` | `identity` | Detect local user account changes |
| `/etc/sudoers` | `scope` | Track privilege escalation policy edits |
| `/var/log/auth.log` | `auth` | Correlate SSH and sudo authentication activity |

## 4. Next Steps Before Publishing

- Verify all sanitized command outputs in the home lab.
- Confirm the `date` and `updated` fields.
- Change `status: draft` to `status: published` and run `npm run build`.
```
