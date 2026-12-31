import { initStandalonePage } from '../shared/pageBootstrap.js';
import { renderPolicyDocument } from '../features/policyRenderer.js';

initStandalonePage({
  routeKey: 'legal',
  onRender: (_state, ctx) => {
    renderPolicyDocument('legal-content', 'legalPage', ctx);
  },
});
