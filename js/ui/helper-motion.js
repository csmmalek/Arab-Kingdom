// Normalized flight: rotor spool-up, banked cruise, then controlled descent.
export function propellerPose(t, dx, dy) {
  t = Math.max(0, Math.min(1, t));
  const u = Math.max(0, Math.min(1, (t - .12) / .88));
  const travel = u * u * (3 - 2 * u);
  const lift = Math.sin(Math.PI * t) * Math.min(18, 8 + Math.hypot(dx, dy) * .025);
  const bank = Math.sin(Math.PI * u) * Math.sign(dx) * 5;
  return { x: dx * travel || 0, y: dy * travel - lift || 0, groundY: dy * travel || 0,
    scale: 1 + Math.sin(Math.PI * t) * .045 - .04 * t ** 8, bank };
}
export function propellerFrames(dx, dy, shadow = false) {
  return Array.from({ length: 31 }, (_, k) => {
    const t = k / 30, p = propellerPose(t, dx, dy);
    if(shadow)return {offset:t,opacity:.2,transform:`translate(calc(-50% + ${p.x}px),calc(50% + ${p.groundY}px)) scale(${1-Math.sin(t*Math.PI)*.25})`};
    return { offset: t, opacity: 1,
      transform: `translate(calc(-50% + ${p.x}px),calc(-50% + ${p.y}px)) rotate(${p.bank}deg) scale(${p.scale})` };
  });
}
