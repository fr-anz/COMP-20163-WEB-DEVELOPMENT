---
name: review-screen
description: Review a changed Habi screen in a real browser against the Figma v3 design and the judgment calls in docs/DSD.md.
---

# Habi screen review

Automated checks (`php artisan test`, `npx tsc --noEmit`, `npm run build`) do not show how a screen
looks. After a visual change:

1. Run the app (README "Local setup") and open each changed screen at 1440, 768 and 390 px.
2. Compare it with its Figma v3 frame (or, for staff screens, the published Habi UI). Report
   differences by screen and width: expected, actual, smallest fix. Never claim a pixel match you
   did not compare.
3. Exercise the real states: empty, error, loading, low stock, sold out, long Filipino strings
   (switch to FIL), keyboard-only, reduced motion.
4. Check the [DSD judgment calls](../../../docs/DSD.md#judgment-calls-not-checkable-by-code): copy,
   icon + text status, reuse of existing components, motion, contrast, no horizontal scroll at 360 px.
5. State what you did not check (real phone, screen reader, Lighthouse).
