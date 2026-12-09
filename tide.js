import { mountScrollReveal } from './scroll-reveal.js';

const story = document.querySelector('.story');
const scene = story.querySelector('.scene');
const photography = scene.querySelector('.photography');

const frameCount = 95;
const openingFade = [9, 17];
const mobileCrop = { startFrame: 55, start: 49, end: 34 };

mountScrollReveal({
  story,
  scene,
  poster: photography.querySelector('.frame'),
  frameCount,
  frameUrl: (frame) => 'frames/ezgif-frame-' + String(frame).padStart(3, '0') + '.jpg',
  // Shell lift, bottle reveal, waterline, and start of the final hold.
  beats: [[0, 1], [.065, 10], [.16, 21], [.32, 39], [.46, 50], [.81, frameCount]],
  compactQuery: '(max-width: 700px), (max-aspect-ratio: 6/5)',
  onChange({ progress, target, displayed, complete }) {
    const [fadeStart, fadeEnd] = openingFade;
    const opening = Math.min(1, Math.max(0, (fadeEnd - Math.max(target, displayed)) / (fadeEnd - fadeStart)));
    const drift = Math.max(0, displayed - mobileCrop.startFrame) / (frameCount - mobileCrop.startFrame);
    const crop = mobileCrop.start + (mobileCrop.end - mobileCrop.start) * drift;

    photography.style.setProperty('--crop', crop + '%');
    scene.style.setProperty('--opening', opening);
    scene.style.setProperty('--progress', progress);
    story.classList.toggle('is-revealed', complete);
  },
});
