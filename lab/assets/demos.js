(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const videos = [...document.querySelectorAll('.research-demo video')];
  const ratios = new Map();
  const attempted = new Set();

  // Play each demonstration once. Leave replay and scrubbing to the viewer.
  function update() {
    for (const video of videos) {
      if ((document.hidden || !ratios.get(video)) && !video.paused) {
        video.pause();
        // Resume only interruptions caused by scrolling or hiding the tab.
        if (!video.ended) attempted.delete(video);
      }
    }
    if (document.hidden || motion.matches || navigator.connection?.saveData ||
        videos.some(video => !video.paused)) return;
    const candidate = videos.find(video => ratios.get(video) >= .5 && !attempted.has(video));
    if (candidate) {
      attempted.add(candidate);
      candidate.play().catch(() => {}); // Native controls remain available.
    }
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => ratios.set(entry.target, entry.intersectionRatio));
    update();
  }, {threshold: [0, .01, .5]});
  videos.forEach(video => {
    video.addEventListener('play', () => {
      attempted.add(video);
      videos.forEach(other => { if (other !== video) other.pause(); });
    });
    video.addEventListener('ended', update);
    observer.observe(video);
  });
  motion.addEventListener('change', () => {
    if (motion.matches) videos.forEach(video => video.pause());
  });
  document.addEventListener('visibilitychange', update);
})();
