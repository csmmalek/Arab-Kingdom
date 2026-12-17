// The only server-editable field in schema v1. No board, rewards or RNG input.
export function readLevelConfig(value){
 if(value===null||value===undefined)return null;
 if(typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==1||!Number.isInteger(value.moves)||value.moves<8||value.moves>45)throw Error('INVALID_LEVEL_CONFIG');
 return {moves:value.moves};
}
export function readConfigSnapshot(revision,config){
 const n=revision??0;if(!Number.isSafeInteger(n)||n<0||n>2147483647)throw Error('INVALID_CONFIG_REVISION');
 const value=readLevelConfig(config);if(n===0&&value!==null)throw Error('INVALID_CONFIG_REVISION');
 return {configRevision:n,levelConfig:value};
}
