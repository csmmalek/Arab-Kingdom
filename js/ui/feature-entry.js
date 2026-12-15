import {el,img,btn} from './dom.js';
// One shared shape for home additions: round artwork with an external readable label.
export function featureEntry({label,art,onOpen,className='',badge=false}){
 return btn([el('span',{class:'feature-disc'},img(art,'feature-art',''),badge?el('i',{class:typeof badge==='string'?'feature-count':'feature-dot','aria-hidden':'true'},typeof badge==='string'?badge:''):null),el('span',{class:'feature-label'},label)],onOpen,`feature-entry ${className}`,{'aria-label':label});
}
