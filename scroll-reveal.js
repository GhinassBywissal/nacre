/**
 * Mount a reversible scroll-driven image sequence. Frames are numbered from 1.
 * The caller owns the markup, sticky layout, and any synchronized copy.
 */
export function mountScrollReveal({
  story,
  scene,
  poster,
  frameCount: lastFrame,
  frameUrl,
  beats = [[0, 1], [.8, lastFrame]],
  compactQuery = '(max-width: 700px)',
  onChange,
}) {
  const firstBeat = beats[0];
  const finalBeat = beats.at(-1);
  if (!Number.isInteger(lastFrame) || lastFrame < 2 ||
      firstBeat?.[0] !== 0 || firstBeat[1] !== 1 || finalBeat[1] !== lastFrame ||
      beats.some(([progress, frame], index) =>
        !Number.isFinite(progress) || progress < 0 || progress > 1 ||
        !Number.isInteger(frame) || frame < 1 || frame > lastFrame ||
        (index > 0 && (progress <= beats[index - 1][0] || frame < beats[index - 1][1])))) {
    throw new RangeError('Scroll beats must start at [0, 1] and advance to the final frame by progress 1.');
  }

  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia(compactQuery);
  const cache = new Map([[1, poster]]);
  const loading = new Map();
  const failed = new Set();
  let currentImage = poster;
  let displayed = 1;
  let target = 1;
  let direction = 1;
  let scheduled = 0;

  function frameAt(progress) {
    for (let index = 1; index < beats.length; index++) {
      const [end, last] = beats[index];
      if (progress <= end) {
        const [start, first] = beats[index - 1];
        return Math.round(first + (last - first) * (progress - start) / (end - start));
      }
    }
    return lastFrame;
  }

  function show(frame) {
    const image = cache.get(frame);
    if (!image || frame === displayed) return;
    cache.delete(frame);
    cache.set(frame, image);
    currentImage.replaceWith(image);
    currentImage = image;
    displayed = frame;
  }

  function load(frame) {
    const image = new Image();
    image.width = poster.getAttribute("width") || poster.naturalWidth;
    image.height = poster.getAttribute("height") || poster.naturalHeight;
    image.className = poster.className;
    image.alt = '';
    image.src = frameUrl(frame);
    loading.set(frame, image);
    image.decode().then(() => {
      if (!listeners.signal.aborted && !motion.matches) cache.set(frame, image);
    }).catch(() => {
      failed.add(frame);
    }).finally(() => {
      loading.delete(frame);
      schedule();
    });
  }

  function fillCache() {
    const radius = mobile.matches ? 7 : 11;
    const capacity = mobile.matches ? 18 : 28;
    for (const frame of cache.keys()) {
      if (cache.size <= capacity) break;
      if (frame !== 1 && frame !== displayed && frame !== target) cache.delete(frame);
    }

    const candidates = [target];
    for (let offset = 1; offset <= radius; offset++) {
      candidates.push(target + offset * direction, target - offset * direction);
    }
    for (const frame of candidates) {
      if (loading.size >= 4) break;
      if (frame < 1 || frame > lastFrame || cache.has(frame) || loading.has(frame) || failed.has(frame)) continue;
      load(frame);
    }
  }

  function update() {
    scheduled = 0;
    if (motion.matches) return;
    const bounds = story.getBoundingClientRect();
    const distance = bounds.height - scene.offsetHeight;
    if (distance <= 0) return;
    const progress = Math.min(1, Math.max(0, -bounds.top / distance));
    const next = frameAt(progress);
    if (next !== target) direction = Math.sign(next - target);
    target = next;

    show(target);
    onChange?.({ progress, target, displayed, complete: displayed === lastFrame });
    fillCache();
  }

  function schedule() {
    if (!scheduled && !motion.matches && !listeners.signal.aborted) scheduled = requestAnimationFrame(update);
  }

  function applyMotionPreference() {
    story.classList.toggle('is-animated', !motion.matches);
    if (motion.matches) {
      show(1);
      for (const frame of cache.keys()) {
        if (frame !== 1) cache.delete(frame);
      }
    }
    schedule();
  }

  applyMotionPreference();
  motion.addEventListener('change', applyMotionPreference, options);
  window.addEventListener('scroll', schedule, { ...options, passive: true });
  window.addEventListener('resize', schedule, options);

  return function unmount() {
    listeners.abort();
    cancelAnimationFrame(scheduled);
    show(1);
    cache.clear();
    loading.clear();
    story.classList.remove('is-animated');
  };
}
