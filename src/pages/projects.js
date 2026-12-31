import { initStandalonePage } from '../shared/pageBootstrap.js';
import { syncExternalLinkHints } from '../shared/i18n.js';
import {
  bindPortfolioFilterEvents,
  openProjectCaseStudy,
  renderPlannedRoadmap,
  renderPortfolioControls,
  renderPortfolioGrid,
} from '../features/portfolioRenderer.js';

const pageState = {
  portfolioCategory: 'all',
  portfolioTech: 'all',
  portfolioType: 'all',
  portfolioStatus: 'all',
  portfolioYear: 'all',
  portfolioSort: 'featured',
};

let latestCtx = null;

function buildPortfolioCtx(ctx) {
  const enriched = {
    ...ctx,
    basePrefix: '../',
    headingTag: 'h2',
    roadmapHeadingTag: 'h3',
    onOpenCaseStudy: (project) => openProjectCaseStudy(project, enriched),
  };
  return enriched;
}

initStandalonePage({
  routeKey: 'projects',
  onBindEvents: (_shellState, ctx) => {
    latestCtx = buildPortfolioCtx(ctx);
    bindPortfolioFilterEvents(pageState, () => {
      if (latestCtx) {
        renderPortfolioGrid(pageState, latestCtx, { announce: true });
        syncExternalLinkHints(latestCtx.t);
      }
    });
  },
  onRender: (_shellState, ctx) => {
    latestCtx = buildPortfolioCtx(ctx);
    renderPortfolioControls(pageState, latestCtx);
    renderPortfolioGrid(pageState, latestCtx);
    renderPlannedRoadmap(latestCtx);
  },
});
