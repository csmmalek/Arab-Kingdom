// Native Google ID token -> Firebase credential. No embedded WebView OAuth or local identity trust.
const failure=code=>Object.assign(new Error(code),{code});
export function createGoogleBridge({loadPlugin=()=>import('../vendor/capacitor-google-bridge.js'),getConfig=()=>null}={}){
 let initialization=null,clientId='',busy=false;
 return async function googleToken(){
  if(busy)throw failure('auth/google-in-progress');busy=true;
  try{
   const config=await getConfig(),id=config?.oAuthClientId;
   if(typeof id!=='string'||!/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id))throw failure('auth/google-client-config-missing');
   const {SocialLogin}=await loadPlugin();
   if(!initialization||clientId!==id){
    clientId=id;initialization=SocialLogin.initialize({google:{webClientId:id,mode:'online',skipAuthOnlyAuthorizationAfterSignIn:true}}).catch(error=>{initialization=null;throw error;});
   }
   await initialization;
   // No additional Google API scopes/access-token authorization: Firebase only needs the ID token.
   const response=await SocialLogin.login({provider:'google',options:{}}),token=response?.result?.idToken;
   if(typeof token!=='string'||!token)throw failure('auth/google-id-token-missing');
   return token;
  }catch(error){
   if(error?.code?.startsWith?.('auth/'))throw error;
   const text=String(error?.message||error?.code||'');
   if(/cancel|dismiss/i.test(text))throw failure('auth/popup-closed-by-user');
   if(/28444|DEVELOPER_ERROR|developer console|configuration|12500|10:|client.*ID/i.test(text))throw failure('auth/google-android-config');
   if(/network|offline|internet/i.test(text))throw failure('auth/network-request-failed');
   throw failure('auth/google-native-failed');
  }finally{busy=false;}
 };
}
