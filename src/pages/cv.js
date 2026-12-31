import { initStandalonePage } from '../shared/pageBootstrap.js';
import { bindCvRequestWorkflow, renderCvContent } from '../features/cvRenderer.js';

initStandalonePage({
  routeKey: 'cv',
  onBindEvents: (shellState, ctx) => {
    bindCvRequestWorkflow(shellState, ctx, { blockPrintAlways: true });

    const headerCvBtn = document.getElementById('header-cv-btn');
    if (headerCvBtn) {
      headerCvBtn.addEventListener('click', () => {
        const panel = document.getElementById('cv-request-panel');
        if (panel) {
          panel.hidden = false;
          document.getElementById('cv-request-toggle-btn')?.setAttribute('aria-expanded', 'true');
          const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          panel.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' });
          document.getElementById('cv-req-name')?.focus();
        }
      });
    }
  },
  onRender: (shellState) => {
    renderCvContent(shellState);
  },
});
