// Bounded, presentation-only reuse by exact sprite appearance. No engine objects or IDs.
export function createVisualNodePool(limit=64){
 const groups=new Map();let size=0;
 return {take(look){const group=groups.get(look);if(!group?.length)return null;const node=group.pop();size--;if(!group.length)groups.delete(look);return node;},
  put(look,node){if(!look||size>=limit)return false;let group=groups.get(look);if(!group)groups.set(look,group=[]);group.push(node);size++;return true;},
  clear(){groups.clear();size=0;},get size(){return size;}};
}
