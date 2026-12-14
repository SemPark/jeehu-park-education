const menu = document.querySelector('.menu');
const links = document.querySelector('.nav');
const narrow = matchMedia('(max-width: 760px)');

function toggleMenu(open) {
  menu.hidden = !narrow.matches;
  menu.setAttribute('aria-expanded', String(open));
  links.hidden = narrow.matches && !open;
}
toggleMenu(false);
narrow.addEventListener('change', () => toggleMenu(false));
menu.addEventListener('click', () => toggleMenu(links.hidden));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden && !links.hidden) {
    toggleMenu(false);
    menu.focus();
  }
});
document.addEventListener('click', event => {
  if (event.target !== menu) toggleMenu(false);
});
window.addEventListener('pageshow', () => toggleMenu(false));

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero');
const heroStage = hero?.querySelector('.hero-stage');

function setupFilm() {
  const scenes = [...hero.querySelectorAll('.scene')];
  const sceneButtons = [...hero.querySelectorAll('.timeline button')];
  const toggle = hero.querySelector('.play');
  const durations = [7500, 4400, 3750, 5900, 5000];
  let current = 0, elapsed = 0, previous = 0, stalled = 0, frame;
  const fadeDuration = 960;
  let fadeElapsed = fadeDuration;
  let outgoingScene;
  let playing = !reduced.matches, onScreen = true;
  const running = () => playing && onScreen && !document.hidden;
  function paint() {
    const scene = scenes[current];
    const fraction = Math.min(1, elapsed / durations[current]);
    sceneButtons[current].style.setProperty('--played', playing ? Math.max(.1, fraction) : 1);
    if (reduced.matches) {
      scene.style.removeProperty('--scene-opacity');
      outgoingScene?.classList.remove('leaving');
      outgoingScene = undefined;
      return;
    }
    if (outgoingScene) {
      const fade = Math.min(1, fadeElapsed / fadeDuration);
      scene.style.setProperty('--scene-opacity', 1 - (1 - fade) ** 2);
      if (fade === 1) {
        outgoingScene.classList.remove('leaving');
        outgoingScene = undefined;
      }
    }
    const distance = .1 * (1 - fraction) ** 2;
    scene.style.scale = 1 + distance;
  }
  function tick(now) {
    if (!running()) return;
    const delta = Math.min(100, now - (previous || now));
    fadeElapsed = Math.min(fadeDuration, fadeElapsed + delta);
    const scene = scenes[current];
    if (scene.tagName === 'VIDEO' && stalled < 4500) {
      const mediaTime = scene.currentTime * 1000;
      stalled = mediaTime > elapsed ? 0 : stalled + delta;
      elapsed = scene.ended ? durations[current] : mediaTime;
    } else {
      // A blocked video still has a poster and a working next scene.
      elapsed += delta;
    }
    previous = now;
    if (elapsed >= durations[current]) return select((current + 1) % scenes.length);
    paint();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = 0;
    const scene = scenes[current];
    if (scene.tagName === 'VIDEO') {
      if (running()) scene.play().catch(() => {});
      else scene.pause();
    }
    toggle.classList.toggle('paused', !playing);
    toggle.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
    paint();
    if (running()) frame = requestAnimationFrame(tick);
  }
  function select(i) {
    const outgoing = scenes[current];
    outgoingScene?.classList.remove('leaving');
    outgoingScene = undefined;
    outgoing.pause?.();
    if (i !== current) {
      if (!reduced.matches && running()) {
        outgoing.classList.add('leaving');
        outgoingScene = outgoing;
        fadeElapsed = 0;
      }
      outgoing.classList.remove('active');
    }
    sceneButtons[current].setAttribute('aria-pressed', 'false');
    current = i;
    elapsed = stalled = 0;
    const next = scenes[i];
    next.style.removeProperty('--scene-opacity');
    if (next.tagName === 'VIDEO') {
      next.preload = 'auto';
      next.currentTime = 0;
    }
    next.classList.add('active');
    sceneButtons[current].setAttribute('aria-pressed', 'true');
    sync();
  }
  hero.querySelector('.player').hidden = false;
  sceneButtons.forEach((button, i) => button.addEventListener('click', () => {
    if (current !== i) select(i);
  }));
  toggle.addEventListener('click', () => { playing = !playing; sync(); });
  reduced.addEventListener('change', () => {
    playing = !reduced.matches;
    scenes.forEach(s => s.style.scale = '');
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); }).observe(hero);
  sync();
}

if (hero) {
  hero.classList.add('has-scroll-shrink');
  setupFilm();
}

function isBelowViewport(entry) {
  return !entry.isIntersecting &&
    entry.boundingClientRect.top >= (entry.rootBounds?.bottom ?? innerHeight) &&
    !entry.target.matches(':focus-within');
}

const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) entry.target.classList.add('visible');
    else if (isBelowViewport(entry)) entry.target.classList.remove('visible', 'show-immediately');
  }
}, {rootMargin:'0px 0px -4% 0px'});
document.querySelectorAll('.activity-grid li, .album, .highlight-lead img, .story-section').forEach((item,i) => {
  item.classList.add('reveal');
  item.style.transitionDelay = Math.min(i % 4, 2) * 70 + 'ms';
  observer.observe(item);
});
const entrances = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const element = entry.target;
    if (entry.intersectionRatio >= .23 && element.classList.contains('awaiting-entrance')) {
      element.classList.add('play-entrance');
      element.classList.remove('awaiting-entrance');
    } else if (isBelowViewport(entry)) {
      element.classList.remove('play-entrance');
      element.classList.add('awaiting-entrance');
    }
  }
}, { threshold: .23 });
document.querySelectorAll('.life-picture, .life-fact, .profile-photo').forEach(element => {
  element.classList.add('awaiting-entrance');
  entrances.observe(element);
});

if (hero) {
  const textEntrance = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const element = entry.target;
      if (entry.isIntersecting && element.classList.contains('text-awaiting')) {
        element.classList.add('text-entered');
        element.classList.remove('text-awaiting');
      } else if (isBelowViewport(entry)) {
        element.classList.remove('text-entered');
        element.classList.add('text-awaiting');
      }
    }
  }, {rootMargin: '0px 0px -7% 0px'});

  const selectors = [
    '.profile-copy > h2, .profile-copy > p',
    '.life-stories > h2, .life-copy > h3, .life-copy > p',
    '.activity-panel h2, .activity-grid h3, .activity-grid p',
    '.about h2, .about p',
    '.highlights h2, .highlights h3, .highlights p',
  ];
  document.querySelectorAll(selectors.join(',')).forEach(element => {
    element.classList.add('text-awaiting');
    textEntrance.observe(element);
  });

  document.querySelector('main').addEventListener('focusin', event => {
    const group = event.target.closest('.activity-grid li, .highlights a') || event.target;
    for (const panel of group.querySelectorAll('.reveal')) {
      panel.classList.add('visible', 'show-immediately');
    }
    if (group.classList.contains('reveal')) {
      group.classList.add('visible', 'show-immediately');
    }
    for (const text of [group, ...group.querySelectorAll('.text-awaiting, .text-entered')]) {
      text.classList.remove('text-awaiting', 'text-entered');
    }
  });
}

const topBar = document.querySelector('.top');
let pending = false;
function progress() {
  pending = false;
  if (hero) {
    const bounds = hero.getBoundingClientRect();
    const travel = hero.offsetHeight - heroStage.offsetHeight;
    if (travel > 0 && !reduced.matches) {
      const step = Math.min(1, Math.max(0, -bounds.top / travel));
      const eased = step * step * (3 - 2 * step);
      hero.style.setProperty('--hero-shrink', eased.toFixed(4));
    }
    topBar.classList.toggle('over-hero', bounds.bottom > topBar.clientHeight);
  } else {
    document.body.style.setProperty('--read', scrollY / Math.max(1,document.documentElement.scrollHeight-innerHeight));
  }
}
function scheduleProgress() {
  if (!pending) requestAnimationFrame(progress);
  pending = true;
}
window.addEventListener('scroll', scheduleProgress, {passive:true});
window.addEventListener('resize', scheduleProgress);
reduced.addEventListener('change', progress);
progress();

const album = document.querySelector('.album');
if (album) {
  const next = album.querySelector('.album-next');
  next.hidden = false;
  next.addEventListener('click', () => {
    const [first, second, front] = album.querySelectorAll('img');
    album.insertBefore(front, first);
    album.querySelector('.caption').textContent = second.alt;
    if (!reduced.matches) {
      second.animate([
        {transform:'translateX(13%) rotate(12deg)'},
        {transform:'translate(9%, -9%) rotate(4deg)', offset:.45},
        {transform:'rotate(-2deg)'}
      ],{duration:500,easing:'cubic-bezier(.2,.7,.2,1)'});
    }
  });
}
