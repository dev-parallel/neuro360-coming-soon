/**
 * Neuro+ 360 — recruitment landing page interactions.
 *
 * Depends on GSAP + ScrollTrigger, loaded from the CDN before this file.
 * If they fail to load, or the visitor prefers reduced motion, the page
 * stays static and fully usable: content is never hidden by CSS, and the
 * accordions fall back to the native <details> toggle. (The .fade-up reveal
 * doesn't need GSAP; this file hides those elements only once it watches them.)
 */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  // Space kept between the grown circle and the mission statement, so the
  // text always sits on the light background rather than on the gradient.
  // Doubled on desktop, where the full-width circle is much larger.
  const desktop = window.matchMedia('(min-width: 1024px)');
  const missionGap = () => (desktop.matches ? 48 : 24);

  // Final circle width as a share of the viewport width. Wider than 1 so the
  // edges bleed off-screen. Narrow screens need more, since they are taller than wide.
  const circleBleed = () => (desktop.matches ? 1.2 : 2);

  /** Distance from the top of `ancestor` to the top of `el`, ignoring transforms. */
  function offsetWithin(el, ancestor) {
    let top = 0;
    for (let node = el; node && node !== ancestor; node = node.offsetParent) {
      top += node.offsetTop;
    }
    return top;
  }

  /* ---------- Hero stays under the Services card ---------- */

  function initHeroStack() {
    const hero = document.querySelector('[data-hero]');
    if (!hero) return;

    // styles.css sticks the hero by its bottom edge, which needs its height.
    const setHeight = () => hero.style.setProperty('--hero-h', `${hero.offsetHeight}px`);
    setHeight();
    if ('ResizeObserver' in window) {
      new ResizeObserver(setHeight).observe(hero);
    } else {
      window.addEventListener('resize', setHeight);
    }
    hero.classList.add('is-sticky');
  }

  /* ---------- Fade up on scroll: any element with class="fade-up" ---------- */

  // Runs without GSAP. styles.css only hides .is-waiting elements when motion is
  // allowed, so with reduced motion the class is added but nothing is hidden.
  function initFadeUp() {
    const items = document.querySelectorAll('.fade-up');
    if (!items.length || !('IntersectionObserver' in window)) return;

    // `observer` is declared below; reveal() only runs once it exists.
    const reveal = (el) => {
      el.classList.remove('is-waiting');
      observer.unobserve(el);
    };

    // Elements that come into view together start 0.1s apart, up to 0.5s.
    const revealAll = (elements) => elements.forEach((el, index) => {
      el.style.setProperty('--fade-up-stagger', `${Math.min(index * 0.1, 0.5)}s`);
      reveal(el);
    });

    // Reveal once the element's top is 10% of the screen above the bottom edge.
    const observer = new IntersectionObserver((entries) => {
      revealAll(entries
        .filter((entry) => entry.isIntersecting && entry.target.classList.contains('is-waiting'))
        .map((entry) => entry.target));
    }, { rootMargin: '0px 0px -10% 0px' });

    items.forEach((el) => {
      el.classList.add('is-waiting');
      observer.observe(el);
    });

    // Elements in the last strip of the page never get 10% up the screen, so
    // once the page is scrolled to the bottom, reveal whatever is on screen.
    // Also checked on load, in case the page is too short to scroll.
    const revealAtBottom = () => {
      const page = document.documentElement;
      if (window.scrollY + window.innerHeight < page.scrollHeight - 2) return;
      revealAll([...document.querySelectorAll('.fade-up.is-waiting')].filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.top < window.innerHeight && rect.bottom > 0;
      }));
    };
    window.addEventListener('scroll', revealAtBottom, { passive: true });
    window.addEventListener('load', revealAtBottom);

    // Keyboard focus reveals the element (and any hidden ancestor) right away,
    // so a focused link is never invisible.
    document.addEventListener('focusin', (event) => {
      let el = event.target.closest('.fade-up.is-waiting');
      while (el) {
        reveal(el);
        el = el.parentElement && el.parentElement.closest('.fade-up.is-waiting');
      }
    });
  }

  /* ---------- Hero circle: spin, grow past the viewport edges, parallax ---------- */

  function initHeroCircle() {
    const stack = document.querySelector('[data-hero-stack]');
    const hero = document.querySelector('[data-hero]');
    const circle = hero && hero.querySelector('[data-circle]');
    const img = circle && circle.querySelector('img');
    const mission = hero && hero.querySelector('[data-mission]');
    const toggle = hero && hero.querySelector('[data-motion-toggle]');
    if (!stack || !circle || !img || !mission) return undefined;

    const spin = gsap.to(img, { rotation: 360, duration: 30, ease: 'none', repeat: -1 });
    let userPaused = false;

    // Stop spinning while the hero is off screen.
    const onScreen = ScrollTrigger.create({
      trigger: stack,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => (self.isActive && !userPaused ? spin.play() : spin.pause()),
    });

    // Scale that makes the circle wider than the viewport (see circleBleed).
    const grownScale = () => (document.documentElement.clientWidth * circleBleed()) / circle.offsetWidth;

    // Parallax: the circle rises as it grows, so it finishes just above the
    // mission statement instead of covering it.
    const riseY = () => {
      const center = offsetWithin(circle, hero) + circle.offsetHeight / 2;
      const grownRadius = (circle.offsetHeight * grownScale()) / 2;
      return offsetWithin(mission, hero) - missionGap() - (center + grownRadius);
    };

    // Grow from the first scroll until the mission statement is in view
    // (the hero's bottom edge meets the bottom of the screen). The floor only
    // matters when the hero is about as short as the screen.
    const growEnd = () => Math.max(
      stack.offsetTop + hero.offsetHeight - window.innerHeight,
      window.innerHeight * 0.25
    );

    gsap.timeline({
      scrollTrigger: { start: 0, end: growEnd, scrub: 0.5, invalidateOnRefresh: true },
    }).to(circle, { scale: grownScale, y: riseY, ease: 'none' });

    // Pause control for the endless spin (WCAG 2.2.2).
    if (!toggle) return undefined;
    const icon = toggle.querySelector('[data-motion-icon]');
    const label = toggle.querySelector('[data-motion-label]');
    const render = () => {
      icon.className = userPaused ? 'ri-play-circle-line' : 'ri-pause-circle-line';
      label.textContent = userPaused ? 'Play background animation' : 'Pause background animation';
    };
    const onToggleClick = () => {
      userPaused = !userPaused;
      if (userPaused) {
        spin.pause();
      } else if (onScreen.isActive) {
        spin.play();
      }
      render();
    };

    toggle.addEventListener('click', onToggleClick);
    toggle.hidden = false;
    render();

    return () => {
      toggle.removeEventListener('click', onToggleClick);
      toggle.hidden = true;
    };
  }

  /* ---------- Hero intro: fade out once it reaches the top, back in on the way up ---------- */

  function initHeroIntroFade() {
    const intro = document.querySelector('[data-hero-intro]');
    if (!intro) return undefined;

    // Opacity only: the headline stays in the accessibility tree.
    const fade = gsap.to(intro, {
      opacity: 0,
      duration: 0.8,
      ease: 'sine.inOut',
      scrollTrigger: {
        trigger: intro,
        start: 'top top',
        toggleActions: 'play none none reverse',
      },
    });

    // Keyboard focus inside the faded block brings it back, so the focused
    // link is never invisible. It fades again once focus leaves, if still scrolled past.
    const onFocusIn = () => fade.reverse();
    const onFocusOut = (event) => {
      if (intro.contains(event.relatedTarget)) return;
      if (window.scrollY >= fade.scrollTrigger.start) fade.play();
    };
    intro.addEventListener('focusin', onFocusIn);
    intro.addEventListener('focusout', onFocusOut);

    return () => {
      intro.removeEventListener('focusin', onFocusIn);
      intro.removeEventListener('focusout', onFocusOut);
    };
  }

  /* ---------- Image dividers: fade up + parallax ---------- */

  function initDividers() {
    gsap.utils.toArray('[data-divider]').forEach((frame) => {
      const img = frame.querySelector('img');
      if (!img) return;

      // ±6% of an image box about twice the frame's height: roughly ±12% of the frame.
      gsap.fromTo(img, { yPercent: -6 }, {
        yPercent: 6,
        ease: 'none',
        scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true },
      });

      gsap.from(img, {
        opacity: 0,
        y: 80,
        duration: 1.2,
        ease: 'power3.out',
        scrollTrigger: { trigger: frame, start: 'top 85%', once: true },
      });
    });
  }

  /* ---------- Open roles: slide the native <details> open and closed ---------- */

  function initRoles() {
    document.querySelectorAll('[data-role]').forEach((role) => {
      const summary = role.querySelector('summary');
      const panel = role.querySelector('[data-role-panel]');
      const bg = role.querySelector('[data-role-bg]');
      if (!summary || !panel || !bg) return;

      let busy = false;

      const finish = () => {
        gsap.set(role, { clearProps: 'height' });
        busy = false;
        // The page height changed, so triggers further down need new positions.
        ScrollTrigger.refresh();
      };

      const open = () => {
        const from = role.offsetHeight;
        role.open = true;
        const to = role.offsetHeight;
        gsap.timeline({ onComplete: finish })
          .fromTo(role, { height: from }, { height: to, duration: 0.5, ease: 'power2.inOut' })
          .fromTo(bg, { opacity: 0 }, { opacity: 1, duration: 0.4, clearProps: 'opacity' }, 0)
          .fromTo(panel, { opacity: 0, y: -12 }, {
            opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', clearProps: 'opacity,transform',
          }, 0.1);
      };

      const close = () => {
        const from = role.offsetHeight;
        gsap.to([panel, bg], {
          opacity: 0,
          duration: 0.15,
          ease: 'power1.out',
          onComplete: () => {
            role.open = false;
            gsap.set([panel, bg], { clearProps: 'opacity' });
            const to = role.offsetHeight;
            gsap.fromTo(role, { height: from }, {
              height: to, duration: 0.45, ease: 'power2.inOut', onComplete: finish,
            });
          },
        });
      };

      summary.addEventListener('click', (event) => {
        // Without GSAP, or with reduced motion, keep the instant native toggle.
        if (!hasGsap || reduceMotion.matches) return;
        event.preventDefault();
        if (busy) return;
        busy = true;
        if (role.open) {
          close();
        } else {
          open();
        }
      });
    });
  }

  /* ---------- Smooth scrolling (Lenis), desktop only ---------- */

  // Slow, even curve for in-page links, in keeping with the calm gradient.
  const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

  function initSmoothScroll() {
    if (typeof window.Lenis === 'undefined') return undefined;

    const lenis = new window.Lenis({
      lerp: 0.07, // softer than the 0.1 default: a long, gentle glide
      wheelMultiplier: 0.9, // a little less distance per wheel step
      stopInertiaOnNavigate: true,
    });

    // GSAP's ticker drives Lenis, so ScrollTrigger reads the same scroll position.
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // In-page links glide to their target, update the URL and move focus there.
    // (Lenis's own `anchors` option doesn't move focus, which the skip link needs.)
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0
        || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest('a[href^="#"]');
      const id = link && link.getAttribute('href').slice(1);
      const target = id && document.getElementById(id);
      if (!target) return; // "#" placeholders keep their default behavior

      event.preventDefault();
      lenis.scrollTo(target, { duration: 1.6, easing: easeInOutSine });
      history.pushState(null, '', `#${id}`);
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    };
    document.addEventListener('click', onClick);

    return () => {
      document.removeEventListener('click', onClick);
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }

  /* ---------- Init ---------- */

  initHeroStack();
  initFadeUp();

  if (!hasGsap) return;

  gsap.registerPlugin(ScrollTrigger);
  initRoles();

  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const cleanupCircle = initHeroCircle();
    const cleanupIntro = initHeroIntroFade();
    initDividers();
    return () => {
      if (cleanupCircle) cleanupCircle();
      if (cleanupIntro) cleanupIntro();
    };
  });

  // Smooth wheel and trackpad scrolling only. Touch scrolling stays native.
  mm.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', initSmoothScroll);

  // Web fonts and Tailwind's runtime styles change the layout after this runs.
  window.addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
})();
