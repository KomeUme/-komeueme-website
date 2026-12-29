// Run after the gallery and language initializers have rendered their content.
document.addEventListener('DOMContentLoaded', () => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || !window.IntersectionObserver || !Element.prototype.animate) return;

  const home = document.querySelector('.top-hero');
  const repeatOnEntry = Boolean(home || document.querySelector(
    'main.accessory-detail, main.archive-detail, .profile-statement, [data-about-grid]'
  ));
  const page = home ? 'home' : location.pathname.replace(/\.html$/, '');
  const key = 'page-reveal-v1:' + page + (document.querySelector('[data-news-detail]') ? location.search : '');
  try {
    if (!repeatOnEntry && sessionStorage.getItem(key)) return;
  } catch { /* Storage is optional in private browsing. */ }

  const targets = home
    ? '.top-name-block h1, .top-artist-field, .top-intro-block, .top-selected-head h2, .top-link-card h2, .top-category-english, .top-notice-content, .top-notice-empty'
    : '.intro h1, .gallery-group-heading, .gallery h2:not(.gallery-group-heading h2), .portfolio-caption, .work-detail-caption .caption-title, .work-detail-caption .caption-meta-list, .work-detail-caption .caption-text, summary h2:not(#newsletter-title), .profile-statement h3, [data-about-grid] h2, .privacy-content h2';

  const seenWorks = new Set();
  let started = false;
  const observer = new IntersectionObserver(entries => {
    const opening = !started;
    for (const entry of entries) {
      if (!entry.isIntersecting || !entry.intersectionRect.height) continue;
      const element = entry.target;
      observer.unobserve(element);
      if (motion.matches) continue;

      if (!started) {
        started = true;
        try { if (!repeatOnEntry) sessionStorage.setItem(key, '1'); } catch { /* Once per document instead. */ }
      }

      if (element.matches('.work-image-link img')) {
        const id = element.closest('[data-work-id]')?.dataset.workId;
        if (!id || seenWorks.has(id)) continue;
        seenWorks.add(id);
      }
      const image = element.matches('img, [data-reveal-image]');
      const first = element.matches('h1, .work-detail-caption .caption-title');
      const second = element.matches('.top-artist-field, .caption-meta-list, .gallery-group-heading');
      let delay = 0;
      if (opening && !first) {
        delay = second ? 100 : 200;
        if (element.matches('.gallery-grid-sectioned .portfolio-caption')) delay = 280;
      }
      if (element.matches('.accessory-head h2')) delay = 0;
      if (element.matches('.accessory-controls p, .accessory-card p')) delay = 100;
      element.animate([
        { translate: image ? '0 -12px' : '0 18px', opacity: 0 },
        { translate: '0 0', opacity: 1 }
      ], {
        delay,
        duration: image ? 1050 : 900,
        easing: 'cubic-bezier(.26, .85, .32, 1)',
        fill: 'backwards'
      });
    }
  }, { threshold: [0, 0.01] });

  const observe = element => {
    if (element.tagName !== 'IMG') {
      observer.observe(element);
      return;
    }
    const watch = () => {
      if (element.isConnected && element.naturalWidth && !motion.matches) observer.observe(element);
    };
    if (element.complete) watch();
    else element.addEventListener('load', watch, { once: true });
  };

  // A grouped illustration moves as one unit, not once per nested image.
  const groupTargets = '[data-reveal-group] :is(h1, h2, h3, h4, h5, h6, p, img)';
  const observeContent = () => document.querySelectorAll(targets + ', [data-reveal-image], [data-reveal-text], ' + groupTargets).forEach(element => {
    if (!element.parentElement.closest('[data-reveal-image], [data-reveal-text]')) observe(element);
  });

  observeContent();
  if (repeatOnEntry) {
    // Restoring from the back/forward cache skips DOMContentLoaded.
    window.addEventListener('pageshow', event => {
      if (!event.persisted || motion.matches) return;
      observer.disconnect();
      started = false;
      observeContent();
    });
  }

  const observeImages = gallery => gallery.querySelectorAll('.work-image-link img').forEach(observe);
  document.querySelectorAll('[data-gallery]:not([data-gallery-id="top-selected"])').forEach(gallery => {
    observeImages(gallery);
    gallery.addEventListener('gallery-rendered', () => observeImages(gallery));
  });
}, { once: true });
