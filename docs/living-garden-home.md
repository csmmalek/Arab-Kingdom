# Living garden home scene

The supplied reference screenshots show a character traversing a layered environment while the navigation remains stationary. This change applies that principle to the existing garden identity without copying the underwater artwork or adding invented event timers.

Home-only ambient layers: two individually routed butterflies with wing motion, one blue bird crossing the castle sky, two gently swaying foreground plants and a faint river glint. All illustration is original SVG/CSS. The king also responds to touch or Enter/Space with a short greeting motion; it grants no reward. The shared garden background, controls, real counters and gameplay remain unchanged.

Cost/lifecycle: a fixed small set of DOM nodes and compositor transforms/opacity, no animation-frame JavaScript loop, video decoder, ambient polling or sound loop. Ambient animations pause when the document is hidden or a modal is open. Power mode and system reduced motion hide the ambient layer; reduced-animation mode removes moving creatures/glints; low quality omits the second butterfly. The visibility listener and observer are disconnected on scene removal. Navigation to gameplay or other tabs does not mount the ambient layer.

Browser validation covers visible RTL placement, actual transform progression, pointer pass-through, modal pause, reduced-motion/power preferences, keyboard greeting, repeated navigation cleanup, unchanged wallet, responsive Arabic/English home control bounds and sunny-theme tabs. Unit suite passes. No physical Redmi Note 8 Pro frame-time or battery measurements are claimed.
