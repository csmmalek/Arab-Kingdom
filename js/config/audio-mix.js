// Perceptual mix: loudness differs by event; no pitch-randomized victory or rotor.
export const AUDIO_MIX = {
  chestCreak:{gain:.52,gap:100,maxSeconds:1.4},chestShake:{gain:.42,gap:100,maxSeconds:1},chestLatch:{gain:.45,gap:100},chestLock:{gain:.38,gap:100},chestHinge:{gain:.35,gap:100,maxSeconds:1.4},
  packHandle:{gain:.5,gap:100},packTear:{gain:.58,gap:100},packSlide:{gain:.5,gap:80},cardSlide:{gain:.48,gap:70},cardFlip:{gain:.5,gap:80},cardCollect:{gain:.48,gap:100},
  click:{gain:.16,gap:80}, swap:{gain:.48,gap:65}, invalid:{gain:.4,gap:180},
  match:{gain:.48,gap:120}, match2:{gain:.48,gap:120}, match3:{gain:.48,gap:120}, crack:{gain:.48,gap:95}, land:{gain:.25,gap:110},
  blast:{gain:.55,gap:140,maxSeconds:.8}, rocket:{gain:.65,gap:100,maxSeconds:1.05}, hammer:{gain:.62,gap:160},
  zap:{gain:.22,gap:220,maxSeconds:2}, zapTick:{gain:.15,gap:85,enabled:false}, lightBurst:{gain:.3,gap:300,maxSeconds:1.5},
  propellerStart:{gain:.38,gap:250,maxSeconds:.3}, propellerLoop:{gain:.38,gap:0,loop:true}, propellerStop:{gain:.16,gap:180,maxSeconds:.18},
  create:{gain:.52,gap:140}, combo:{gain:.16,gap:220,enabled:false}, reward:{gain:.5,gap:180},
  shatter:{gain:.3,gap:140},
  win:{gain:.55,gap:1500,priority:true}, lose:{gain:.48,gap:900,priority:true},
};
