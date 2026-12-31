#!/usr/bin/env node
/**
 * Defensive Security Regression Test Suite (Phase 4.1.1)
 *
 * Verifies:
 * 1. F-02: safeHref() and safeHttpsUrl() URL validation guards
 *    (blocks protocol-relative URLs, control characters, backslash tricks,
 *    javascript:/data:/vbscript:/file:/blob:, while preserving legitimate paths).
 * 2. F-07: Translation endpoint HTTPS allowlist validation & outbound privacy warning checks.
 */

import assert from 'node:assert/strict';
import { safeHref, safeHttpsUrl } from '../src/utils/safeDom.js';
import {
  detectPrivacyWarnings,
  detectSensitiveSecrets,
  validateTranslationEndpoint,
} from './translation/config.mjs';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
}

// ---------------------------------------------------------------------------
// F-02: safeHref() regression tests
// ---------------------------------------------------------------------------
check('safeHref allows internal fragments and relative navigation', () => {
  assert.equal(safeHref('#about'), '#about');
  assert.equal(safeHref('./blog/'), './blog/');
  assert.equal(safeHref('../projects/'), '../projects/');
  assert.equal(safeHref('/cv/'), '/cv/');
  assert.equal(safeHref('/en/blog/wazuh-lab/'), '/en/blog/wazuh-lab/');
});

check('safeHref allows legitimate HTTPS and mailto links', () => {
  assert.equal(safeHref('https://github.com/elisangelofreire'), 'https://github.com/elisangelofreire');
  assert.equal(
    safeHref('mailto:elisfreire1@gmail.com?subject=Portfolio'),
    'mailto:elisfreire1@gmail.com?subject=Portfolio'
  );
});

check('safeHref rejects protocol-relative and backslash-relative URLs', () => {
  assert.equal(safeHref('//evil.example/phish'), '');
  assert.equal(safeHref('///evil.example/phish'), '');
  assert.equal(safeHref('/\\evil.example/phish'), '');
  assert.equal(safeHref('\\evil.example/phish'), '');
  assert.equal(safeHref('   //evil.example/phish  '), '');
});

check('safeHref rejects unsafe schemes and control-character obfuscation', () => {
  assert.equal(safeHref('javascript:alert(1)'), '');
  assert.equal(safeHref('JAVASCRIPT:alert(1)'), '');
  assert.equal(safeHref('java\tscript:alert(1)'), '');
  assert.equal(safeHref('java\nscript:alert(1)'), '');
  assert.equal(safeHref('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(safeHref('vbscript:msgbox(1)'), '');
  assert.equal(safeHref('file:///etc/passwd'), '');
  assert.equal(safeHref('blob:https://example.com/123'), '');
  assert.equal(safeHref('https://example.com/\r\nInjected-Header: 1'), '');
  assert.equal(safeHref('mailto:test@example.com\nBcc:evil@example.com'), '');
  assert.equal(safeHref('/path\u0000null'), '');
  assert.equal(safeHref(null), '');
  assert.equal(safeHref(123), '');
});

// ---------------------------------------------------------------------------
// F-02: safeHttpsUrl() regression tests
// ---------------------------------------------------------------------------
check('safeHttpsUrl enforces strict https:// without control chars or protocol-relative paths', () => {
  assert.equal(safeHttpsUrl('https://www.credly.com/users/elisangelo-afonseca-freire'), 'https://www.credly.com/users/elisangelo-afonseca-freire');
  assert.equal(safeHttpsUrl('http://example.com'), '');
  assert.equal(safeHttpsUrl('//example.com'), '');
  assert.equal(safeHttpsUrl('/\\example.com'), '');
  assert.equal(safeHttpsUrl('javascript:alert(1)'), '');
  assert.equal(safeHttpsUrl('https://example.com/cert\r\n'), '');
});

// ---------------------------------------------------------------------------
// F-07: Translation endpoint & privacy warning tests
// ---------------------------------------------------------------------------
check('validateTranslationEndpoint accepts approved official HTTPS endpoints', () => {
  const url = validateTranslationEndpoint('https://api.openai.com/v1/chat/completions');
  assert.equal(url.hostname, 'api.openai.com');
  const custom = validateTranslationEndpoint('https://gateway.corp.example/v1/translate', {
    allowedHosts: ['gateway.corp.example'],
  });
  assert.equal(custom.hostname, 'gateway.corp.example');
});

check('validateTranslationEndpoint blocks HTTP, loopback, private IPs, metadata IPs, and unapproved hosts', () => {
  const invalidEndpoints = [
    '',
    'http://api.openai.com/v1/chat/completions',
    'http://localhost:8080/v1/chat/completions',
    'https://localhost/v1/chat/completions',
    'https://127.0.0.1/v1',
    'https://169.254.169.254/latest/meta-data/',
    'https://10.0.0.5/api',
    'https://192.168.1.10/api',
    'https://172.16.0.1/api',
    'https://user:pass@api.openai.com/v1',
    'https://untrusted.example.invalid/v1',
  ];
  for (const candidate of invalidEndpoints) {
    assert.throws(() => validateTranslationEndpoint(candidate), `Expected rejection for: ${candidate}`);
  }
});

check('detectPrivacyWarnings flags possible PII categories without returning values', () => {
  const hits = detectPrivacyWarnings(
    'Contact +33 6 12 34 56 78 or 12 rue Victor Hugo, Date of birth: 01/02/1990'
  );
  assert.ok(hits.includes('possible-phone-number'));
  assert.ok(hits.includes('possible-residential-address'));
  assert.ok(hits.includes('possible-date-of-birth'));
  // Ensure raw values are never echoed back in warning identifiers
  assert.ok(!hits.join(' ').includes('12 34 56 78'));
  assert.ok(!hits.join(' ').includes('Victor Hugo'));

  assert.deepEqual(
    detectPrivacyWarnings('Wazuh SIEM deployed in Marseille, France on Ubuntu 24.04 LTS.'),
    []
  );
});

check('detectSensitiveSecrets catches API tokens while allowing normal technical prose', () => {
  assert.ok(detectSensitiveSecrets('-----BEGIN RSA PRIVATE KEY-----').includes('private-key-block'));
  assert.deepEqual(detectSensitiveSecrets('Zero credentials stored in static assets.'), []);
});

console.log(`[test:security] PASSED — ${passed} defensive security regression test(s) verified.`);
