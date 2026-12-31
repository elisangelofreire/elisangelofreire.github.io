---
# Reusable Obsidian-Compatible Cybersecurity Laboratory Template
# Files starting with "_" and entries with status: draft are NEVER published.
#
# To enrich an existing lab in src/data/labs.json, set `labId` (e.g. "LAB-001")
# and `slug` (e.g. "lab-001") with `language` set to `en`, `fr`, or `pt`.
# To publish a standalone Markdown-only lab, provide a unique lowercase kebab-case `slug`.

labId: "LAB-002"
contentId: "lab-002"
title: "Cybersecurity Laboratory Title"
slug: "lab-002"
description: "Factual summary of what this isolated laboratory practices and documents."
language: "en" # en | fr | pt
status: "draft" # draft | published (ONLY 'published' enters production)
visibility: "public" # public | private
containsSensitiveData: false
translate: true # Set false to opt out of optional Phase 3.3 automatic translation
translationState: "source" # source | generated | approved
translationReviewed: false # Set true on a translated file to lock manual review
approvedTranslations: []

# Honest lab metadata (clearly distinguish planned, in-progress, completed)
labStatus: "in-progress" # planned | in-progress | completed | maintaining | archived
category: "siem-log-analysis" # linux-security | networking | soc-operations | siem-log-analysis | python-cybersecurity | docker-containers | microsoft-azure | iam | cloud-security | security-awareness
additionalCategories:
  - "linux-security"
difficulty: "Foundational / Hands-on"
estimatedDuration: "Ongoing home lab"
date: "2026-01-01"
updated: "2026-01-01"
environment: "Ubuntu Linux · Isolated Virtual / Container Lab"
tools:
  - "Ubuntu Linux"
  - "auditd"
githubUrl: ""

# Optional structured laboratory sections (empty sections are hidden automatically)
objectives:
  - "Document reproducible defensive monitoring steps in an isolated lab."
architecture: ""
configurationAndMethodology: ""
commands:
  - title: "Verify auditd rules"
    language: "bash"
    note: "Sanitized command executed inside an isolated test host."
    code: |
      sudo auditctl -l
observationsAndFindings: ""
securityRecommendations: ""
evidence: "Describe sanitized evidence only. Never include private hostnames, real IPs, credentials, or raw confidential logs."
screenshots: []
# Example when a genuinely captured, sanitized image exists under static/images/labs/:
# screenshots:
#   - src: "images/labs/wazuh-dashboard-sanitized.webp"
#     alt: "Sanitized Wazuh alert overview"
#     caption: "Sanitized alert view from isolated home lab."
lessonsLearned: ""

# Include MITRE ATT&CK entries ONLY where genuinely observed/applicable
mitreAttack: []
# Example:
# mitreAttack:
#   - id: "T1110"
#     name: "Brute Force"
#     tactic: "Credential Access"
#     url: "https://attack.mitre.org/techniques/T1110/"

# Cross-links to existing portfolio entities (optional)
relatedSkills:
  - "ubuntu-linux"
relatedProjects: []
relatedArticles: []
references:
  - title: "MITRE ATT&CK Matrix for Enterprise"
    url: "https://attack.mitre.org/matrices/enterprise/"
---

## Walkthrough Notes

Add optional Markdown notes, tables, commands, and diagrams here. Raw HTML is disabled (`html: false`) and private telemetry must never be committed.
