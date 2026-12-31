#!/usr/bin/env node
/**
 * Phase 3.3 — CLI for Automatic Multilingual Content Translation
 *
 * Commands:
 *   npm run translate:dry-run   -> Estimate workload & cache hits without external API calls
 *   npm run translate:missing   -> Translate missing/stale published Markdown (only when CONTENT_TRANSLATION_ENABLED=true)
 *   npm run translate:check     -> Report outdated or missing translations across EN / FR / PT
 *   npm run translate:validate  -> Validate multilingual Markdown & JSON integrity, safety, and secret exclusion
 *
 * Security Guarantees:
 * - Zero API requests and zero credentials required when CONTENT_TRANSLATION_ENABLED=false.
 * - Never prints or logs API keys (redacts secrets in all error paths).
 * - Blocks accidental VITE_* secret configuration.
 */

import { loadTranslationEngineConfig, redactSecrets } from './translation/config.mjs';
import {
  buildTranslationPlan,
  runTranslationWorkflow,
  validateMultilingualContent,
} from './translation/engine.mjs';

function parseCliArgs(argv) {
  const args = new Set(argv.slice(2));
  const json = args.has('--json');
  const strict = args.has('--strict');

  let mode = 'dry-run';
  if (args.has('--run')) mode = 'run';
  else if (args.has('--check-outdated')) mode = 'check-outdated';
  else if (args.has('--validate')) mode = 'validate';
  else if (args.has('--dry-run')) mode = 'dry-run';

  return { mode, json, strict };
}

function printSectionHeader(title) {
  console.log(`\n[translate] ${title}`);
}

async function main() {
  const { mode, json, strict } = parseCliArgs(process.argv);
  const config = loadTranslationEngineConfig(process.env);

  if (mode === 'dry-run') {
    const result = await runTranslationWorkflow({ dryRun: true });
    if (json || result.mode !== 'dry-run') {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    printSectionHeader('Dry-Run Workload Estimate (0 external API requests)');
    console.log(`  Translation enabled : ${result.enabled ? 'true' : 'false (default)'}`);
    console.log(`  Configured provider : ${result.provider}${result.model ? ` (${result.model})` : ''}`);
    console.log(`  Eligible groups     : ${result.eligibleGroups}`);
    console.log(`  Skipped files       : ${result.skippedFiles} (drafts / private / sensitive / opt-out)`);
    console.log(`  Pending targets     : ${result.pendingTranslations}`);
    console.log(`  Cache hits          : ${result.cacheHits}`);
    console.log(`  Est. API requests   : ${result.estimatedApiRequests} (limit: ${config.limits.maxRequestsPerRun})`);
    console.log(`  Est. API characters : ${result.estimatedApiChars} (limit: ${config.limits.maxCharsPerRun})`);
    console.log(`  Locked / reviewed   : ${result.lockedCount}`);
    console.log(`  Outdated targets    : ${result.outdatedCount}`);
    console.log(`  Blocked secrets     : ${result.blockedSecretCount}`);

    if (result.actions.length > 0) {
      console.log('\n  Planned translations:');
      for (const a of result.actions) {
        const tag = a.cacheHit ? 'CACHE' : `${a.estimatedChars} chars`;
        console.log(`    - ${a.contentType}/${a.contentId}: ${a.sourceLang} -> ${a.targetLang} [${tag}]`);
      }
    }
    if (result.blockedSecrets.length > 0) {
      console.log('\n  Blocked due to detected secret patterns:');
      for (const b of result.blockedSecrets) {
        console.log(`    ! ${b.file}: ${b.reasons.join(', ')}`);
      }
    }
    return;
  }

  if (mode === 'run') {
    const result = await runTranslationWorkflow({ dryRun: false });
    if (json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    if (result.mode === 'disabled') {
      printSectionHeader('Skipped — Automatic Translation Disabled');
      console.log(`  ${result.message}`);
      console.log(`  Pending targets (not translated): ${result.pendingTranslations}`);
      return;
    }

    if (result.mode !== 'run') return;

    printSectionHeader(`Completed (${result.provider}${result.model ? ` / ${result.model}` : ''})`);
    console.log(`  Written files       : ${result.writtenFiles.length}`);
    console.log(`  API requests used   : ${result.apiRequestsUsed}`);
    console.log(`  API characters used : ${result.apiCharsUsed}`);
    console.log(`  Cache hits          : ${result.cacheHits}`);
    console.log(`  Fallbacks           : ${result.fallbacks.length}`);

    for (const file of result.writtenFiles) {
      console.log(`    + ${file}`);
    }
    for (const fb of result.fallbacks) {
      console.log(`    ~ Fallback (${fb.contentId} -> ${fb.targetLang} fell back to ${fb.fallbackLang}): ${fb.reason}`);
    }
    return;
  }

  if (mode === 'check-outdated') {
    const plan = buildTranslationPlan();
    if (plan.config.leakedViteSecretKeys.length > 0) {
      throw new Error(
        `Security error: forbidden VITE_* secret variable(s) detected (${plan.config.leakedViteSecretKeys.join(', ')}).`
      );
    }

    const payload = {
      eligibleGroups: plan.summary.eligibleGroups,
      outdatedCount: plan.summary.outdatedCount,
      missingCount: plan.actions.filter((a) => !plan.outdated.some((o) => o.contentId === a.contentId && o.targetLang === a.targetLang)).length,
      lockedCount: plan.summary.lockedCount,
      outdated: plan.outdated,
      missing: plan.actions.map((a) => ({
        contentType: a.contentType,
        contentId: a.contentId,
        sourceLang: a.sourceLang,
        targetLang: a.targetLang,
        cacheHit: a.cacheHit,
      })),
    };

    if (json) {
      console.log(JSON.stringify(payload, null, 2));
    } else {
      printSectionHeader('Outdated & Missing Translation Status');
      console.log(`  Eligible groups     : ${payload.eligibleGroups}`);
      console.log(`  Outdated targets    : ${payload.outdatedCount}`);
      console.log(`  Missing targets     : ${payload.missingCount}`);
      console.log(`  Locked / approved   : ${payload.lockedCount}`);

      for (const item of payload.outdated) {
        const lockTag = item.locked ? 'MANUAL/APPROVED — review required' : 'GENERATED — stale';
        console.log(`    ! ${item.file} (${item.contentType}/${item.contentId} -> ${item.targetLang}): ${lockTag}`);
      }
      if (payload.outdated.length === 0 && payload.missing.length === 0) {
        console.log('  All eligible published Markdown content is up to date.');
      }
    }

    if (strict && payload.outdatedCount > 0) {
      process.exitCode = 1;
    }
    return;
  }

  if (mode === 'validate') {
    const report = validateMultilingualContent();
    if (json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      printSectionHeader('Multilingual Content Validation');
      console.log(`  Status              : ${report.valid ? 'VALID' : 'FAILED'}`);
      console.log(`  Eligible groups     : ${report.summary.eligibleGroups}`);
      console.log(`  Skipped files       : ${report.summary.skippedFiles}`);
      console.log(`  Errors              : ${report.errors.length}`);
      console.log(`  Warnings            : ${report.warnings.length}`);

      for (const err of report.errors) {
        console.error(`    [ERROR] ${err.file}: ${err.error}`);
      }
      for (const warn of report.warnings) {
        console.warn(`    [WARN]  ${warn.file}: ${warn.warning}`);
      }
    }

    if (!report.valid) {
      process.exitCode = 1;
    }
  }
}

main().catch((err) => {
  const cfg = loadTranslationEngineConfig(process.env);
  console.error(`[translate] Error: ${redactSecrets(err?.message || String(err), cfg.apiKey)}`);
  process.exit(1);
});
