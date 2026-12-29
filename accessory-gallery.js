(() => {
  const gallery = document.querySelector('.piece-art');
  if (!gallery) return;
  const track = gallery.querySelector('.piece-track');
  setupRailDrag(track, true);
  const dots = [...gallery.querySelectorAll('.piece-dots button')];
  const [prev, next] = gallery.querySelectorAll('.piece-arrow');
  const current = () => Math.round(track.scrollLeft / track.clientWidth);
  function select(index) {
    const i = (index + dots.length) % dots.length;
    track.scrollTo({ left: i * track.clientWidth });
  }
  prev.addEventListener('click', () => select(current() - 1));
  next.addEventListener('click', () => select(current() + 1));
  dots.forEach((dot, i) => dot.addEventListener('click', () => select(i)));
  gallery.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    select(current() + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  track.addEventListener('scroll', () => {
    const index = Math.max(0, Math.min(dots.length - 1, current()));
    dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === index)));
  }, { passive: true });
})();

(() => {
  const player = document.querySelector('#piece-player');
  if (!player) return;
  const video = player.querySelector('video');
  document.querySelector('.piece-portrait').addEventListener('click', () => {
    player.showModal();
    // Leave native controls available if playback requires a second gesture.
    video?.play().catch(() => {});
  });
  player.querySelector('.piece-close').addEventListener('click', () => player.close());
  player.addEventListener('click', event => {
    if (event.target === player) player.close();
  });
  player.addEventListener('close', () => video?.pause());
})();
