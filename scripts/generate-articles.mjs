#!/usr/bin/env node
/**
 * Backwards-compatible entrypoint for Phase 3.1/3.2 static content generation.
 * Delegates to the unified generator in `scripts/generate-content.mjs`.
 */

import { generateAllContent } from './generate-content.mjs';

generateAllContent();
