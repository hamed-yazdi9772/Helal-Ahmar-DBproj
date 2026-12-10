(() => {
"use strict";
const $ = s => document.querySelector(s);
const fa = n => new Intl.NumberFormat("fa-IR").format(n);
const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const teams = [
 {code:"TEAM-021",name:"تیم امداد و نجات کرمان",status:"active",description:"پاسخ‌گویی به حوادث شهری و جاده‌ای و انجام عملیات جست‌وجو و نجات.",members:8,joined:"۱۴۰۵/۰۷/۱۲",skills:["امداد و نجات","کمک‌های اولیه"],leader:"علی رضایی",people:[
  {name:"علی رضایی",role:"سرپرست تیم",skills:"امداد و نجات، مدیریت عملیات"},
  {name:"محمد زارعی",role:"عضو تیم",skills:"کمک‌های اولیه، امداد و نجات"},
  {name:"سارا احمدی",role:"عضو تیم",skills:"کمک‌های اولیه"},
  {name:"رضا کریمی",role:"عضو تیم",skills:"جست‌وجو و نجات"}
 ]},
 {code:"TEAM-018",name:"تیم پشتیبانی و لجستیک",status:"standby",description:"آماده‌سازی، نگهداری و توزیع تجهیزات و اقلام موردنیاز عملیات.",members:6,joined:"۱۴۰۵/۰۶/۲۸",skills:["پشتیبانی و لجستیک"],leader:"مهدی موسوی",people:[
  {name:"مهدی موسوی",role:"سرپرست تیم",skills:"مدیریت منابع، لجستیک"},
  {name:"محمد زارعی",role:"عضو تیم",skills:"پشتیبانی و لجستیک"},
  {name:"نگار محمدی",role:"عضو تیم",skills:"انبارداری"}
 ]},
 {code:"TEAM-014",name:"تیم ارتباطات و پشتیبانی",status:"active",description:"هماهنگی ارتباطات میدانی و انتقال اطلاعات میان تیم‌های عملیاتی.",members:5,joined:"۱۴۰۵/۰۵/۱۶",skills:["ارتباطات","پشتیبانی و لجستیک"],leader:"نیما جعفری",people:[
  {name:"نیما جعفری",role:"سرپرست تیم",skills:"ارتباطات رادیویی"},
  {name:"محمد زارعی",role:"عضو تیم",skills:"ارتباطات"}
 ]},
 {code:"TEAM-009",name:"تیم آموزش کمک‌های اولیه",status:"inactive",description:"برگزاری آموزش‌های مقدماتی و پشتیبانی آموزشی داوطلبان.",members:9,joined:"۱۴۰۵/۰۳/۰۹",skills:["کمک‌های اولیه"],leader:"مریم نوری",people:[
  {name:"مریم نوری",role:"سرپرست تیم",skills:"آموزش کمک‌های اولیه"},
  {name:"محمد زارعی",role:"عضو تیم",skills:"کمک‌های اولیه"}
 ]}
];
const statusText={active:"فعال",standby:"آماده‌باش",inactive:"غیرفعال"};
function render(){
 const q=$("#teamSearch").value.trim().toLocaleLowerCase("fa"), st=$("#teamStatus").value, skill=$("#teamSpecialty").value;
 const list=teams.filter(t=>(!q||`${t.name} ${t.code}`.toLocaleLowerCase("fa").includes(q))&&(!st||t.status===st)&&(!skill||t.skills.includes(skill)));
 $("#teamGrid").innerHTML=list.map(t=>`<article class="team-card">
  <div class="team-card-head"><div class="team-identity"><div class="team-symbol"><i data-lucide="users-round"></i></div><div class="team-name"><h3>${esc(t.name)}</h3><span class="team-code">${esc(t.code)}</span></div></div><span class="status-pill status-${t.status}">${statusText[t.status]}</span></div>
  <p class="team-description">${esc(t.description)}</p>
  <div class="team-meta"><span><i data-lucide="users"></i>${fa(t.members)} عضو</span><span><i data-lucide="shield-check"></i>سرپرست: ${esc(t.leader)}</span><span><i data-lucide="calendar-days"></i>عضویت از ${esc(t.joined)}</span></div>
  <div class="team-card-bottom"><div class="skill-list">${t.skills.map(s=>`<span class="skill-chip">${esc(s)}</span>`).join("")}</div><button class="btn btn-outline btn-small" type="button" data-details="${esc(t.code)}">مشاهده اعضا و تخصص‌ها <i data-lucide="arrow-left"></i></button></div>
 </article>`).join("");
 $("#teamEmpty").hidden=list.length>0; $("#teamResultCount").textContent=`${fa(list.length)} تیم`;
 $("#teamTotal").textContent=fa(teams.length); $("#teamActive").textContent=fa(teams.filter(t=>t.status==="active").length);
 $("#memberTotal").textContent=fa(teams.reduce((a,t)=>a+t.members,0)); $("#skillTotal").textContent=fa(3);
 window.CrisisUI?.refreshIcons();
}
function details(code){
 const t=teams.find(x=>x.code===code); if(!t)return;
 $("#teamDetailsTitle").textContent=t.name;
 $("#teamDetailsContent").innerHTML=`<div class="details-summary"><span class="status-pill status-${t.status}">${statusText[t.status]}</span><span class="muted small">${esc(t.code)} · ${fa(t.members)} عضو</span></div>
 <div class="skill-list modal-skills">${t.skills.map(s=>`<span class="skill-chip">${esc(s)}</span>`).join("")}</div>
 <div class="member-table-wrap"><table class="member-table"><thead><tr><th>نام عضو</th><th>سمت در تیم</th><th>تخصص‌ها</th></tr></thead><tbody>${t.people.map(p=>`<tr><td class="member-name">${esc(p.name)}</td><td><span class="member-role">${esc(p.role)}</span></td><td class="member-skills">${esc(p.skills)}</td></tr>`).join("")}</tbody></table></div>
 <p class="details-note">فهرست بالا داده نمایشی است و پس از اتصال سامانه، اعضا و تخصص‌های واقعی تیم نمایش داده می‌شوند.</p>`;
 $("#teamDetails").showModal(); window.CrisisUI?.refreshIcons();
}
$("#teamSearch").addEventListener("input",render); $("#teamStatus").addEventListener("change",render); $("#teamSpecialty").addEventListener("change",render);
$("#teamGrid").addEventListener("click",e=>{const b=e.target.closest("[data-details]");if(b)details(b.dataset.details);});
$("#closeTeamDetails").addEventListener("click",()=>$("#teamDetails").close());
$("#teamDetails").addEventListener("click",e=>{if(e.target===$("#teamDetails"))$("#teamDetails").close();});
render();
})();