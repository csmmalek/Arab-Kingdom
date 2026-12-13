// Perceptual mix: loudness differs by event; no pitch-randomized victory or rotor.
export const AUDIO_MIX = {
  click:{gain:.34,gap:45}, swap:{gain:.48,gap:65}, invalid:{gain:.4,gap:180},
  match:{gain:.46,gap:95}, crack:{gain:.48,gap:95}, land:{gain:.25,gap:110},
  blast:{gain:.72,gap:140}, rocket:{gain:.52,gap:100}, hammer:{gain:.62,gap:160},
  zap:{gain:.4,gap:140}, zapTick:{gain:.23,gap:85}, lightBurst:{gain:.65,gap:200},
  propellerStart:{gain:.38,gap:150}, propellerLoop:{gain:.18,gap:0,loop:false}, propellerStop:{gain:.44,gap:120},
  create:{gain:.52,gap:140}, combo:{gain:.42,gap:220}, reward:{gain:.5,gap:180},
  shatter:{gain:.3,gap:140},
  win:{gain:.72,gap:1500,priority:true}, lose:{gain:.48,gap:900,priority:true},
};
