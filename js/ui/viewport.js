// Visual viewport follows the Android/browser keyboard without narrowing the game.
export function mountViewport(win=window,doc=document){
 const root=doc.documentElement,vv=win.visualViewport;
 let frame=0;
 const update=()=>{
  frame=0;
  const height=Math.max(1,Math.round(vv?.height||win.innerHeight));
  root.style.setProperty('--app-height',`${height}px`);
  const target=doc.activeElement;
  const editing=Boolean(target?.matches('input,textarea,[contenteditable="true"]'));
  // A focus alone is not evidence of a keyboard (desktop/hardware keyboards).
  const keyboard=editing&&win.innerHeight-height>120;
  root.classList.toggle('keyboard-open',keyboard);
 };
 const schedule=()=>{if(!frame)frame=win.requestAnimationFrame(update);};
 vv?.addEventListener('resize',schedule);win.addEventListener('resize',schedule);
 doc.addEventListener('focusin',schedule);doc.addEventListener('focusout',schedule);
 update();
 return ()=>{vv?.removeEventListener('resize',schedule);win.removeEventListener('resize',schedule);doc.removeEventListener('focusin',schedule);doc.removeEventListener('focusout',schedule);if(frame)win.cancelAnimationFrame(frame);root.style.removeProperty('--app-height');root.classList.remove('keyboard-open');};
}
