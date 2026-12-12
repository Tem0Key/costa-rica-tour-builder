import type { IntroElement } from './navigation-types';
import styles from '../styles/intro-loading.css?inline';

export interface IntroPhotos {
  initial: readonly string[];
  later: readonly string[];
}

export interface IntroTimeline extends IntroElement {
  reveal(duration: number): void;
}

// Use normal image requests with the same URLs as the widgets. The browser can
// share pending downloads and reuse its HTTP cache across sessions.
function preparePhoto(url: string, hero: boolean) {
  const image = new Image();
  if (hero) image.fetchPriority = 'high';
  if (typeof image.decode === 'function') {
    image.src = url;
    return image.decode();
  }
  return new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('Photo unavailable'));
    image.src = url;
  });
}

/** Attach after the supplied intro builds its logo, before it starts the strips. */
export function bindIntroLoading(node: IntroTimeline, photos: IntroPhotos) {
  const shadow = node.shadowRoot;
  const label = shadow?.querySelector('.logo i');
  if (!shadow || !label || !photos.initial.length) return;

  const style = document.createElement('style');
  style.textContent = styles;
  shadow.append(style);
  const counter = document.createElement('span');
  counter.className = 'intro-progress';
  counter.setAttribute('role', 'progressbar');
  counter.setAttribute('aria-label', 'Загрузка фотографий');
  label.append(counter);

  const reveal = node.reveal;
  let pendingDuration: number | undefined;
  let active = true;
  const decoded = new Set<string>();
  const frames = shadow.querySelectorAll<HTMLImageElement>('.strip .card img');
  let settled = 0;
  let timeout: number;
  const display = () => {
    const value = Math.floor((100 * decoded.size) / photos.initial.length);
    counter.textContent = value + '%';
    counter.setAttribute('aria-valuenow', String(value));
  };
  const release = () => {
    active = false;
    window.clearTimeout(timeout);
    node.reveal = reveal;
  };
  const resume = () => {
    if (!active) return;
    release();
    if (pendingDuration !== undefined && node.isConnected) node.reveal(pendingDuration);
  };
  const watchForStall = () => {
    window.clearTimeout(timeout);
    timeout = window.setTimeout(resume, 15000);
  };

  // Fast loads leave the original choreography alone. On slow connections
  // repeat the same strips until the photos are ready. Reduced motion has no strips.
  node.reveal = (duration) => {
    pendingDuration = duration;
    for (const strip of shadow.querySelectorAll('.strip')) {
      for (const animation of strip.getAnimations?.() ?? []) {
        animation.effect?.updateTiming({ iterations: Infinity });
      }
    }
  };
  display();
  watchForStall();
  function settle(url?: string) {
    if (!active) return;
    if (url) {
      decoded.add(url);
      // Reuse complete frames behind the strips while the next photos decode.
      // Both halves of the curtain must display the same frame at the seam.
      if (decoded.size <= 3)
        node.style.setProperty('--preview-' + decoded.size, 'url("' + url + '")');
      for (const image of frames) {
        if (image.getAttribute('src') === url) image.classList.add('ready');
      }
      display();
    }
    settled += 1;
    if (settled === photos.initial.length) resume();
    else watchForStall();
  }
  photos.initial.forEach((url, index) => {
    void preparePhoto(url, index === 0).then(
      () => settle(url),
      () => settle(),
    );
  });
  return release;
}

export function warmRemainingPhotos(urls: readonly string[]) {
  for (const url of urls) {
    const image = new Image();
    image.fetchPriority = 'low';
    image.src = url;
  }
}
