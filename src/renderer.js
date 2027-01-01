import { getAppReaction } from './app-context.js';

const spider = document.querySelector('#spider');
const stage = document.querySelector('#pet-stage');
const speech = document.querySelector('#speech');
const message = document.querySelector('#message');
const appLabel = document.querySelector('#app-label');
const usageLabel = document.querySelector('#usage-label');
const settings = document.querySelector('#settings');
const browserLimit = document.querySelector('#browser-limit');
const codeLimit = document.querySelector('#code-limit');
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const defaults = { browser: 60 * 60, code: 45 * 60 };
let limits = { ...defaults };
let snapshot = { activeApp: null, secondsByApp: {}, detectionAvailable: true };
let position = { x: 26, y: 18 };
let side = 0;
let lastFrame = 0;
let messageTimer;
let showSettings = false;
let traveling = true;
let pointerPosition = null;

function loadLimits() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem('spider-limits') ?? 'null');
  } catch (error) {
    console.warn('Could not load spider settings:', error);
    return;
  }
  if (!saved || typeof saved !== 'object') return;
  for (const key of ['browser', 'code']) {
    const minutes = Number(saved[key]);
    if (Number.isFinite(minutes) && minutes >= 15 && minutes <= 180 && minutes % 15 === 0) {
      limits[key] = minutes * 60;
      const input = document.querySelector(`#${key}-limit`);
      input.value = String(minutes);
      document.querySelector(`#${key}-value`).value = `${minutes} min`;
    }
  }
}

const idleMessages = [
  "Hi, I'm Midge. I live on the edge.",
  "A little stretch? I have eight legs.",
  "I'll just hang out here. Literally.",
  "It's nice to have a screen to myself."
];

function showContext() {
  const active = snapshot.activeApp;
  const reaction = getAppReaction(active, snapshot.secondsByApp, limits);
  const dot = speech.querySelector('.live-dot');
  dot.classList.toggle('live-dot--browser', active?.group === 'browser');
  dot.classList.toggle('live-dot--code', active?.group === 'code');

  if (reaction) {
    appLabel.textContent = reaction.appLabel;
    message.textContent = reaction.message;
    usageLabel.textContent = reaction.usageLabel;
  } else {
    appLabel.textContent = 'JUST HANGING OUT';
    message.textContent = idleMessages[Math.floor(Date.now() / 12000) % idleMessages.length];
    usageLabel.textContent = 'Watching over your desktop';
  }
  document.querySelector('#detection-hint').hidden = snapshot.detectionAvailable;
}

function setInteractive(isInteractive) {
  window.spider.setInteractive(isInteractive);
}

function updateInteractiveRegion(event) {
  if (event) pointerPosition = { x: event.clientX, y: event.clientY };
  const target = pointerPosition
    ? document.elementFromPoint(pointerPosition.x, pointerPosition.y)
    : null;
  setInteractive(Boolean(target?.closest('button, input, .speech, .settings')));
}

function placePet() {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const inset = 20;
  const corners = [
    { x: inset, y: inset },
    { x: width - inset - 76, y: inset },
    { x: width - inset - 76, y: height - inset - 76 },
    { x: inset, y: height - inset - 76 }
  ];
  const start = corners[side];
  const end = corners[(side + 1) % corners.length];
  spider.style.left = `${position.x}px`;
  spider.style.top = `${position.y}px`;
  spider.style.transform = `scaleX(${end.x < start.x ? -1 : 1}) rotate(${side === 1 ? 90 : side === 2 ? 180 : side === 3 ? 270 : 0}deg)`;

  const speechRight = position.x > width / 2;
  speech.style.left = speechRight ? 'auto' : '72px';
  speech.style.right = speechRight ? '72px' : 'auto';
  const speechBelow = position.y < height / 2;
  speech.style.top = speechBelow ? '80px' : 'auto';
  speech.style.bottom = speechBelow ? 'auto' : '62px';
  speech.style.transform = speechRight ? 'translateX(0)' : 'translateX(0)';
}

function walk(timestamp) {
  if (!lastFrame) lastFrame = timestamp;
  const elapsed = Math.min((timestamp - lastFrame) / 1000, 0.05);
  lastFrame = timestamp;
  if (traveling && !prefersReducedMotion.matches) {
    const corners = [
      { x: 20, y: 20 },
      { x: stage.clientWidth - 96, y: 20 },
      { x: stage.clientWidth - 96, y: stage.clientHeight - 96 },
      { x: 20, y: stage.clientHeight - 96 }
    ];
    const target = corners[(side + 1) % corners.length];
    const dx = target.x - position.x;
    const dy = target.y - position.y;
    const distance = Math.hypot(dx, dy);
    const step = 38 * elapsed;
    if (distance <= step) {
      position = { ...target };
      side = (side + 1) % corners.length;
    } else {
      position.x += (dx / distance) * step;
      position.y += (dy / distance) * step;
    }
    placePet();
  }
  requestAnimationFrame(walk);
}

function onUsage(nextSnapshot) {
  snapshot = nextSnapshot;
  showContext();
}

document.querySelector('#settings-toggle').addEventListener('click', () => {
  showSettings = !showSettings;
  settings.hidden = !showSettings;
  setInteractive(showSettings);
});
document.querySelector('#settings-close').addEventListener('click', () => {
  showSettings = false;
  settings.hidden = true;
  setInteractive(false);
});
document.querySelector('#hide-spider').addEventListener('click', () => window.spider.toggleVisibility());
spider.addEventListener('click', () => {
  traveling = !traveling;
  message.textContent = traveling ? 'Catch me on the next lap!' : 'Taking five. Tap me when you want a walk.';
});

for (const [input, output, key] of [
  [browserLimit, document.querySelector('#browser-value'), 'browser'],
  [codeLimit, document.querySelector('#code-value'), 'code']
]) {
  input.addEventListener('input', () => {
    limits[key] = Number(input.value) * 60;
    output.value = `${input.value} min`;
    localStorage.setItem('spider-limits', JSON.stringify({
      browser: Number(browserLimit.value),
      code: Number(codeLimit.value)
    }));
    showContext();
  });
}

window.addEventListener('pointermove', updateInteractiveRegion);
window.addEventListener('pointerleave', () => setInteractive(false));
window.addEventListener('resize', placePet);
loadLimits();
window.spider.onUsage(onUsage);

window.spider.getUsage().then(onUsage).catch((error) => {
  console.error('Could not load spider usage:', error);
});

showContext();
placePet();
requestAnimationFrame(walk);
messageTimer = setInterval(showContext, 10000);
window.addEventListener('unload', () => clearInterval(messageTimer), { once: true });
