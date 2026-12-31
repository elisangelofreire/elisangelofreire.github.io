---
# Canonical Article Frontmatter Template
# Rename this folder/file when creating a new article (files starting with "_" are ignored by builds).
# You may author the original article in English ("en"), French ("fr"), or European Portuguese ("pt").

id: "article-slug-example"
slug: "article-slug-example"
sourceLang: "en" # Allowed values: "en" | "fr" | "pt"
status: "draft" # Allowed values: "draft" | "review" | "published" | "archived" (only "published" is built or translated)
visibility: "public" # Allowed values: "public" | "private" ("private" is strictly excluded from builds and translation APIs)
translate: true # Set to false to disable automatic translation for this article
containsSensitiveData: false # Must remain false for any public article; true blocks automatic translation

# Languages whose translations have been manually reviewed & locked.
# Approved translations are NEVER overwritten by automated regeneration.
approvedTranslations: []

category: "cybersecurity" # cybersecurity | linux | azure | web-security | programming | ai | career-transition
tags:
  - "SOC"
  - "Linux"
  - "Wazuh"

publishedAt: "2026-01-01"
updatedAt: "2026-01-01"

title: "Article Title in Source Language"
summary: "Concise 1–2 sentence technical summary in the source language."
seoTitle: "Article Title — Elisângelo Freire"
seoDescription: "Search-engine meta description (120–160 characters) in the source language."

relatedProjects: []
relatedLabs: []
references:
  - label: "Official Documentation"
    url: "https://example.com"
---

## 1. Context & Objective

Write clear, evidence-based technical notes here.

## 2. Lab Environment & Commands

Fenced code blocks, inline `commands`, file paths (`/etc/audit/rules.d/audit.rules`), URLs, log excerpts, and cybersecurity identifiers (`Wazuh`, `auditd`, `MITRE ATT&CK`) are preserved verbatim during automated translation.

```bash
sudo auditctl -l
```

## 3. Observations & Lessons Learned

Summarize verified results without publishing private hostnames, IP addresses, or credentials.
