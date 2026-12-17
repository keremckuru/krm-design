# Render View — final art direction criteria

The owner will select a direction after viewing real project renders. Exhibition, Atelier, and Object are comparison prototypes, not three permanent visitor modes. No final design is selected yet.

## Visual bar
- Premium contemporary fashion product presentation, not generic UI or dashboard. Strong artwork scale, precise typography, editorial spacing and an intentional hierarchy.
- Maintain the exact original front/back render and matching canvas; never recolor, distort, filter, crop or add simulated garment effects.
- Primary/secondary drive the composition and selected-state contrast. Optional tertiary/additional swatches are visible but display-only, with copyable HEX.
- A bespoke, low-profile front/back control with clear state and keyboard/touch access; keep previous decoded artwork visible until the selected replacement is ready. Use a subtle transition, no gratuitous motion, respect reduced motion.
- Responsive art direction, not just stacked desktop cards. Avoid cramped controls, heavy borders, excessive gradients, fake technical ornament and generic SaaS styling. Inspect light/dark and RTL locales.
- Test actual dark, light, monochrome and multicolour kits at 320–1920 px, including real iOS Safari when available. Confirm image requests are on-demand, memory budget and recovery unchanged.

The current lab uses synthetic placeholders and manually supplied renders. Owner review is required before TASK 019 implementation. Prototype code is isolated from the production route.

## Selected direction — Object / Exhibition
Owner delegated final selection. Implemented a single responsive product stage, understated editorial framing, integrated front/back segmented control, saved palette HEX swatches including extras, theme-aware primary/secondary colour fields and on-demand decoded artwork. No garment filters or cropping. Existing loader and media authorisation retained. Final visual review on real production renders and iOS Safari remains required; CI uses isolated fixtures.