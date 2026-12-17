import {inbox} from '../cloud/inbox.js';
import {getCloudState} from '../cloud/client.js';
import {watchSocial} from '../cloud/social-live.js';
import {el,btn,modal,replaceContent} from './dom.js';
import {db} from './store.js';
export function inboxBadge(){
 const node=el('span',{class:'inbox-count','aria-live':'polite'}),owner=getCloudState().user?.uid;node.hidden=true;
 watchSocial(node,async()=>{try{const state=await inbox('state');if(!node.isConnected||getCloudState().user?.uid!==owner)return;const count=Number(state.unread)||0;node.textContent=count>99?'99+':String(count);node.hidden=count===0;node.setAttribute('aria-label',db.settings.lang==='en'?`${count} unread notifications`:`${count} إشعارات غير مقروءة`);}catch{}},{tables:['ak_notifications'],onOwnerChange:()=>{node.hidden=true;node.textContent='';}});return node;
}
export function openInbox(){
 const en=db.settings.lang==='en',t=(ar,e)=>en?e:ar,owner=getCloudState().user?.uid,body=el('div',{class:'inbox-list'}),dialog=modal(t('الإشعارات','Notifications'),body);let loading=false,dirty=false;
 const current=()=>dialog.root.isConnected&&owner&&getCloudState().user?.uid===owner;
 async function draw(){if(!current())return;if(loading){dirty=true;return;}loading=true;try{const state=await inbox('state');if(!current())return;
  replaceContent(body,el('p',{role:'status'},`${t('غير مقروء','Unread')}: ${state.unread}`),...state.items.map(item=>el('article',{class:'community-card'},el('h3',{},item.title),el('p',{class:'inbox-text'},item.body),el('time',{},new Date(item.createdAt).toLocaleString(en?'en':'ar')),item.readAt?el('small',{},t('مقروء','Read')):btn(t('تحديد كمقروء','Mark read'),async e=>{const button=e.currentTarget;button.disabled=true;try{await inbox('read',{id:item.id});document.dispatchEvent(new Event('social:refresh'));await draw();}catch{if(button.isConnected)button.disabled=false;if(current())body.prepend(el('p',{role:'alert'},t('تعذر تأكيد القراءة؛ يمكنك إعادة المحاولة.','Could not confirm read status; retry.')));}},'blue small'))),state.items.length?null:el('p',{},t('لا توجد إشعارات بعد.','No notifications yet.')));
 }catch{if(current())replaceContent(body,el('p',{role:'alert'},navigator.onLine===false?t('الإشعارات تحتاج اتصالًا بالإنترنت. يمكنك مواصلة اللعب المحلي.','Notifications need an internet connection. Local play is still available.'):t('تعذر تحميل الإشعارات.','Could not load notifications.')),btn(t('إعادة المحاولة','Retry'),draw,'blue'));}finally{loading=false;if(dirty){dirty=false;draw();}}}
 if(!owner){replaceContent(body,el('p',{},t('سجّل الدخول لقراءة إشعارات حسابك. اللعب المحلي لا يحتاج حسابًا.','Sign in to read your account notifications. Local play needs no account.')));return dialog;}
 body.append(el('p',{},t('جارٍ التحميل…','Loading…')));watchSocial(body,draw,{tables:['ak_notifications'],onOwnerChange:()=>dialog.close()});draw();return dialog;
}
