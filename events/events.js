/* Calendar notices are informational, not an account or reward ledger. */
(function(root){
 "use strict";
 const DAY=86400000,KST=9*3600000;
 const shortDate=date=>String(date.getUTCMonth()+1).padStart(2,"0")+"."+String(date.getUTCDate()).padStart(2,"0");
 function eventDates(now=Date.now()){
  const date=new Date(now+KST);date.setUTCHours(0,0,0,0);
  const dow=date.getUTCDay(),weekend=dow===6||dow===0;
  const monday=new Date(date.getTime()-((dow+6)%7)*DAY);
  const sunday=new Date(monday.getTime()+6*DAY);
  const saturday=weekend?new Date(date.getTime()-(dow===0?DAY:0)):new Date(date.getTime()+(6-dow)*DAY);
  const nextSunday=new Date(saturday.getTime()+DAY);
  return {weekend,day:dow,week:shortDate(monday)+"–"+shortDate(sunday),weekendRange:shortDate(saturday)+"–"+shortDate(nextSunday)};
 }
 if(typeof module!=="undefined"&&module.exports){module.exports={eventDates};return}
 if(!root.document)return;
 const doc=root.document;
 function refresh(){
  const d=eventDates();
  const weekend=doc.querySelector('[data-event-calendar="weekend"]');
  const burning=doc.querySelector('[data-event-calendar="burning"]');
  const weekendText=d.weekend?"오늘 "+(d.day===6?"토요일":"일요일")+" · 접속 보상 참여 가능 (한국 시간)":"다음 주말 "+d.weekendRange+" · 한국 시간 기준";
  const burningText="이번 주 "+d.week+" · 월요일 0시 초기화 (한국 시간)";
  if(weekend&&weekend.textContent!==weekendText)weekend.textContent=weekendText;
  if(burning&&burning.textContent!==burningText)burning.textContent=burningText;
 }
 function active(){
  const hash=root.location.hash;
  doc.querySelectorAll('.event-jumps a').forEach(a=>{
   if(a.getAttribute("href")===hash)a.setAttribute("aria-current","location");else a.removeAttribute("aria-current");
  });
 }
 refresh();active();
 root.addEventListener("hashchange",active);
 doc.addEventListener("visibilitychange",()=>{if(!doc.hidden)refresh()});
 root.setInterval(refresh,60000);
})(typeof window!=="undefined"?window:globalThis);
