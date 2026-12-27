// Every document entry starts at the top, including reload and back/forward cache.
(() => {
  try { history.scrollRestoration = 'manual'; } catch (_) { /* Browser fallback. */ }
  const reset = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  const resetAfterLayout = () => {
    reset();
    requestAnimationFrame(reset);
  };
  window.addEventListener('pageshow', resetAfterLayout);
  window.addEventListener('load', resetAfterLayout, { once: true });
  document.addEventListener('DOMContentLoaded', resetAfterLayout, { once: true });
})();
