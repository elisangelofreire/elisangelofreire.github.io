import { initStandalonePage } from '../shared/pageBootstrap.js';
import { renderPolicyDocument } from '../features/policyRenderer.js';

initStandalonePage({
  routeKey: 'privacy',
  onRender: (_state, ctx) => {
    renderPolicyDocument('privacy-content', 'privacyPage', ctx);
  },
});
