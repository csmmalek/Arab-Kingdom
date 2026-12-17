// Device-only deterministic study replays, never proof of a server reward.
import {Game} from './engine.js';
import {generateLevel} from './levels.js';
import {readConfigSnapshot} from './level-config.js';
export const REPLAY_VERSION=1,MAX_REPLAY_ACTIONS=1024;
const specials=new Set(['rocketH','rocketV','propeller','tnt','light']);
const cell=n=>Number.isInteger(n)&&n>=0&&n<64;
function actionOK(a){
 if(!a||!Array.isArray(a.args))return false;
 if(a.kind==='stepCascade')return a.args.length===0;
 if(a.kind==='swap'||a.kind==='beginAction')return a.args.length===2&&a.args.every(cell);
 if(a.kind==='booster'||a.kind==='beginBooster')return a.args.length===2&&['hammer','arrow','cannon','shuffle'].includes(a.args[0])&&cell(a.args[1]);
 if(a.kind==='addMoves')return a.args.length===1&&Number.isInteger(a.args[0])&&a.args[0]>0&&a.args[0]<=10;
 if(a.kind==='addSpecials')return a.args.length===1&&Array.isArray(a.args[0])&&a.args[0].length<=6&&a.args[0].every(s=>specials.has(s));
 return false;
}
export function readReplay(raw){
 let config;try{config=readConfigSnapshot(raw?.configRevision,raw?.levelConfig);}catch{return null;}
 if(raw?.ruleset!==undefined&&![1,2].includes(raw.ruleset))return null;
 if(raw?.lightPower!==undefined&&![1,2].includes(raw.lightPower))return null;
 if(!raw||raw.version!==REPLAY_VERSION||!Number.isInteger(raw.level)||raw.level<1||raw.level>500||!Number.isInteger(raw.seed)||raw.seed<0||raw.seed>0xffffffff||!Array.isArray(raw.initial)||raw.initial.length>6||!raw.initial.every(s=>specials.has(s))||!Array.isArray(raw.actions)||raw.actions.length>MAX_REPLAY_ACTIONS||!raw.actions.every(actionOK)||!['won','lost'].includes(raw.status)||typeof raw.fingerprint!=='string'||!/^[0-9a-f]{8}$/.test(raw.fingerprint)||!Number.isSafeInteger(raw.createdAt)||raw.createdAt<0)return null;
 return {...(config.configRevision?config:{}),...(raw.ruleset===2?{ruleset:2}:{}),...(raw.lightPower===2?{lightPower:2}:{}),version:REPLAY_VERSION,level:raw.level,seed:raw.seed,initial:[...raw.initial],actions:raw.actions.map(a=>({kind:a.kind,args:structuredClone(a.args)})),status:raw.status,fingerprint:raw.fingerprint,createdAt:raw.createdAt};
}
export function replayFingerprint(game){
 const data=JSON.stringify({... (game.lightPower===2?{lightPower:2}:{}),cells:game.cells,moves:game.moves,turn:game.turn,status:game.status,goals:game.goals,keysLeft:game.keysLeft,rng:game.rng.state()});
 let hash=2166136261;for(let i=0;i<data.length;i++)hash=Math.imul(hash^data.charCodeAt(i),16777619)>>>0;
 return hash.toString(16).padStart(8,'0');
}
export function recordReplay(game,{level,seed,initial=[]}){
 const actions=[];let overflow=false,disposed=false;const originals={};let depth=0;
 for(const kind of ['swap','booster','beginAction','beginBooster','stepCascade','addMoves','addSpecials']){
  originals[kind]=game[kind];game[kind]=function(...args){
   const outer=depth===0;let result;depth++;try{result=originals[kind].apply(this,args);}finally{depth--;}
   if(outer&&!disposed&&(kind==='addMoves'||kind==='addSpecials'||(kind==='stepCascade'&&result!==null)||result===true)){
    const normalized=(kind==='booster'||kind==='beginBooster')?[args[0],args[1]??0]:args;
    const action={kind,args:structuredClone(normalized)};
    if(actions.length>=MAX_REPLAY_ACTIONS||!actionOK(action))overflow=true;else actions.push(action);
   }
   return result;
  };
 }
 return {
  export(){if(disposed||overflow)return null;return readReplay({...(game.level.configRevision?{configRevision:game.level.configRevision,levelConfig:game.level.levelConfig}:{}),...(game.level.ruleset===2?{ruleset:2}:{}),...(game.lightPower===2?{lightPower:2}:{}),version:REPLAY_VERSION,level,seed:seed>>>0,initial,actions,status:game.status,fingerprint:replayFingerprint(game),createdAt:Date.now()});},
  dispose(){if(disposed)return;disposed=true;for(const kind of Object.keys(originals))game[kind]=originals[kind];}
 };
}
export function replayPlayer(raw,trustedSnapshot){
 const replay=readReplay(raw);if(!replay)throw new Error('INVALID_REPLAY');
 const config=readConfigSnapshot(trustedSnapshot?.configRevision??replay.configRevision,trustedSnapshot?trustedSnapshot.levelConfig:replay.levelConfig);
 const game=new Game(generateLevel(replay.level,config.levelConfig,replay.ruleset),replay.seed,replay.lightPower);if(replay.initial.length)game.addSpecials(replay.initial);game.frames=[];
 let position=0;
 return {game,replay,get position(){return position;},get done(){return position===replay.actions.length;},
  next(){if(position>=replay.actions.length)return false;
   const a=replay.actions[position],result=game[a.kind](...a.args);
   if((['swap','booster','beginAction','beginBooster'].includes(a.kind))&&result!==true)throw new Error('REPLAY_DIVERGED');
   position++;game.frames=[];return true;
  },
  verified(){return position===replay.actions.length&&game.status===replay.status&&replayFingerprint(game)===replay.fingerprint;}
 };
}
