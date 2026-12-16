import {supabaseMessage} from '../supabase/client.js';
export const OperationType=Object.freeze({CREATE:'create',UPDATE:'update',LIST:'list',GET:'get',DELETE:'delete',WRITE:'write'});
export function handleFirestoreError(error){throw error;}
export function cloudError(error,lang='ar'){
 const en=lang==='en',message=String(error?.message||'');
 const map={
 'Hearts full':['القلوب مكتملة حاليًا؛ لم تُستهلك أي مساعدة.','Hearts are full; no help was consumed.'],
 'Player unavailable':['اللاعب غير متاح أو توجد علاقة حظر.','Player unavailable or blocked.'],
 'Request not found':['الطلب غير موجود أو لم يعد واردًا؛ حدّث القائمة.','Request not found or no longer incoming.'],
 'Friend limit':['وصل أحد الحسابين إلى حد الأصدقاء والطلبات.','One account has reached its friend/request limit.'],
 'Help unavailable':['انتهى الطلب أو لم يعد متاحًا للمساعدة.','This help request is no longer available.'],
 'No lives':['نفدت القلوب؛ يتجدد قلب كل 25 دقيقة.','No hearts; one regenerates every 25 minutes.'],
 'Level locked':['أكمل المرحلة السحابية السابقة أولًا.','Complete the previous cloud level first.'],
 'Insufficient funds':['الرصيد غير كافٍ.','Insufficient funds.'],
 'Leader required':['هذه العملية لقائد التحالف فقط.','Only the alliance leader can do this.'],
 'Transfer leadership first':['انقل القيادة إلى عضو قبل المغادرة.','Transfer leadership before leaving.'],
 'Alliance full':['التحالف ممتلئ.','The alliance is full.'],
 'Friendship required':['يجب قبول الصداقة أولًا للتواصل الخاص.','An accepted friendship is required for private chat.'],
 'Wait before sending again':['انتظر ثانيتين قبل إرسال رسالة أخرى.','Wait two seconds before sending again.'],
 'Help available every four hours':['يمكن طلب المساعدة كل أربع ساعات.','Help can be requested every four hours.'],
 'Request conflict':['الطلب السابق مختلف أو انتهى؛ حدّث الصفحة.','The previous request differs or expired; refresh.'],
 'Account unavailable':['الحساب غير متاح أو محظور.','Account unavailable or banned.'],
 'outbox/pending':['حُفظ الطلب؛ ستتم إعادة المحاولة عند الاتصال.','Request saved; it will retry when connected.']};
 if(map[message])return map[message][en?1:0];return supabaseMessage(error,en);
}
