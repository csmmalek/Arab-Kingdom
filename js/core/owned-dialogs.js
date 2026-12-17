// One administrative screen and its confirmations form a single identity scope.
// Removing its root or changing account also invalidates every child dialog.
export function createOwnedDialogs({owner,getOwner,open,events=document,Observer=MutationObserver,host=document.body}){
 const dialogs=new Set();let root,observer,disposed=false;
 function dispose(){if(disposed)return;disposed=true;events.removeEventListener('supabase:auth',changed);observer?.disconnect();for(const dialog of dialogs)dialog.close();dialogs.clear();}
 function changed(){if(getOwner()!==owner)dispose();}
 return (title,body,options)=>{
  if(disposed||!owner||getOwner()!==owner)throw Error('ACCOUNT_CHANGED');
  const dialog=open(title,body,options);dialogs.add(dialog);
  if(!root){root=dialog;events.addEventListener('supabase:auth',changed);observer=new Observer(()=>{if(!root.root.isConnected){dispose();return;}for(const item of dialogs)if(!item.root.isConnected)dialogs.delete(item);});observer.observe(host,{childList:true,subtree:true});}
  return dialog;
 };
}
