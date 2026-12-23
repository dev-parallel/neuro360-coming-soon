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

  // How far the gradient visibly reaches: images/circle-gradient.webp is at least
  // 10% opaque out to 86% of its half-width, and transparent beyond.
  const circleVisibleRadius = 0.86;

  /** Distance from the top (or, with 'offsetLeft', the left) of `ancestor` to `el`, ignoring transforms. */
  function offsetWithin(el, ancestor, side = 'offsetTop') {
    let distance = 0;
    for (let node = el; node && node !== ancestor; node = node.offsetParent) {
      distance += node[side];
    }
    return distance;
  }

  /**
   * Boxes of the text lines, links and buttons inside `root`, in `ancestor`'s
   * layout coordinates. Each box is placed from its element's offset position,
   * so a translation still running (such as the intro's entrance) doesn't skew it.
   */
  function layoutBoxes(root, ancestor) {
    const boxes = [];
    const add = (rect, el) => {
      const first = el.getClientRects()[0];
      if (!first) return;
      const top = offsetWithin(el, ancestor) - first.top;
      const left = offsetWithin(el, ancestor, 'offsetLeft') - first.left;
      boxes.push({
        top: rect.top + top,
        bottom: rect.bottom + top,
        left: rect.left + left,
        right: rect.right + left,
      });
    };

    const range = document.createRange();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      range.selectNodeContents(node);
      Array.from(range.getClientRects()).forEach((rect) => add(rect, node.parentElement));
    }
    root.querySelectorAll('a, button').forEach((el) => add(el.getBoundingClientRect(), el));
    return boxes;
  }

  /* ---------- Hero stays under the Services card ---------- */

  function initHeroStack() {
    const hero = document.querySelector('[data-hero]');
    const mission = hero && hero.querySelector('[data-mission]');
    if (!hero || !mission) return;

    // styles.css sticks the hero with the mission statement centered on screen,
    // which needs the mission's position within the hero.
    const measure = () => {
      hero.style.setProperty('--mission-center', `${offsetWithin(mission, hero) + mission.offsetHeight / 2}px`);
    };
    measure();
    if ('ResizeObserver' in window) {
      // The hero's children, not the hero: its min-height follows from this value.
      const observer = new ResizeObserver(measure);
      Array.from(hero.children).forEach((child) => observer.observe(child));
    } else {
      window.addEventListener('resize', measure);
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
    const revealAll = (elements) =>
      elements.forEach((el, index) => {
        el.style.setProperty('--fade-up-stagger', `${Math.min(index * 0.1, 0.5)}s`);
        reveal(el);
      });

    // Reveal once the element's top is 10% of the screen above the bottom edge.
    const observer = new IntersectionObserver(
      (entries) => {
        revealAll(entries.filter((entry) => entry.isIntersecting && entry.target.classList.contains('is-waiting')).map((entry) => entry.target));
      },
      { rootMargin: '0px 0px -10% 0px' },
    );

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
      revealAll(
        [...document.querySelectorAll('.fade-up.is-waiting')].filter((el) => {
          const rect = el.getBoundingClientRect();
          return rect.top < window.innerHeight && rect.bottom > 0;
        }),
      );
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

  /* ---------- Hero circle: spin, grow past the viewport edges, parallax; intro fades ahead of it ---------- */

  function initHeroCircle() {
    const stack = document.querySelector('[data-hero-stack]');
    const hero = document.querySelector('[data-hero]');
    const circle = hero && hero.querySelector('[data-circle]');
    const img = circle && circle.querySelector('img');
    const mission = hero && hero.querySelector('[data-mission]');
    const intro = hero && hero.querySelector('[data-hero-intro]');
    const toggle = hero && hero.querySelector('[data-motion-toggle]');
    if (!stack || !circle || !img || !mission) return undefined;

    const spin = gsap.to(img, { rotation: 360, duration: 90, ease: 'none', repeat: -1 });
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

    // Parallax: the circle rises as it grows, so it finishes above the mission
    // statement instead of covering it.
    // Once the hero stops, the mission statement is centered on screen (styles.css)
    // and the circle's bottom edge sits a third of the way down: circle on the top
    // third, mission on the lower two. Where the mission is too tall for that
    // (small phones), the circle stops missionGap() above it instead.
    const riseY = () => {
      const center = offsetWithin(circle, hero) + circle.offsetHeight / 2;
      const grownRadius = (circle.offsetHeight * grownScale()) / 2;
      const missionTop = offsetWithin(mission, hero);
      const missionCenter = missionTop + mission.offsetHeight / 2;
      const bottom = Math.min(missionCenter - window.innerHeight / 6, missionTop - missionGap());
      return bottom - (center + grownRadius);
    };

    // Grow from the first scroll until the hero stops, with the mission statement
    // in the middle of the screen. The floor only matters when the mission is
    // already near the middle at the top of the page.
    const growEnd = () => Math.max(
      stack.offsetTop + offsetWithin(mission, hero) + mission.offsetHeight / 2 - window.innerHeight / 2,
      window.innerHeight * 0.25
    );

    // Timeline progress (0–1) at which the circle's visible edge first touches the
    // intro's text. Replays the growth below (linear scale and rise) in 200 steps;
    // the circle scales about its own center.
    const circleReachesIntro = () => {
      const boxes = layoutBoxes(intro, hero);
      const scale = grownScale();
      const rise = riseY();
      const w = circle.offsetWidth;
      const h = circle.offsetHeight;
      const centerX = offsetWithin(circle, hero, 'offsetLeft') + w / 2;
      const centerY = offsetWithin(circle, hero) + h / 2;
      // The image (and so the gradient) is centered slightly off the circle's box.
      const imgDx = img.offsetLeft + img.offsetWidth / 2 - w / 2;
      const imgDy = img.offsetTop + img.offsetHeight / 2 - h / 2;
      const radius = (circleVisibleRadius * img.offsetWidth) / 2;

      for (let step = 0; step <= 200; step += 1) {
        const progress = step / 200;
        const s = 1 + (scale - 1) * progress;
        const x = centerX + imgDx * s;
        const y = centerY + rise * progress + imgDy * s;
        const touches = boxes.some((box) => Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom)) <= radius * s);
        // The last step before the touch, so the result is never late.
        if (touches) return Math.max(0, (step - 1) / 200);
      }
      return 1;
    };

    // The intro text fades out from the first scroll and is fully gone by the
    // time the circle reaches it, so no text sits on the gradient; scrolling back
    // up brings it back. The growth timeline sets the opacity itself, so text and
    // circle follow the same smoothed progress at any scroll speed (two separate
    // scrubs drift apart on a fast scroll). The 12px floor avoids a zero-length
    // fade where the faint edge already touches the text at rest.
    // (Keyboard focus overrides the fade: see styles.css.)
    let introGoneAt = 1;
    const fadeIntro = (progress) => {
      if (intro) intro.style.opacity = String(Math.max(0, 1 - progress / introGoneAt));
    };
    // Measured again on every refresh (resize, fonts, accordions), then re-applied.
    const measureIntro = (trigger) => {
      if (!intro) return;
      introGoneAt = Math.max(circleReachesIntro(), 12 / growEnd());
      if (trigger && trigger.animation) fadeIntro(trigger.animation.progress());
    };
    measureIntro();

    gsap
      .timeline({
        scrollTrigger: {
          start: 0,
          end: growEnd,
          scrub: 0.5,
          invalidateOnRefresh: true,
          onRefresh: measureIntro,
        },
        onUpdate() {
          fadeIntro(this.progress());
        },
      })
      .to(circle, { scale: grownScale, y: riseY, ease: 'none' });
    const restoreIntro = () => intro && intro.style.removeProperty('opacity');

    // Pause control for the endless spin (WCAG 2.2.2).
    if (!toggle) return restoreIntro;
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
      restoreIntro();
    };
  }

  /* ---------- Image dividers: fade up + parallax ---------- */

  function initDividers() {
    gsap.utils.toArray('[data-divider]').forEach((frame) => {
      const img = frame.querySelector('img');
      if (!img) return;

      // ±6% of an image box about twice the frame's height: roughly ±12% of the frame.
      gsap.fromTo(
        img,
        { yPercent: -6 },
        {
          yPercent: 6,
          ease: 'none',
          scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true },
        },
      );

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
        gsap.timeline({ onComplete: finish }).fromTo(role, { height: from }, { height: to, duration: 0.5, ease: 'power2.inOut' }).fromTo(bg, { opacity: 0 }, { opacity: 1, duration: 0.4, clearProps: 'opacity' }, 0).fromTo(
          panel,
          { opacity: 0, y: -12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.4,
            ease: 'power2.out',
            clearProps: 'opacity,transform',
          },
          0.1,
        );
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
            gsap.fromTo(
              role,
              { height: from },
              {
                height: to,
                duration: 0.45,
                ease: 'power2.inOut',
                onComplete: finish,
              },
            );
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
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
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
    initDividers();
    return cleanupCircle;
  });

  // Smooth wheel and trackpad scrolling only. Touch scrolling stays native.
  mm.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', initSmoothScroll);

  // Web fonts and Tailwind's runtime styles change the layout after this runs.
  window.addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
})();
