// Ordered local building content. The original six IDs and prices are unchanged.
export const EXTRA_REGIONS=[
 {id:'oasis',ar:'واحة النخيل',en:'Palm oasis',tasks:[
  {id:'oasis-clear',ar:'إزالة الركام من ساحة الواحة',en:'Clear the oasis court',cost:2},
  {id:'oasis-well',ar:'إعادة بناء بئر المياه',en:'Rebuild the water well',cost:2},
  {id:'oasis-canal',ar:'وصل قناة الري بالحوض',en:'Connect the irrigation canal',cost:3},
  {id:'oasis-palms',ar:'غرس صفوف النخيل',en:'Plant the palm grove',cost:3},
  {id:'oasis-pavilion',ar:'بناء مجلس الواحة',en:'Build the oasis pavilion',cost:3},
  {id:'oasis-lanterns',ar:'إضاءة ممر الواحة',en:'Light the oasis walkway',cost:2},
 ]},
 {id:'harbor',ar:'مرسى المملكة',en:'Kingdom harbor',tasks:[
  {id:'harbor-clear',ar:'تنظيف الشاطئ من الحطام',en:'Clear the shoreline',cost:2},
  {id:'harbor-quay',ar:'ترميم الرصيف الحجري',en:'Restore the stone quay',cost:3},
  {id:'harbor-pier',ar:'بناء الجسر الخشبي',en:'Build the wooden pier',cost:3},
  {id:'harbor-sail',ar:'تجهيز قارب المملكة',en:'Rig the kingdom sailboat',cost:3},
  {id:'harbor-market',ar:'فتح سوق المرسى',en:'Open the harbor market',cost:4},
  {id:'harbor-beacon',ar:'بناء منارة الإرشاد',en:'Build the guiding beacon',cost:3},
 ]},
];
export function restorationRegions(palaceTasks){return [{id:'palace',ar:'حديقة القصر',en:'Palace garden',tasks:palaceTasks},...EXTRA_REGIONS];}
export function regionProgress(completed,palaceTasks){
 let offset=0;return restorationRegions(palaceTasks).map(region=>{const start=offset;offset+=region.tasks.length;return {...region,start,done:Math.max(0,Math.min(region.tasks.length,completed-start)),unlocked:completed>=start};});
}
