// Owned Web Animations only: never enumerate a node's computed animations in a hot loop.
export function createPieceAnimations(){
 const handles=new Map();
 const cancel=node=>{handles.get(node)?.cancel();handles.delete(node);};
 function animate(node,frames,options){
  cancel(node);const handle=node.animate(frames,options);handles.set(node,handle);
  // Forward-filled impact poses must remain owned until the next update/removal.
  if(options?.fill!=='forwards'&&options?.fill!=='both')handle.onfinish=()=>{if(handles.get(node)===handle)handles.delete(node);};
  return handle;
 }
 return {animate,cancel,dispose(){for(const handle of handles.values())handle.cancel();handles.clear();},get size(){return handles.size;}};
}
