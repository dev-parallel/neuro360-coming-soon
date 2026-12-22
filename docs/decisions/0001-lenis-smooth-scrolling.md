# 0001. Smooth scrolling with Lenis

> **Status:** Accepted · **Date:** 2026-12-22

## Context

The client asked for smooth scrolling that matches the calm, soft feel of the hero
gradient, and named Lenis. Requirements:

1. Smooth mouse-wheel and trackpad scrolling on desktop.
2. Keep native page scrolling. The hero uses `position: sticky` and the effects use
   GSAP ScrollTrigger, and both depend on it.
3. Respect reduced motion, keep keyboard scrolling working, and move focus correctly
   on in-page links (the skip link and the nav).
4. Small, loadable from a CDN like the rest of the stack, with a commercial-friendly license.
5. No change on touch devices: the mission hold was already unreliable there.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| No change / CSS `scroll-behavior: smooth` (in place already) | Native, no dependency | Only smooths anchor jumps, not wheel or trackpad scrolling. Fails requirement 1 |
| GSAP ScrollSmoother (free since GSAP 3.13) | Same vendor as GSAP, already loaded | Moves the page with transforms inside a wrapper, which breaks `position: sticky` (requirement 2) and needs the markup restructured |
| Lenis 1.3.32 | MIT, no dependencies, about 7 KB gzipped, uses native scrolling so sticky keeps working, documented ScrollTrigger integration, actively maintained (released 2026-12-18) | Another CDN request. Its built-in anchor option doesn't move focus, so we handle in-page links ourselves |

## Decision

Lenis 1.3.32 from jsDelivr, pinned. It is the only option that smooths wheel
scrolling while keeping native scrolling. The settings follow the gentle feel the
client asked for: `lerp: 0.07` (default 0.1) and `wheelMultiplier: 0.9`. In-page
links glide over 1.6s with an ease-in-out sine curve. Lenis runs only when
`(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)`
matches. GSAP's ticker drives it so ScrollTrigger reads the same scroll position.

## Consequences

- Two more CDN files (`lenis.min.js`, `lenis.css`). Upgrade by changing the version
  in `index.html`.
- `main.js` handles in-page link clicks while Lenis runs, so they glide, update the URL
  and move focus. Links that point to `#` keep their default behavior.
- `styles.css` uses `scroll-behavior: smooth` on touch devices only. On desktop it
  would fight Lenis, and it can't be removed at runtime: ScrollTrigger records it at
  startup and re-applies it inline after every refresh. If Lenis fails to load on
  desktop, in-page links jump instead of gliding.

## Exception to a standard

The `motion` skill treats scroll smoothing as scroll-jacking unless explicitly
approved. The client approved it on 2026-12-22. Compensating measures:

- Lenis is off for reduced motion and on touch devices.
- Keyboard scrolling stays native (`smoothKeyboard` off).
- In-page links still move focus to their target.
- If Lenis fails to load, scrolling is simply native.
