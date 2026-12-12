import { useEffect, useRef, useState } from 'react';
import {
  bindIntroLoading,
  warmRemainingPhotos,
  type IntroPhotos,
  type IntroTimeline,
} from '../integrations/introLoading';
import '../styles/navigation-widgets.css';

export interface SiteIntroProps {
  images: readonly string[];
  preload?: IntroPhotos;
  onDone?: () => void;
}

// Native once storage also survives full reloads. This fallback covers denied storage in this SPA.
let introPresented = false;

interface ManagedIntroElement extends IntroTimeline {
  finish(silent: boolean): void;
}

function alreadySeen() {
  if (introPresented) return true;
  try {
    return window.sessionStorage.getItem('cr-intro-seen') !== null;
  } catch {
    return false;
  }
}

export function SiteIntro({ images, preload, onDone }: SiteIntroProps) {
  const mount = useRef<HTMLDivElement>(null);
  const content = useRef({ images, preload });
  const callback = useRef(onDone);
  const skipLoading = useRef<() => void>(() => {});
  const [status, setStatus] = useState<'loading' | 'playing' | 'revealed'>(() =>
    alreadySeen() ? 'revealed' : 'loading',
  );

  useEffect(() => {
    content.current = { images, preload };
    callback.current = onDone;
  }, [images, preload, onDone]);

  useEffect(() => {
    const container = mount.current;
    if (!container) return;
    let active = true;
    let node: ManagedIntroElement | null = null;
    let releaseLoading: (() => void) | undefined;
    let ended = false;
    let notified = false;
    const previousFocus = document.activeElement;
    const notify = () => {
      if (!active || notified) return;
      notified = true;
      setStatus('revealed');
      document.documentElement.classList.add('intro-revealed');
      callback.current?.();
      const target =
        document.querySelector<HTMLElement>('[data-intro-focus]') ??
        (previousFocus instanceof HTMLElement && previousFocus !== document.body
          ? previousFocus
          : null);
      // The parent's onDone may remove inert from the landing in its next React commit.
      if (target) {
        requestAnimationFrame(() => {
          if (target.isConnected && !target.closest('[inert]'))
            target.focus({ preventScroll: true });
        });
      }
    };
    const done = () => notify();
    const reveal = () => {
      if (!active) return;
      setStatus('revealed');
      if (content.current.preload) warmRemainingPhotos(content.current.preload.later);
    };
    skipLoading.current = notify;

    if (alreadySeen()) {
      notify();
      return () => {
        active = false;
      };
    }

    const timer = window.setTimeout(() => {
      if (active && !node) notify();
    }, 5000);

    void customElements
      .whenDefined('cr-intro')
      .then(() => {
        if (!active || notified || !container.isConnected) return;
        if (alreadySeen() || !content.current.images.length) {
          notify();
          return;
        }
        node = document.createElement('cr-intro') as ManagedIntroElement;
        node.setAttribute('once', '');
        node.setAttribute('no-fonts', '');
        node.setAttribute('tagline', 'Почувствуйте жизнь в чистом виде');
        node.setAttribute('logo', 'COSTA RICA');
        node.setAttribute('sub', 'PURA VIDA');
        node.images = [...content.current.images];
        const originalPlay = node.play.bind(node);
        const originalFinish = node.finish.bind(node);
        const originalSkip = node.skip.bind(node);
        node.play = () => {
          if (!active || !node?.isConnected || ended) return;
          const playing = originalPlay();
          if (content.current.preload && !releaseLoading) {
            releaseLoading = bindIntroLoading(node, content.current.preload);
          }
          return playing;
        };
        // Native finish may be scheduled after unmount; a later call must not unlock another dialog.
        node.finish = (silent) => {
          if (ended) return;
          ended = true;
          releaseLoading?.();
          originalFinish(silent);
        };
        node.skip = () => {
          if (ended || !node) return;
          releaseLoading?.();
          // Esc is available as soon as native connects, before its two-frame build starts.
          if (node.shadowRoot?.querySelector('.skip')) originalSkip();
          else node.finish(false);
        };
        node.addEventListener('introdone', done);
        node.addEventListener('introreveal', reveal);
        introPresented = true;
        container.append(node);
        window.clearTimeout(timer);
        if (!node.isConnected) notify();
        else setStatus('playing');
      })
      .catch(() => {
        if (!active) return;
        window.clearTimeout(timer);
        node?.finish(true);
        node?.remove();
        notify();
      });

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (!node) return;
      node.removeEventListener('introdone', done);
      node.removeEventListener('introreveal', reveal);
      if (!ended) {
        // A built intro can be skipped safely; this also stops its pending async sequence.
        if (node.shadowRoot?.querySelector('.skip')) node.skip();
        node.finish(true);
      }
      node.remove();
    };
  }, []);

  return (
    <div className="site-intro-mount" data-state={status} ref={mount}>
      {status === 'loading' && (
        <button className="intro-loading-skip" type="button" onClick={() => skipLoading.current()}>
          Пропустить
        </button>
      )}
    </div>
  );
}
