// Never round a financial command or allow an uncertain request to be edited.
export function balanceAdjustment({id,targetUid,coins,gems,reason}){
 const integer=value=>typeof value==='number'?value:typeof value==='string'&&value.trim()!==''?Number(value):NaN;
 coins=integer(coins);gems=integer(gems);reason=typeof reason==='string'?reason.trim():'';
 if(typeof id!=='string'||!id||typeof targetUid!=='string'||!targetUid||![coins,gems].every(v=>Number.isInteger(v)&&Math.abs(v)<=1000000)||(!coins&&!gems)||reason.length<3||reason.length>160)throw Error('INVALID_ADJUSTMENT');
 return {id,targetUid,coins,gems,reason};
}
export const balanceAdjustmentKey=owner=>{if(!owner)throw Error('ACCOUNT_CHANGED');return `arab-kingdom-admin-adjust-v2:${owner}`;};
