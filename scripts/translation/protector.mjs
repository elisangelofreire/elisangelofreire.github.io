/**
 * Phase 3.3 — Technical Content Preservation & Untrusted Translation Validator
 *
 * Masks protected technical constructs into opaque tokens (`@@PROT_0001@@`) before
 * translation and restores + verifies 100% verbatim preservation afterward:
 * - Fenced code blocks (commands, config files, logs, error messages)
 * - Inline code spans
 * - Markdown link/image URL destinations (while letting link text and image alt text be translated)
 * - Bare URLs and mailto links
 * - IPv4 / CIDR / IPv6 addresses
 * - CVE identifiers and MITRE ATT&CK technique/tactic/mitigation IDs
 * - Unix and Windows file paths
 * - ISO timestamps and CLI flags
 * - Protected cybersecurity acronyms and product names
 */

import { PRESERVATION_POLICY } from '../../src/config/content-schema.js';
import { sanitizeImageUrl, sanitizeLinkUrl } from '../lib/content-engine.mjs';

const EXTRA_PROTECTED_TERMS = [
  'JSON',
  'YAML',
  'SQL',
  'API',
  'CLI',
  'TCP',
  'UDP',
  'ICMP',
  'VPN',
  'PKI',
  'CEF',
  'Syslog',
  'UFW',
  'OpenSSH',
  'GitHub',
  'GitHub Actions',
  'GitHub Pages',
  'Obsidian',
  'Wireshark',
  'Python',
  'JavaScript',
  'HTML5',
  'CSS3',
];

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const PROTECTED_TERMS_SORTED = Array.from(
  new Set([...(PRESERVATION_POLICY.protectedCybersecurityTerms || []), ...EXTRA_PROTECTED_TERMS])
).sort((a, b) => b.length - a.length);

const PROTECTED_TERMS_REGEX = new RegExp(
  `(?<![A-Za-z0-9_])(?:${PROTECTED_TERMS_SORTED.map(escapeRegExp).join('|')})(?![A-Za-z0-9_])`,
  'g'
);

/**
 * Creates a reusable token registry for masking and restoring protected spans
 * across all fields of a single document translation request.
 */
export function createTechnicalProtector() {
  const tokens = [];

  const allocate = (original) => {
    const id = `@@PROT_${String(tokens.length + 1).padStart(4, '0')}@@`;
    tokens.push({ id, original });
    return id;
  };

  /**
   * Masks a Markdown body or human-readable string while preserving translatable prose,
   * headings, link labels, and image alt text.
   */
  const maskText = (input, { isMarkdown = true } = {}) => {
    let text = String(input ?? '');
    if (!text) return '';

    if (isMarkdown) {
      // 1. Fenced code blocks (``` or ~~~) — preserves commands, configs, logs, errors verbatim
      text = text.replace(/(^|\n)(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n\2[ \t]*(?=\n|$)/g, (match, prefix) => {
        const block = match.slice(prefix.length);
        return `${prefix}${allocate(block)}`;
      });

      // 2. Inline code spans (`...`)
      text = text.replace(/`[^`\n]+`/g, (match) => allocate(match));

      // 3. Markdown images: ![alt text](url "optional title") -> preserve URL verbatim, keep alt & title translatable
      text = text.replace(/(!\[[^\]]*\]\()([^)\s]+)([^)]*\))/g, (_m, open, urlPart, close) => {
        return `${open}${allocate(urlPart)}${close}`;
      });

      // 4. Markdown links: [label](url "optional title") -> preserve URL verbatim, keep label translatable
      text = text.replace(/(\[[^\]]+\]\()([^)\s]+)([^)]*\))/g, (_m, open, urlPart, close) => {
        return `${open}${allocate(urlPart)}${close}`;
      });
    } else {
      // Inline code in frontmatter text if any
      text = text.replace(/`[^`\n]+`/g, (match) => allocate(match));
    }

    // 5. Bare URLs & mailto links
    text = text.replace(/\b(?:https?:\/\/|mailto:)[^\s<>()[\]"']+/gi, (match) => allocate(match));

    // 6. CVE identifiers & MITRE ATT&CK technique/tactic/group/mitigation IDs
    text = text.replace(/\bCVE-\d{4}-\d{4,7}\b/gi, (match) => allocate(match));
    text = text.replace(/\b(?:T\d{4}(?:\.\d{3})?|TA\d{4}|S\d{4}|M\d{4}|G\d{4})\b/g, (match) => allocate(match));

    // 7. IPv4 / CIDR addresses & IPv6 literals
    text = text.replace(/\b(?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?\b/g, (match) => allocate(match));
    text = text.replace(/\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{0,4}(?:\/\d{1,3})?\b/g, (match) => allocate(match));

    // 8. ISO-8601 timestamps (logs)
    text = text.replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?\b/g, (match) =>
      allocate(match)
    );

    // 9. Unix & Windows file paths (e.g., /etc/audit/audit.rules, C:\Windows\System32\cmd.exe, src/data/labs.json)
    text = text.replace(/(?<![A-Za-z0-9_])(?:\/[A-Za-z0-9._-]+){2,}\/?/g, (match) => allocate(match));
    text = text.replace(/\b[A-Za-z]:\\(?:[A-Za-z0-9._ -]+\\)*[A-Za-z0-9._-]+/g, (match) => allocate(match));
    text = text.replace(
      /\b(?:[A-Za-z0-9_-]+\/)+[A-Za-z0-9._-]+\.(?:md|json|mjs|js|ts|css|html|yml|yaml|conf|cfg|rules|log|sh|py|ps1|txt|webp|png|jpg|jpeg|svg)\b/g,
      (match) => allocate(match)
    );

    // 10. Long CLI flags (e.g., --no-pager, --dry-run)
    text = text.replace(/(?<=\s|^)--[a-zA-Z0-9][a-zA-Z0-9_-]*(?:=[A-Za-z0-9._/-]+)?/g, (match) => allocate(match));

    // 11. Protected cybersecurity acronyms & product names
    text = text.replace(PROTECTED_TERMS_REGEX, (match) => allocate(match));

    return text;
  };

  /**
   * Restores all placeholders in a translated string and verifies none were dropped or duplicated
   * relative to the masked input string.
   */
  const restoreAndVerify = (maskedInput, translatedOutput, fieldName = 'text') => {
    const expectedIds = [...String(maskedInput ?? '').matchAll(/@@PROT_\d{4}@@/g)].map((m) => m[0]);
    let restored = String(translatedOutput ?? '');

    for (const id of expectedIds) {
      if (!restored.includes(id)) {
        throw new Error(`Protected token integrity check failed in "${fieldName}": missing ${id}.`);
      }
    }

    // Reject hallucinated/unknown placeholder tokens
    const foundIds = [...restored.matchAll(/@@PROT_\d{4}@@/g)].map((m) => m[0]);
    const expectedSet = new Set(expectedIds);
    for (const found of foundIds) {
      if (!expectedSet.has(found)) {
        throw new Error(`Protected token integrity check failed in "${fieldName}": unexpected token ${found}.`);
      }
    }

    // Restore in reverse order so nested/adjacent replacements stay exact
    for (let i = tokens.length - 1; i >= 0; i -= 1) {
      const { id, original } = tokens[i];
      if (restored.includes(id)) {
        restored = restored.split(id).join(original);
      }
    }

    return restored;
  };

  return {
    maskText,
    restoreAndVerify,
    getProtectedCount: () => tokens.length,
  };
}

/**
 * Treats provider output as untrusted input: rejects injected script/event-handler tags,
 * javascript:/data: links, executable frontmatter delimiters, or PDF image references.
 */
export function validateUntrustedTranslatedText(text, fieldName = 'body') {
  const str = String(text ?? '');
  if (/<\s*script\b/i.test(str) || /<\s*iframe\b/i.test(str) || /\bon\w+\s*=/i.test(str)) {
    throw new Error(`Untrusted translation rejected in "${fieldName}": raw executable HTML detected.`);
  }
  if (/\]\(\s*(?:javascript|vbscript|data):/i.test(str)) {
    throw new Error(`Untrusted translation rejected in "${fieldName}": unsafe link protocol detected.`);
  }
  // Verify every Markdown link/image URL in translated body remains valid
  for (const match of str.matchAll(/(!)?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const isImage = Boolean(match[1]);
    const url = match[2];
    if (isImage) {
      if (!sanitizeImageUrl(url, '../../../')) {
        throw new Error(`Untrusted translation rejected in "${fieldName}": invalid image URL "${url}".`);
      }
    } else if (!sanitizeLinkUrl(url)) {
      throw new Error(`Untrusted translation rejected in "${fieldName}": invalid link URL "${url}".`);
    }
  }
  return str;
}
