---
title: "Article Title"
contentId: "article-slug-example"
slug: "article-slug-example"
description: "Concise 1-2 sentence technical summary used for article cards and SEO metadata."
author: "Elisângelo Freire"
date: 2026-01-15
updated: 2026-01-15
language: en
category: cybersecurity
tags:
  - SOC
  - Linux
  - Wazuh
status: draft
visibility: public
containsSensitiveData: false
# Optional Phase 3.3 automatic translation metadata (engine disabled by default)
translate: true
translationState: source # source | generated | approved
translationReviewed: false
approvedTranslations: [] # e.g. [fr, pt] to lock human-reviewed sibling translations
coverImage: ""
relatedProjects: []
relatedLabs:
  - LAB-01
references:
  - label: "Wazuh Documentation"
    url: "https://documentation.wazuh.com/"
---

## Context and Objective

Describe the technical problem, scope, and defensive security objective clearly. Files prefixed with `_` (such as `_template.md`) and any article with `status: draft` are excluded from production builds.

## Environment and Implementation

Document reproducible steps using headings, lists, tables, quotations, and fenced code blocks.

> Keep hostnames, internal IP addresses, credentials, and private data strictly out of public articles.

| Component | Role | Notes |
| --- | --- | --- |
| Ubuntu Host | Monitored endpoint | Collects `auditd` telemetry |
| Wazuh Manager | SIEM analysis | Aggregates and correlates alerts |

```bash
sudo auditctl -l
```

## Key Takeaways

- Summarize verified technical findings concisely.
- Link related projects (`relatedProjects`) or labs (`relatedLabs`) using IDs from `src/data/projects.json` and `src/data/labs.json`.
- Change `status: draft` to `status: published` only when the article is ready for public release.
