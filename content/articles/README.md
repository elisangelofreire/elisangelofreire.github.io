# Multilingual Technical Articles (`content/articles/`)

This directory is the single source of truth for Markdown-based technical articles.

## Authoring Rules
1. **Author in any supported language**: Write your original post in English (`en`), French (`fr`), or European Portuguese (`pt`), and declare `sourceLang` in the YAML frontmatter.
2. **Draft & privacy protection**:
   - Files beginning with `_` (such as `_template.md`) are never published or translated.
   - Any file with `status: "draft"`, `visibility: "private"`, `translate: false`, or `containsSensitiveData: true` is **strictly excluded** from both static page builds and the Phase 3 automated translation workflow.
3. **Recommended folder structure per article**:
   ```text
   content/articles/
     _template.md
     wazuh-auditd-home-lab/
       source.md         # Original article authored in EN, FR, or PT-PT
       fr.md             # Optional: manually reviewed/edited French version (locked)
       pt.md             # Optional: manually reviewed/edited European Portuguese version (locked)
   ```
4. **Protecting manual corrections**:
   - Place a reviewed translation in `<article-folder>/<lang>.md` **or** add the language code to `approvedTranslations: ["fr", "pt"]` in frontmatter.
   - Approved/manual files are never overwritten by the automated translation workflow.
5. **Phase status**:
   - **Phase 1 (current)**: Directory, frontmatter schema, cache contract, and security guardrails are in place.
   - **Phase 3 (upcoming, after explicit API approval)**: Automated pre-build translation for the two missing languages + independent static HTML generation at `/en/blog/<slug>/`, `/fr/blog/<slug>/`, and `/pt/blog/<slug>/`.
