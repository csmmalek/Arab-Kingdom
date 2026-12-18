import {readLevelDraft,draftLevel} from './level-draft.js';
import {generateLevel} from './levels.js';
// Schema 1 move budgets remain valid for old APKs and existing rounds.
// Schema 2 is a strictly validated authored layout, never a client board state.
export function readLevelConfig(value){
 if(value===null||value===undefined)return null;
 if(typeof value!=='object'||Array.isArray(value))throw Error('INVALID_LEVEL_CONFIG');
 if(Object.keys(value).length===2&&value.schema===2&&Object.hasOwn(value,'layout'))return {schema:2,layout:readLevelDraft(value.layout)};
 if(Object.keys(value).length!==1||!Number.isInteger(value.moves)||value.moves<8||value.moves>45)throw Error('INVALID_LEVEL_CONFIG');
 return {moves:value.moves};
}
export function readConfigSnapshot(revision,config){
 const n=revision??0;if(!Number.isSafeInteger(n)||n<0||n>2147483647)throw Error('INVALID_CONFIG_REVISION');
 const value=readLevelConfig(config);if(n===0&&value!==null)throw Error('INVALID_CONFIG_REVISION');
 return {configRevision:n,levelConfig:value};
}
export function configuredLevel(number,config,ruleset=1){
 const value=readLevelConfig(config);
 if(value?.schema===2){if(ruleset!==2||value.layout.level!==number)throw Error('UNAUTHORIZED_LAYOUT_LEVEL');return draftLevel(value.layout);}
 return generateLevel(number,value,ruleset);
}
