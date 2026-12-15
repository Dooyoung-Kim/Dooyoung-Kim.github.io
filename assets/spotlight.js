(() => {
  const figure = document.querySelector('.spotlight');
  const art = figure.querySelector('.spotlight-art');
  const image = art.querySelector('img');
  const caption = figure.querySelector('figcaption a');
  const [toggle, previous, next] = figure.querySelectorAll('button');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const slides = [
    ['XRMemory', 'xrmemory', 'xrmemory', image.src, image.alt],
    ['XR Telepresence', 'xr-telepresence', 'rover', 'images/transpace-rover-views.jpg', 'Two headset wearers and their avatars assemble a Mars rover in TranSpace'],
    ['Assembly Playback', 'learning', 'assembly', 'images/assembly-playback.jpg', 'A recorded hand demonstrates drone assembly in mixed reality']
  ];
  let current = 0;
  let running = !motion.matches && !navigator.connection?.saveData;
  let visible = false;
  const videos = slides.map(([, , file, poster]) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'none';
    video.poster = poster;
    video.src = 'lab/media/' + file + '-home.mp4';
    video.setAttribute('aria-hidden', 'true');
    video.addEventListener('ended', () => {
      if (running && video === videos[current]) show(1);
    });
    art.append(video);
    return video;
  });

  function sync() {
    const active = videos[current];
    toggle.classList.toggle('is-paused', !running);
    toggle.setAttribute('aria-label', running ? 'Pause slideshow' : 'Play slideshow');
    caption.setAttribute('aria-live', running ? 'off' : 'polite');
    if (!running || !visible || document.hidden) {
      active.pause();
      return;
    }
    active.play().catch(error => {
      if (error.name === 'AbortError' || active !== videos[current]) return;
      running = false;
      sync();
    });
  }

  function show(step) {
    const last = videos[current];
    last.pause();
    current = (current + step + slides.length) % slides.length;
    const [title, id, , , alt] = slides[current];
    const active = videos[current];
    videos.forEach(video => {
      video.classList.toggle('previous', video === last);
      video.classList.toggle('current', video === active);
    });
    if (active.currentTime) active.currentTime = 0;
    image.alt = alt;
    art.href = caption.href = 'lab/research.html#' + id;
    caption.querySelector('span').textContent = String(current + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
    caption.lastChild.textContent = ' ' + title;
    sync();
  }

  videos[0].className = 'current';
  toggle.parentElement.hidden = false;
  toggle.onclick = () => { running = !running; sync(); };
  previous.onclick = () => show(-1);
  next.onclick = () => show(1);
  motion.addEventListener('change', () => { running = !motion.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .25;
    sync();
  }, { threshold: .25 }).observe(art);
  sync();
})();
