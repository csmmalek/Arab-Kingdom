// Build using tools/build-verifier.mjs. Only this function holds service-role authority.
const packed = '__VERIFIER_GZIP_BASE64__';
const source=await new Response(new Blob([Uint8Array.from(atob(packed),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source))),n=>n.toString(16).padStart(2,'0')).join('');
if(hash!=='__VERIFIER_SHA256__')throw Error('VERIFIER_INTEGRITY');
const {verifyRound}=new Function(source+';return AKVerifier;')();
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Content-Type':'application/json'};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
async function rpc(name,data){const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await r.json();if(!r.ok)throw Error(result.message||'RPC_FAILED');return result;}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers});
 if(req.method!=='POST')return reply({error:'METHOD_NOT_ALLOWED'},405);
 try{
  if(Number(req.headers.get('content-length')||0)>262144)return reply({error:'TOO_LARGE'},413);
  const auth=req.headers.get('authorization')||'';
  if(!auth.startsWith('Bearer '))return reply({error:'AUTH_REQUIRED'},401);
  const identity=await fetch(url+'/auth/v1/user',{headers:{apikey:key,Authorization:auth}});if(!identity.ok)return reply({error:'AUTH_REQUIRED'},401);
  const user=await identity.json();const text=await req.text();if(text.length>262144)return reply({error:'TOO_LARGE'},413);
  const body=JSON.parse(text);if(!/^[0-9a-f-]{36}$/i.test(body.sessionId||''))return reply({error:'INVALID_SESSION'},400);
  const round=await rpc('ak_verify_round_data',{p_id:body.sessionId,p_uid:user.id});
  if(!round)return reply({error:'ROUND_NOT_FOUND'},404);
  if(round.settled)return reply({...round.result,duplicate:true});
  if(Date.now()-Date.parse(round.created_at)>86400000)return reply({error:'ROUND_EXPIRED'},400);
  const result=verifyRound(body.replay,round);
  return reply(await rpc('ak_settle_round',{p_id:round.id,p_uid:user.id,p_won:result.won,p_stars:result.stars,p_moves:result.moves,p_tools:result.tools}));
 }catch(error){console.warn('Round verification rejected',String(error.message).slice(0,100));return reply({error:'ROUND_REJECTED'},400);}
});
