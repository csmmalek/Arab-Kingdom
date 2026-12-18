import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export const REQUIRED_RELEASE_GATES=Object.freeze(['external-art','cloud-layout-editor','audio-human-review','admin-complete-scope','live-multi-account','physical-android','full-regression']);
export function releaseBlockers(report){
 if(!report||report.schema!==1||typeof report.hold!=='boolean'||!Array.isArray(report.requirements))return ['Invalid release gate document'];
 const blockers=report.hold?['Explicit build hold is active']:[];
 const ids=report.requirements.map(item=>item?.id);if(new Set(ids).size!==ids.length)blockers.push('Duplicate release requirement');
 for(const id of REQUIRED_RELEASE_GATES){const item=report.requirements.find(item=>item?.id===id);if(!item||item.status!=='complete'||typeof item.evidence!=='string'||item.evidence.trim().length<10)blockers.push(id);}
 for(const item of report.requirements)if(!item||!REQUIRED_RELEASE_GATES.includes(item.id))blockers.push('Unknown release requirement');
 return blockers;
}
export function previewBuildAllowed(env,authorization){
 return authorization?.schema===1&&authorization.active===true&&typeof authorization.branch==='string'&&authorization.branch.length>0&&typeof authorization.reason==='string'&&authorization.reason.length>=10&&env.GITHUB_EVENT_NAME==='workflow_dispatch'&&env.PREVIEW_BUILD==='true'&&env.GITHUB_REF===`refs/heads/${authorization.branch}`;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const blockers=releaseBlockers(JSON.parse(fs.readFileSync('release/gate.json','utf8')));if(process.argv.includes('--preview')){const authorization=JSON.parse(fs.readFileSync('release/preview-authorization.json','utf8'));if(!previewBuildAllowed(process.env,authorization))throw Error('Preview not authorized');console.warn('Explicitly authorized PREVIEW ONLY. Final acceptance remains blocked:',blockers.join(', '));process.exit(0);}if(blockers.length){console.error('Android build blocked:',blockers.join(', '));process.exitCode=1;}else console.log('Release acceptance gate passed.');}
 catch{console.error('Android build blocked: release acceptance record is missing or unreadable.');process.exitCode=1;}
}
