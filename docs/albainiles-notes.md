# Albaiñiles notes

Findings from this project that might be worth promoting. The user decides.

## 2026-12-22: Figma → static landing page build

1. **Converting Figma's cap-height text positions to CSS**. Proposed level: Albaiñiles (`frontend-components`).
   Figma exports with `text-box-trim: cap`, so `top` is the cap top, not the line-box top.
   CSS line-box top = Figma top − (L/2 − F·(ascent − descent)/2 − F·(ascent − capHeight))
   = Figma top − (L/2 − 0.330·F) for Gotham (ascent 1.071, descent 0.331, cap 0.700,
   measured in Chrome with `canvas.measureText`). With this, the build landed within 2px
   of the design. Evidence: `src/css/styles.css` header comment; section offsets in `index.html`.

2. **Figma MCP SVG exports of nested nodes include a gray canvas rect and the frame's
   white page rect.** Proposed level: Albaiñiles (`frontend-components`). Strip both
   `<rect>`s before using the file. Evidence: `images/logo.svg`, `images/logo-mark-white.svg`.

3. **`aspect-ratio` + `min-height` widens the box instead of cropping it.** The minimum
   height carries through the ratio into a minimum width, and that causes horizontal scroll
   on mobile. Use a fixed height below a breakpoint and the ratio above it. Proposed level:
   Albaiñiles (`frontend-components`). Evidence: the `.divider` comment in `src/css/styles.css`.

4. **Tailwind CDN: a `relative`/`absolute` utility overrides a component's
   `position: sticky`,** because utilities sit in a later layer. Keep the position of
   stateful components in the component CSS. Proposed level: Albaiñiles (`motion`, sticky
   patterns). Evidence: the `.hero` rule in `src/css/styles.css`.

5. **Check the Adobe Fonts kit against the weights the design uses.** This kit has Gotham
   400/500/700 only; the design uses Gotham Black (900), which falls back to 700. Proposed
   level: Albaiñiles (`frontend-components` source audit).

6. **Scroll reveals with an IntersectionObserver `rootMargin` that shrinks the bottom
   (for example `-10%`) never fire for elements in the last strip of the page,** and the
   reveal offset (`translate`) can push them past the document end. Add a page-bottom
   check: once scrolled to the bottom, reveal whatever is on screen. A `threshold` near 1
   is not a reliable fallback (an element 0.3px off screen stays at ratio 0.98). Proposed
   level: Albaiñiles (`motion`, reveal pattern). Evidence: `initFadeUp` in `src/js/main.js`.

7. **Tailwind `delay-*` on an element whose styles change between media (screen → print)
   starts a 0s-duration transition with that delay,** holding the old value (for example
   `opacity: 0`) for the delay. Reveal utilities should switch transitions off in print.
   Proposed level: Albaiñiles (`motion`). Evidence: the `@media print` rule after
   `.fade-up` in `src/css/styles.css`.

8. **Two GSAP ScrollTriggers with the same `scrub` smoothing don't stay in step.** Each
   one eases its own progress toward its target, so on a fast scroll a short one jumps
   to its end while a long one is still part-way. In this case the text fade (37px of
   scroll) lagged the circle (747px) and stayed up to 38% visible over the gradient. To
   lock two scroll effects together, drive both from one timeline (here the circle
   timeline's `onUpdate` sets the text opacity). Proposed level: Albaiñiles (`motion`,
   GSAP reference). Evidence: `initHeroCircle` in `src/js/main.js`.
