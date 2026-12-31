import { initStandalonePage } from '../shared/pageBootstrap.js';
import { renderLabsSection } from '../features/labsRenderer.js';

const pageState = {
  labCategory: 'all',
};

initStandalonePage({
  routeKey: 'labs',
  onRender: (_shellState, ctx) => {
    renderLabsSection(pageState, { ...ctx, basePrefix: '../', headingLevel: 2 });
  },
});
