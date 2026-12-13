// Perceptual mix: loudness differs by event; no pitch-randomized victory or rotor.
export const AUDIO_MIX = {
  click:{gain:.34,gap:45}, swap:{gain:.48,gap:65}, invalid:{gain:.4,gap:180},
  match:{gain:.32,gap:110}, crack:{gain:.48,gap:95}, land:{gain:.25,gap:110},
  blast:{gain:.72,gap:140}, rocket:{gain:.52,gap:100}, hammer:{gain:.62,gap:160},
  zap:{gain:.22,gap:220,maxSeconds:2}, zapTick:{gain:.15,gap:85,enabled:false}, lightBurst:{gain:.3,gap:300,maxSeconds:1.5},
  propellerStart:{gain:.25,gap:250,maxSeconds:1.1}, propellerLoop:{gain:.18,gap:0,loop:false}, propellerStop:{gain:.22,gap:180},
  create:{gain:.52,gap:140}, combo:{gain:.42,gap:220}, reward:{gain:.5,gap:180},
  shatter:{gain:.3,gap:140},
  win:{gain:.72,gap:1500,priority:true}, lose:{gain:.48,gap:900,priority:true},
};
