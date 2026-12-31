---
# Reusable Obsidian-Compatible Project Case Study Template
# Files starting with "_" and entries with status: draft are NEVER published.
#
# To enrich an existing project in src/data/projects.json, set `projectId` (and/or `slug`)
# to match the JSON project `id` and set `language` to `en`, `fr`, or `pt`.
# To publish a standalone Markdown-only project, provide a unique lowercase kebab-case `slug`.

title: "Project Case Study Title"
contentId: "project-case-study-slug"
projectId: ""
slug: "project-case-study-slug"
description: "Concise, factual summary of the project and its real technical scope."
language: "en" # en | fr | pt
status: "draft" # draft | published (ONLY 'published' enters production)
visibility: "public" # public | private
containsSensitiveData: false
translate: true # Set false to opt out of optional Phase 3.3 automatic translation
translationState: "source" # source | generated | approved
translationReviewed: false # Set true on a translated file to lock manual review
approvedTranslations: []

# Honest project metadata (distinguish planned, in-progress, completed, unverified)
projectStatus: "in-progress" # planned | in-progress | completed | maintaining | archived | unverified
type: "personal" # personal | educational | laboratory | case-study | fork | open-source
featured: false
date: "2026-01-01"
updated: "2026-01-01"
year: 2026
categories:
  - "cybersecurity" # cybersecurity | azure-cloud-security | linux-infrastructure | automation-scripting | web-development | ai-technology
technologies:
  - "Ubuntu Linux"
repository: ""
githubUrl: ""
liveDemoUrl: ""
attribution: ""
coverImage: "" # Optional: https:// URL or safe local image path (never .pdf or ..)

# Optional structured case-study fields (empty sections are hidden automatically)
executiveSummary: ""
problemStatement: ""
objectives:
  - "State concrete, verified objectives."
architecture: ""
implementation: ""
securityConsiderations: ""
challengesAndSolutions: ""
testing: ""
resultsAndEvidence: ""
lessonsLearned: ""
futureImprovements: ""
verificationNote: ""

# Cross-links to existing portfolio entities (optional)
skillsDemonstrated:
  - "ubuntu-linux"
relatedArticles: []
relatedLabs: []
references:
  - title: "Official Documentation"
    url: "https://owasp.org/"
---

## Architecture Breakdown

Use standard Markdown headings (`##`, `###`), lists, tables, blockquotes, and fenced code blocks for additional narrative write-up. Raw HTML is disabled for security.

```bash
# Sanitized example command (never include private IPs, tokens, or credentials)
git status
```
