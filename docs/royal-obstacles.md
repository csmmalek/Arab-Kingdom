# User reference obstacle pack

Twenty standard obstacle families, 72 supplied picture states extracted as transparent 192px WebP sprites. Images are user-supplied references, not asserted to be official game documentation. Extraction script records crop coordinates and strips connected blue backgrounds and disconnected border/arrow artifacts. No generated replacement graphics or synthesized sound.

`js/core/royal-obstacles.js` defines the new family rules, material and introduction levels. Every reference picture is a visual state; the last is a terminal destruction effect, not another surviving HP state. The five-state vault has four surviving lock states and the burst. Color boxes accept adjacent golden-lion matches or any blast. Chains/bubbles require matching the enclosed piece or a blast. Other families accept adjacent matches and blasts, once per cascade wave. Materials select existing downloaded audio and themed fragments; stages use actual extracted art, not a tint substitute.

Ruleset 2 introduces new families at levels 3–172, mixes up to three types, caps heavy obstacles at three cells, and uses the existing move budgets. Version 1 generation and old replay fingerprints remain unchanged. New cloud rounds use `ak_begin_royal_round`; its immutable server snapshot authorizes ruleset 2, while previous clients/requests retain their saved version. The verifier rejects client-forged ruleset changes. Local checkpoints and replay playback select the saved ruleset.

Validation: all 500 new boards deterministic, non-overlapping, at least one possible move; all 20 families appear; each stage and one-hit-per-wave tested; color rules, version authorization, deterministic replays tested. Browser audit decodes all 72 states, renders beehives on an actual board and opens 20 progressive guide entries.

Scope: the special/boss text prompt (teleporting portals, mirror, lantern, owl, music box, cauldron, dragon and phoenix) and the separate rescue/coin-rush infographic are not implemented by this standard pack. Do not describe them as completed.
