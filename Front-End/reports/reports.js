/* گزارش‌های نمونه؛ منطق تجمیع در این فایل موقت است و بعداً به کوئری‌های پایگاه داده منتقل می‌شود. */
const reportData = {
 needs:[
  {title:"آب آشامیدنی",region:"منطقه شمالی کرمان",remaining:320,unit:"کارتن",priority:"high",priorityLabel:"زیاد"},
  {title:"چادر امدادی",region:"بخش مرکزی",remaining:85,unit:"عدد",priority:"high",priorityLabel:"زیاد"},
  {title:"پتو",region:"منطقه جنوبی",remaining:140,unit:"عدد",priority:"medium",priorityLabel:"متوسط"},
  {title:"بسته بهداشتی",region:"منطقه شرقی",remaining:65,unit:"بسته",priority:"medium",priorityLabel:"متوسط"},
  {title:"چراغ قوه",region:"منطقه غربی",remaining:18,unit:"عدد",priority:"low",priorityLabel:"کم"}
 ],
 volunteers:[
  {name:"مریم احمدی",activities:18,hours:72,city:"کرج",skill:"پرستاری"},
  {name:"علی رضایی",activities:15,hours:61,city:"تهران",skill:"امداد و نجات"},
  {name:"امیر جعفری",activities:12,hours:54,city:"رشت",skill:"جست‌وجو و نجات"},
  {name:"نگار حسینی",activities:9,hours:36,city:"کرمان",skill:"کمک‌های اولیه"},
  {name:"رضا اکبری",activities:7,hours:28,city:"مشهد",skill:"تدارکات"}
 ],
 consumption:[
  {name:"آب معدنی",value:420,unit:"کارتن"},
  {name:"پتو",value:280,unit:"عدد"},
  {name:"بسته غذایی",value:235,unit:"بسته"},
  {name:"ماسک",value:190,unit:"بسته"},
  {name:"چادر",value:48,unit:"عدد"}
 ],
 lowStock:[
  {name:"آب معدنی",warehouse:"انبار مرکزی تهران",quantity:85,threshold:100,unit:"کارتن"},
  {name:"جعبه کمک‌های اولیه",warehouse:"انبار مرکزی تهران",quantity:18,threshold:25,unit:"بسته"},
  {name:"چراغ قوه",warehouse:"انبار منطقه‌ای کرمان",quantity:12,threshold:20,unit:"عدد"},
  {name:"آب معدنی",warehouse:"انبار منطقه‌ای کرمان",quantity:35,threshold:80,unit:"کارتن"},
  {name:"سرم شست‌وشو",warehouse:"انبار پشتیبانی مشهد",quantity:9,threshold:20,unit:"عدد"},
  {name:"مواد ضدعفونی",warehouse:"انبار پشتیبانی مشهد",quantity:28,threshold:30,unit:"بطری"}
 ],
 regions:[
  {name:"شمال کرمان",needs:24,score:96},
  {name:"جنوب کرمان",needs:19,score:82},
  {name:"بخش مرکزی",needs:16,score:71},
  {name:"منطقه شرقی",needs:12,score:58},
  {name:"منطقه غربی",needs:8,score:39}
 ]
};
const $=id=>document.getElementById(id);
const fa=n=>Number(n).toLocaleString("fa-IR");
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
let currentReport="";

function renderNeeds(){
 const rows=reportData.needs;
 $("uncoveredTotal").textContent=fa(rows.length);
 $("uncoveredQuantity").textContent=fa(rows.reduce((s,n)=>s+n.remaining,0))+" واحد";
 $("uncoveredTable").innerHTML=rows.slice(0,4).map(n=>`<tr><td>${safe(n.title)}</td><td>${safe(n.region)}</td><td class="low-value">${fa(n.remaining)} ${safe(n.unit)}</td><td><span class="priority ${n.priority}">${n.priorityLabel}</span></td></tr>`).join("");
}
function renderVolunteers(){
 const rows=reportData.volunteers.slice().sort((a,b)=>b.activities-a.activities),top=rows[0];
 $("activeVolunteerTotal").textContent=fa(rows.length);
 $("topVolunteer").innerHTML=`<div class="rank-medal"><i data-lucide="trophy"></i></div><div class="top-volunteer-info"><strong>${safe(top.name)}</strong><span>${safe(top.city)} · ${safe(top.skill)}</span></div><div class="top-volunteer-score"><strong>${fa(top.activities)}</strong><span>فعالیت ثبت‌شده</span></div>`;
 $("volunteerMetrics").innerHTML=`<div class="volunteer-metric"><strong>${fa(top.hours)}</strong><span>ساعت فعالیت</span></div><div class="volunteer-metric"><strong>${fa(top.activities)}</strong><span>تعداد فعالیت</span></div><div class="volunteer-metric"><strong>${fa(rows.length)}</strong><span>داوطلب فعال</span></div>`;
 $("volunteerTable").innerHTML=rows.slice(0,4).map((v,i)=>`<tr><td>${i===0?"🏆 ":""}${safe(v.name)}</td><td>${fa(v.activities)}</td><td>${fa(v.hours)}</td></tr>`).join("");
}
function renderConsumption(){
 const rows=reportData.consumption,max=Math.max(...rows.map(r=>r.value));
 $("resourceConsumedTotal").textContent=fa(rows.reduce((s,r)=>s+r.value,0));
 $("consumptionTotalLabel").textContent=fa(rows.reduce((s,r)=>s+r.value,0))+" واحد";
 $("consumptionChart").innerHTML=rows.map(r=>{const width=Math.round(r.value/max*100);return `<div class="bar-row"><span class="bar-label">${safe(r.name)}</span><div class="bar-track"><div class="bar-fill" style="width:${width}%;--bar-width:${width}%"></div></div><strong class="bar-value">${fa(r.value)}</strong></div>`}).join("");
}
function renderLowStock(){
 $("lowStockTotal").textContent=fa(reportData.lowStock.length);
 $("lowStockTable").innerHTML=reportData.lowStock.slice(0,5).map(r=>`<tr><td>${safe(r.name)}</td><td>${safe(r.warehouse.replace("انبار ",""))}</td><td class="low-value">${fa(r.quantity)} ${safe(r.unit)}</td><td>${fa(r.threshold)}</td></tr>`).join("");
}
function renderRegions(){
 const rows=reportData.regions,max=Math.max(...rows.map(r=>r.score));
 $("criticalRegionTotal").textContent=fa(rows.filter(r=>r.score>=70).length);
 $("regionRanking").innerHTML=rows.map(r=>`<div class="region-row"><span class="region-name">${safe(r.name)}</span><div class="region-track"><div class="region-fill" style="width:${Math.round(r.score/max*100)}%"></div></div><strong class="region-score">${fa(r.needs)}</strong></div>`).join("");
}
function renderAll(){renderNeeds();renderVolunteers();renderConsumption();renderLowStock();renderRegions();if(window.lucide)lucide.createIcons()}
function tableHTML(headers,rows){return `<div class="mini-table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`}
function openReport(type){
 currentReport=type;let title="",content="";
 if(type==="uncovered"){title="گزارش نیازهای تأمین‌نشده";content=tableHTML(["عنوان نیاز","منطقه","مقدار باقی‌مانده","اولویت"],reportData.needs.map(n=>[safe(n.title),safe(n.region),`${fa(n.remaining)} ${safe(n.unit)}`,`<span class="priority ${n.priority}">${n.priorityLabel}</span>`]));}
 if(type==="volunteers"){title="رتبه‌بندی داوطلبان";content=tableHTML(["رتبه","نام داوطلب","شهر","تعداد فعالیت","ساعت فعالیت"],reportData.volunteers.slice().sort((a,b)=>b.activities-a.activities).map((v,i)=>[fa(i+1),safe(v.name),safe(v.city),fa(v.activities),fa(v.hours)]));}
 if(type==="consumption"){title="گزارش میزان مصرف منابع";content=tableHTML(["قلم","مقدار مصرف","واحد"],reportData.consumption.map(r=>[safe(r.name),fa(r.value),safe(r.unit)]));}
 if(type==="lowstock"){title="گزارش منابع دارای موجودی کم";content=tableHTML(["قلم","انبار","موجودی فعلی","حد هشدار","واحد"],reportData.lowStock.map(r=>[safe(r.name),safe(r.warehouse),`<span class="low-value">${fa(r.quantity)}</span>`,fa(r.threshold),safe(r.unit)]));}
 if(type==="regions"){title="گزارش مناطق با بیشترین نیاز";content=tableHTML(["منطقه","تعداد نیاز","امتیاز نیاز"],reportData.regions.map(r=>[safe(r.name),fa(r.needs),fa(r.score)]));}
 $("detailTitle").textContent=title;$("detailContent").innerHTML=content;$("detailModal").hidden=false;document.body.style.overflow="hidden";
 if(window.lucide)lucide.createIcons();
}
function closeReport(){$("detailModal").hidden=true;document.body.style.overflow=""}
function setupTheme(){if(localStorage.getItem("crisisred-theme")==="dark")document.body.classList.add("dark-theme");$("themeToggle").addEventListener("click",()=>{document.body.classList.toggle("dark-theme");localStorage.setItem("crisisred-theme",document.body.classList.contains("dark-theme")?"dark":"light")})}
function setupSidebar(){const side=$("sidebar"),back=$("sidebarBackdrop"),close=()=>{side.classList.remove("open");back.classList.remove("show")};$("sidebarToggle").addEventListener("click",()=>{side.classList.toggle("open");back.classList.toggle("show")});$("sidebarClose").addEventListener("click",close);back.addEventListener("click",close)}
document.addEventListener("DOMContentLoaded",()=>{
 renderAll();setupTheme();setupSidebar();
 document.querySelectorAll("[data-report]").forEach(btn=>btn.addEventListener("click",()=>openReport(btn.dataset.report)));
 $("closeDetail").addEventListener("click",closeReport);$("closeDetailFooter").addEventListener("click",closeReport);
 $("detailModal").addEventListener("click",e=>{if(e.target===$("detailModal"))closeReport()});
 $("printReport").addEventListener("click",()=>window.print());
 $("periodFilter").addEventListener("change",()=>{ /* فیلتر زمانی پس از اتصال تاریخ‌های واقعی به API اعمال می‌شود. */ });
 document.addEventListener("keydown",e=>{if(e.key==="Escape")closeReport()});
});
