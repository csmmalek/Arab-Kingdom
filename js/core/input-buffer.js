// One pending gesture tied to rendered piece IDs, never stale board coordinates.
export function createInputBuffer(){
 let pending=null;
 return {
  queue(a,b){if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b))return false;pending={a,b};return true;},
  clear(){pending=null;},get pending(){return pending!==null;},
  take(cells){const item=pending;pending=null;if(!item)return null;
   const a=cells.findIndex(c=>c.piece?.id===item.a),b=cells.findIndex(c=>c.piece?.id===item.b);
   if(a<0||b<0)return null;
   if(a===b)return cells[a].piece?.special?[a,b]:null;
   return Math.abs(Math.floor(a/8)-Math.floor(b/8))+Math.abs(a%8-b%8)===1?[a,b]:null;
  }
 };
}
