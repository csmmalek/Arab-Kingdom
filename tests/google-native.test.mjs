import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGoogleBridge} from '../js/native/google.js';
import {friendlyFirebaseError} from '../js/firebase/errors.js';
const id='123456789-abc_def.apps.googleusercontent.com';
function fixture(){
 const calls=[];let error=null;
 const SocialLogin={initialize:async config=>calls.push({initialize:config}),login:async config=>{calls.push({login:config});if(error)throw error;return {result:{idToken:'native-token'}};}};
 return {calls,SocialLogin,fail:e=>error=e,token:createGoogleBridge({getConfig:()=>({oAuthClientId:id}),loadPlugin:async()=>({SocialLogin})})};
}
test('native Google bridge initializes with public web client, requests only ID token, caches initialization',async()=>{
 const f=fixture();assert.equal(await f.token(),'native-token');assert.equal(await f.token(),'native-token');
 assert.deepEqual(f.calls[0],{initialize:{google:{webClientId:id,mode:'online',skipAuthOnlyAuthorizationAfterSignIn:true}}});
 assert.deepEqual(f.calls[1],{login:{provider:'google',options:{style:'standard'}}});assert.equal(f.calls.filter(c=>c.initialize).length,1);
});
test('missing Google configuration fails before opening a native login',async()=>{
 let calls=0;const token=createGoogleBridge({getConfig:()=>({}),loadPlugin:async()=>{calls++;}});
 await assert.rejects(token(),e=>e.code==='auth/google-client-config-missing');assert.equal(calls,0);
});
test('cancellation, device setup and unknown errors are redacted and permit retry',async()=>{
 const f=fixture();for(const [message,code] of [['user cancelled','auth/popup-closed-by-user'],['[28444] Developer console is not set up correctly','auth/google-android-config'],['network offline','auth/network-request-failed'],['secret raw native exception','auth/google-native-failed']]){
  f.fail(new Error(message));await assert.rejects(f.token(),e=>e.code===code&&!e.message.includes('secret'));
 }
 f.fail(null);assert.equal(await f.token(),'native-token');
 assert.doesNotMatch(friendlyFirebaseError({code:'auth/google-native-failed',message:'secret'},'en'),/secret/);
});
test('native missing token is never accepted as an authenticated profile',async()=>{
 const f=fixture();f.SocialLogin.login=async()=>({result:{profile:{email:'untrusted@example.test'}}});await assert.rejects(f.token(),e=>e.code==='auth/google-id-token-missing');
});
test('simultaneous Google attempts are rejected while first is in flight',async()=>{
 let release;const gate=new Promise(r=>release=r),f=fixture();f.SocialLogin.login=async()=>{await gate;return {result:{idToken:'native-token'}};};
 const pending=f.token();await assert.rejects(f.token(),e=>e.code==='auth/google-in-progress');release();assert.equal(await pending,'native-token');
});
test('CI installs and verifies native plugin instead of shipping JS without native implementation',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/android.yml',import.meta.url),'utf8');assert.match(workflow,/@capgo\/capacitor-social-login@9\.0\.2/);assert.match(workflow,/npx cap sync android/);assert.match(workflow,/grep -q SocialLoginPlugin/);
 const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));assert.equal(pkg.dependencies['@capgo/capacitor-social-login'],'9.0.2');
 const config=JSON.parse(readFileSync(new URL('../capacitor.config.json',import.meta.url),'utf8'));assert.equal(config.appId,'com.arabkingdom.game');assert.equal(config.plugins.SocialLogin.providers.google,true);assert.equal(config.plugins.SocialLogin.providers.facebook,false);
});

test('alternate account chooser requires explicit call and shows all accounts without auto selection',async()=>{
 const f=fixture();await f.token({chooser:'bottom'});
 assert.deepEqual(f.calls[1],{login:{provider:'google',options:{style:'bottom',filterByAuthorizedAccounts:false,autoSelectEnabled:false,forcePrompt:true}}});
});
test('cancel error is explained without claiming the user intentionally cancelled; config errors take precedence',async()=>{
 const text=friendlyFirebaseError({code:'auth/popup-closed-by-user'},'ar');assert.doesNotMatch(text,/auth\//);assert.match(text,/إن لم تغلقها أنت/);
 const f=fixture();f.fail(new Error('cancelled: [28444] Developer console is not set up correctly'));
 await assert.rejects(f.token(),e=>e.code==='auth/google-android-config');assert.equal(f.calls.filter(c=>c.login).length,1);
});
