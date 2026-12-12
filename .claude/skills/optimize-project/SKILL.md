---
name: optimize-project
description: Measure and improve performance and maintainability across Svelte, Vite, PixiJS and the Cloudflare Worker. Use when the app is slow, laggy, heavy to load, leaking memory, or when asked to optimize or clean up the project ("tối ưu", "lag", "giật", "load chậm", "dọn code"). For slow queries use optimize-sql.
---

# Project optimization

Measure before changing. An optimization without a before and after number is a guess.

## Workflow
1. Name the symptom: load time, frame rate, memory, request count, Worker CPU or code clutter.
2. Record a baseline (`vite build` sizes, browser profiler, Network tab, Worker logs).
3. Find the largest cost and fix that first.
4. Change one thing at a time and measure again.
5. Stop when the target is met.

## Where to look
**Load**
- Lazy-load admin and rarely used screens with dynamic `import()`.
- Check the bundle for large or duplicated dependencies.
- Pack small sprites into atlases; give hashed assets long cache headers.

**PixiJS rendering**
- Cull objects and chunks outside the camera.
- Share textures and atlases to keep batches intact.
- Do no allocation or full-level loops in the ticker.
- Destroy removed display objects and unload unused chunks. Never destroy shared textures.

**Svelte**
- Keep large level data out of deep reactivity.
- Throttle pointer, wheel and resize work to one update per frame.
- Remove listeners, timers and tickers on destroy.

**Network and Worker**
- Sync only changes after the last sequence ID.
- Back off or pause polling when the tab is hidden.
- Run independent awaits together with `Promise.all`.
- Cache public, rarely changing responses. Never cache per-user responses publicly.

**Cleanup**
- Search for all references before calling code or assets unused, including dynamic paths.
- Propose deletions and wait for approval.

## Rules
- Behavior, UI appearance, API contracts and game rules stay the same unless approved.
- No new dependency without stating its size and why existing code cannot do the job.

## Report
Baseline, change, new measurement, files changed, trade-offs, and what was not measured.
