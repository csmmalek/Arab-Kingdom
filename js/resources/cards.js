import {CARD_FILES} from './card-manifest.js';
const CACHE='ak-card-art-v1',BASE='https://raw.githubusercontent.com/csmmalek/Arab-Kingdom/1d3d3b45c573fc152db5a8441529f00b6c854dcf/';
const urls=new Map();let downloading=null;
export const resourceSize=CARD_FILES.reduce((n,f)=>n+f.bytes,0);
const key=f=>BASE+f.path;
export async function resourceStatus(){const c=await caches.open(CACHE);let count=0;for(const f of CARD_FILES)if(await c.match(key(f)))count++;return {count,total:CARD_FILES.length};}
export async function downloadCards(progress=()=>{}){if(downloading)return downloading;downloading=(async()=>{const c=await caches.open(CACHE);let done=0;for(const f of CARD_FILES){if(!await c.match(key(f))){const r=await fetch(key(f));if(!r.ok)throw Error('RESOURCE_DOWNLOAD_FAILED');const b=await r.arrayBuffer();const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(b.byteLength!==f.bytes||hash!==f.sha256)throw Error('RESOURCE_INTEGRITY_FAILED');await c.put(key(f),new Response(b,{headers:{'Content-Type':'image/webp'}}));}progress(++done,CARD_FILES.length);}})().finally(()=>{downloading=null;});return downloading;}
export async function prepareCards(){const c=await caches.open(CACHE);for(const f of CARD_FILES){if(urls.has(f.path))continue;const r=await c.match(key(f));if(!r)throw Error('RESOURCES_REQUIRED');urls.set(f.path,URL.createObjectURL(await r.blob()));}}
export function cardURL(path){return urls.get(path)||'';}
export async function removeCards(){if(downloading)throw Error('DOWNLOAD_BUSY');await caches.delete(CACHE);for(const u of urls.values())URL.revokeObjectURL(u);urls.clear();}
