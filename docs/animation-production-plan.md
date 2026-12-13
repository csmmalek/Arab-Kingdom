# 2D animation production contract

## Scope and fixed art direction
Use the shipped layered 2D game, not a replacement Three.js/3D lobby. Lock each asset's existing facing direction, scale, palette and silhouette. Transparent RGBA, sRGB, no text, watermark or scenery. Never regenerate ordinary pieces or profile frames: ordinary pieces retain downloaded artwork; requested profile frames require actual downloaded animated GIFs with verified reuse rights. Do not call CSS pulsing an animated GIF.

## First implementation target: card pack reveal
This is a specification, not a shipped pack economy or video.

- Coordinate space: 512 × 512 logical pixels; bottom-center anchor (256, 448); centered front-facing existing pack art. Maximum excursion 24 px, no shifting viewport layout.
- Layers: rear light, pack back, card stack, detachable seal, pack front/flap, foreground glints. Each layer shares the same canvas and anchor; do not independently crop or auto-fit frames.
- 0–120 ms / anticipation: scale 1→0.96, translateY 0→6; ease cubic-bezier(0.4,0,1,1).
- 120–320 ms / break: seal separates 0→18 px upward; flap rotates 0→−32° about top-center; ease cubic-bezier(0.22,1,0.36,1). One opening sound and particle trigger at 240 ms, not per rendered frame.
- 320–680 ms / reveal: cards rise 0→−96 px, scale 0.82→1; cubic-bezier(0.34,1.56,0.64,1). Single card centered; five cards fan at −16°,−8°,0°,8°,16° around shared lower pivot. Never choose rewards in the renderer.
- 680–960 ms / settle: cards settle to −88 px; glow fades to 0, glints end; cubic-bezier(0.22,1,0.36,1).
- After 960 ms: static readable cards and explicit continue control; no endless flashing. Announce result text for accessibility.
- Reduced motion: 150 ms opacity reveal, no shake, no fan travel, no particles. Hidden tab, modal close or navigation must cancel timeline, timers and audio triggers. Reopening must not duplicate purchase/reward calls.
- Technical cap: at most five card images and 18 particles; batch transform/opacity work; no layout reads in the animation tick. Sound uses existing lifecycle/mute controls.
- Reveal presentation consumes an already-confirmed result ID and immutable card list. Network retries must not reopen purchases. Normal/super/legendary probabilities, star costs and 20-gem pricing require authoritative server validation before enabling paid actions.

## Source skills review
Verified these repositories exist through GitHub API: gamedev-skills/awesome-gamedev-agent-skills (Apache-2.0), 0x0funky/agent-sprite-forge (MIT), artemnovitckii/claude-animation-skills (MIT), scenario-labs/skills (MIT). Repository license is not proof that every linked external asset shares that license.

Read https://github.com/openai/plugins/blob/main/plugins/game-studio/skills/sprite-pipeline/SKILL.md, blob a31ef15cf890426873a805ced1ed9b11f16a1efa. Relevant engineering principles: one approved seed, shared scale/anchor, silhouette consistency, preview in engine. External skill contents are reference material only. No scripts were installed/executed and no suggested image API was configured.

## Acceptance gates
1. Inspect transparency, anchors and all five reveal positions at 360/390/430 px widths and RTL/LTR.
2. Capture start/anticipation/break/reveal/settle and inspect for clipping, changing proportions and unexpected content.
3. Test double tap, offline/reconnect, close during every phase, background/resume, reduced motion and mute.
4. Verify one economy transaction per confirmed request; rendering must not write currency or inventory.
5. Only mark an actual downloaded video/GIF as such after inspecting its format, frame count, loop seam and license. Procedural animation is not a video substitute.
6. Native device performance/install/login/cold-offline tests remain necessary; a successful CI build is not a zero-bug guarantee.
