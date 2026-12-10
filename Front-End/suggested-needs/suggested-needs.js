(() => {
"use strict";
const $=s=>document.querySelector(s), fa=n=>new Intl.NumberFormat("fa-IR").format(n);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const needs=[
 {code:"NEED-240",title:"نیروی امداد و نجات",city:"کرمان",area:"بافت",type:"امداد و نجات",priority:"urgent",status:"open",count:4,updated:"۱۴۰۵/۰۹/۱۸",desc:"برای پشتیبانی از عملیات جست‌وجو و نجات در منطقه، به داوطلبان دارای آمادگی جسمانی و تجربه میدانی نیاز است.",skills:["امداد و نجات"],match:98,reason:"تطبیق تخصص و شهر"},
 {code:"NEED-236",title:"پشتیبانی توزیع اقلام",city:"کرمان",area:"مرکز شهر",type:"پشتیبانی",priority:"high",status:"partial",count:3,updated:"۱۴۰۵/۰۹/۱۷",desc:"همکاری در آماده‌سازی و توزیع بسته‌های ضروری و ثبت تحویل اقلام در پایگاه پشتیبانی.",skills:["پشتیبانی"],match:94,reason:"تطبیق تخصص و شهر"},
 {code:"NEED-231",title:"داوطلب کمک‌های اولیه",city:"رفسنجان",area:"رفسنجان",type:"کمک‌های اولیه",priority:"urgent",status:"open",count:2,updated:"۱۴۰۵/۰۹/۱۶",desc:"همراهی تیم سلامت برای ارائه خدمات اولیه و ارزیابی وضعیت مصدومان در محل اسکان موقت.",skills:["کمک‌های اولیه"],match:88,reason:"تطبیق تخصص؛ شهر مجاور"},
 {code:"NEED-225",title:"همیار حمل‌ونقل تجهیزات",city:"بم",area:"بم",type:"حمل‌ونقل",priority:"normal",status:"open",count:2,updated:"۱۴۰۵/۰۹/۱۵",desc:"همکاری در جابه‌جایی تجهیزات امدادی و انتقال اقلام به پایگاه‌های عملیاتی منطقه.",skills:["حمل‌ونقل","پشتیبانی"],match:76,reason:"تطبیق بخشی از مهارت‌ها"},
 {code:"NEED-218",title:"تکمیل گروه امداد منطقه",city:"سیرجان",area:"سیرجان",type:"امداد و نجات",priority:"high",status:"partial",count:1,updated:"۱۴۰۵/۰۹/۱۴",desc:"پیوستن به گروه امدادی برای پوشش مأموریت‌های محلی و آماده‌باش در زمان اعلام حادثه.",skills:["امداد و نجات"],match:82,reason:"تطبیق تخصص؛ شهر دیگر"}
];
const joined=new Set(["NEED-236"]);
const priorityText={urgent:"فوری",high:"زیاد",normal:"عادی"};
function render(){
 const q=$("#needSearch").value.trim().toLocaleLowerCase("fa"),city=$("#cityFilter").value,skill=$("#skillFilter").value,priority=$("#priorityFilter").value,status=$("#statusFilter").value;
 const list=needs.filter(n=>(!q||`${n.code} ${n.title} ${n.city} ${n.area}`.toLocaleLowerCase("fa").includes(q))&&(!city||n.city===city)&&(!skill||n.skills.includes(skill))&&(!priority||n.priority===priority)&&(!status||n.status===status));
 $("#needCards").innerHTML=list.map(n=>`<article class="need-card">
  <div class="need-head"><div class="need-identity"><div class="need-symbol"><i data-lucide="${n.type==="کمک‌های اولیه"?"heart-pulse":n.type==="پشتیبانی"?"package-check":n.type==="حمل‌ونقل"?"truck":"life-buoy"}"></i></div><div class="need-title"><h3>${esc(n.title)}</h3><span class="need-code">${esc(n.code)}</span></div></div><span class="priority-pill priority-${n.priority}">${priorityText[n.priority]}</span></div>
  <p class="need-description">${esc(n.desc)}</p>
  <div class="need-meta"><span><i data-lucide="map-pin"></i>${esc(n.city)}، ${esc(n.area)}</span><span><i data-lucide="users"></i>${fa(n.count)} نفر موردنیاز</span><span><i data-lucide="calendar-days"></i>به‌روزرسانی: ${esc(n.updated)}</span><span><i data-lucide="activity"></i><span class="need-state ${n.status==="partial"?"partial":""}">${n.status==="partial"?"در حال تأمین":"در انتظار داوطلب"}</span></span></div>
  <div class="match-row"><span class="match-score"><i data-lucide="sparkles"></i>${fa(n.match)}٪ تطبیق</span><span class="match-reasons">${esc(n.reason)}</span></div>
  <div class="need-actions"><button class="btn btn-outline" type="button" data-details="${esc(n.code)}">جزئیات</button><button class="btn btn-interest ${joined.has(n.code)?"is-joined":""}" type="button" data-interest="${esc(n.code)}">${joined.has(n.code)?"اعلام آمادگی ثبت شد":"اعلام آمادگی"} <i data-lucide="${joined.has(n.code)?"check":"hand-heart"}"></i></button></div>
 </article>`).join("");
 $("#needEmpty").hidden=list.length>0;$("#needResultCount").textContent=`${fa(list.length)} نیاز`;
 $("#suggestedTotal").textContent=fa(needs.length);$("#urgentTotal").textContent=fa(needs.filter(n=>n.priority==="urgent").length);
 $("#localTotal").textContent=fa(needs.filter(n=>n.city==="کرمان").length);$("#interestTotal").textContent=fa(joined.size);
 window.CrisisUI?.refreshIcons();
}
function details(code){
 const n=needs.find(x=>x.code===code);if(!n)return;
 $("#detailsTitle").textContent=n.title;
 $("#detailsContent").innerHTML=`<div class="detail-grid">
 <div class="detail-cell"><span>کد نیاز</span><strong dir="ltr">${esc(n.code)}</strong></div><div class="detail-cell"><span>نوع تخصص</span><strong>${esc(n.type)}</strong></div>
 <div class="detail-cell"><span>شهر و منطقه</span><strong>${esc(n.city)}، ${esc(n.area)}</strong></div><div class="detail-cell"><span>اولویت</span><strong>${priorityText[n.priority]}</strong></div>
 <div class="detail-cell"><span>تعداد داوطلب موردنیاز</span><strong>${fa(n.count)} نفر</strong></div><div class="detail-cell"><span>امتیاز تطبیق</span><strong>${fa(n.match)}٪</strong></div>
 </div><p>${esc(n.desc)}</p><p class="details-note">اعلام آمادگی به معنی تخصیص قطعی به مأموریت نیست. مسئول مربوط پس از بررسی ظرفیت و شرایط، هماهنگی نهایی را انجام می‌دهد.</p>`;
 $("#needDetails").showModal();window.CrisisUI?.refreshIcons();
}
$("#needSearch").addEventListener("input",render);["cityFilter","skillFilter","priorityFilter","statusFilter"].forEach(id=>$("#"+id).addEventListener("change",render));
$("#needCards").addEventListener("click",e=>{
 const detail=e.target.closest("[data-details]");if(detail){details(detail.dataset.details);return;}
 const interest=e.target.closest("[data-interest]");if(interest){const code=interest.dataset.interest;if(joined.has(code))joined.delete(code);else joined.add(code);render();}
});
$("#closeDetails").addEventListener("click",()=>$("#needDetails").close());
$("#needDetails").addEventListener("click",e=>{if(e.target===$("#needDetails"))$("#needDetails").close();});
render();
})();