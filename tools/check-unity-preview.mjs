import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {previewBuildAllowed} from './check-release-gate.mjs';
export function unityPreviewAllowed(env,authorization){return authorization?.engine==='unity'&&authorization?.appId==='com.arabkingdom.unityprototype'&&previewBuildAllowed(env,authorization);}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const auth=JSON.parse(fs.readFileSync('release/unity-preview-authorization.json','utf8'));if(!unityPreviewAllowed(process.env,auth))throw Error('Not authorized');console.log('Authorized Unity-only preview. Final hold and all acceptance requirements remain unchanged.');}
 catch{console.error('Unity preview not authorized for this event, input, branch or app identity.');process.exitCode=1;}
}
