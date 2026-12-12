// Normalized flight: rotor spool-up, banked cruise, then controlled descent.
export function propellerPose(t, dx, dy) {
  t = Math.max(0, Math.min(1, t));
  const u = Math.max(0, Math.min(1, (t - .16) / .84));
  const travel = u * u * (3 - 2 * u);
  const lift = Math.sin(Math.PI * t) * Math.min(52, 24 + Math.hypot(dx, dy) * .1);
  const bank = Math.sin(Math.PI * u) * Math.sign(dx) * 13;
  return { x: dx * travel || 0, y: dy * travel - lift || 0,
    scale: 1 + Math.sin(Math.PI * t) * .17 - .12 * t ** 8, bank };
}
export function propellerFrames(dx, dy) {
  return Array.from({ length: 31 }, (_, k) => {
    const t = k / 30, p = propellerPose(t, dx, dy);
    return { offset: t, opacity: 1,
      transform: `translate(calc(-50% + ${p.x}px),calc(-50% + ${p.y}px)) rotate(${p.bank}deg) scale(${p.scale})` };
  });
}
