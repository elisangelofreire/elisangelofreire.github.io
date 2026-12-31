import { initStandalonePage } from '../shared/pageBootstrap.js';
import { renderBlogSection } from '../features/blogRenderer.js';

const pageState = {
  blogCategory: 'all',
};

initStandalonePage({
  routeKey: 'blog',
  onRender: (_shellState, ctx) => {
    renderBlogSection(pageState, ctx, { limit: null, basePrefix: '../', headingLevel: 2 });
  },
});
