(() => {
  'use strict';
  // Keep the browser Back action for returning to the previous page.
  for (const link of document.querySelectorAll('.graphic-jump a[href^="#"]')) {
    const target = document.getElementById(link.hash.slice(1));
    if (!target) continue;
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }
})();
