/* داده‌های نمونه فرانت‌اند؛ در مرحله اتصال بک‌اند، این داده‌ها از API دریافت خواهند شد. */
let warehouses = [
 {id:1,name:"انبار مرکزی تهران",city:"تهران",address:"تهران، خیابان آزادی",items:8},
 {id:2,name:"انبار منطقه‌ای کرمان",city:"کرمان",address:"کرمان، بلوار جمهوری",items:6},
 {id:3,name:"انبار پشتیبانی مشهد",city:"مشهد",address:"مشهد، خیابان امام رضا",items:5}
];
let inventory = [
 {id:1,name:"آب معدنی",category:"مواد غذایی",warehouseId:1,quantity:85,threshold:100,unit:"کارتن",icon:"droplets"},
 {id:2,name:"پتو",category:"پوشاک و اقلام زیستی",warehouseId:1,quantity:240,threshold:80,unit:"عدد",icon:"bed"},
 {id:3,name:"جعبه کمک‌های اولیه",category:"تجهیزات امدادی",warehouseId:1,quantity:18,threshold:25,unit:"بسته",icon:"briefcase-medical"},
 {id:4,name:"کنسرو غذایی",category:"مواد غذایی",warehouseId:1,quantity:360,threshold:100,unit:"عدد",icon:"utensils"},
 {id:5,name:"چراغ قوه",category:"تجهیزات امدادی",warehouseId:2,quantity:12,threshold:20,unit:"عدد",icon:"flashlight"},
 {id:6,name:"ماسک بهداشتی",category:"بهداشتی",warehouseId:2,quantity:450,threshold:150,unit:"بسته",icon:"shield-check"},
 {id:7,name:"آب معدنی",category:"مواد غذایی",warehouseId:2,quantity:35,threshold:80,unit:"کارتن",icon:"droplets"},
 {id:8,name:"چادر امدادی",category:"پوشاک و اقلام زیستی",warehouseId:2,quantity:42,threshold:15,unit:"عدد",icon:"tent"},
 {id:9,name:"سرم شست‌وشو",category:"دارویی",warehouseId:3,quantity:9,threshold:20,unit:"عدد",icon:"flask-conical"},
 {id:10,name:"پتو",category:"پوشاک و اقلام زیستی",warehouseId:3,quantity:115,threshold:50,unit:"عدد",icon:"bed"},
 {id:11,name:"مواد ضدعفونی",category:"بهداشتی",warehouseId:3,quantity:28,threshold:30,unit:"بطری",icon:"spray-can"},
 {id:12,name:"کنسرو غذایی",category:"مواد غذایی",warehouseId:3,quantity:190,threshold:100,unit:"عدد",icon:"utensils"}
];
let donors = [
 {id:1,name:"مؤسسه مهرآفرین",phone:"021 8877 1234",type:"مجموعه / سازمان",notes:""},
 {id:2,name:"علی رضایی",phone:"0912 345 6789",type:"شخص حقیقی",notes:""},
 {id:3,name:"شرکت امید فردا",phone:"021 4455 6677",type:"مجموعه / سازمان",notes:""},
 {id:4,name:"مریم احمدی",phone:"0912 456 7890",type:"شخص حقیقی",notes:""}
];
let donations = [
 {id:1,donorId:1,item:"پتو",quantity:120,unit:"عدد",warehouseId:1,date:"۱۴۰۵/۰۹/۰۷"},
 {id:2,donorId:2,item:"آب معدنی",quantity:40,unit:"کارتن",warehouseId:2,date:"۱۴۰۵/۰۹/۰۶"},
 {id:3,donorId:3,item:"جعبه کمک‌های اولیه",quantity:25,unit:"بسته",warehouseId:1,date:"۱۴۰۵/۰۹/۰۵"},
 {id:4,donorId:4,item:"ماسک بهداشتی",quantity:100,unit:"بسته",warehouseId:3,date:"۱۴۰۵/۰۹/۰۳"}
];
const $=id=>document.getElementById(id);
const fa=n=>Number(n).toLocaleString("fa-IR");
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const warehouseById=id=>warehouses.find(w=>w.id===Number(id));
const donorById=id=>donors.find(d=>d.id===Number(id));
function icons(){if(window.lucide)lucide.createIcons()}
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600)}
function updateStats(){
 $("totalItems").textContent=fa(inventory.reduce((sum,i)=>sum+i.quantity,0));
 $("warehouseCount").textContent=fa(warehouses.length);
 $("lowStockCount").textContent=fa(inventory.filter(i=>i.quantity<=i.threshold).length);
 $("donationCount").textContent=fa(donations.length);
}
function renderWarehouseCards(){
 const selected=$("warehouseFilter").value;
 $("warehouseCards").innerHTML=warehouses.map(w=>{
  const items=inventory.filter(i=>i.warehouseId===w.id);
  const total=items.reduce((s,i)=>s+i.quantity,0);
  return `<article class="warehouse-card ${selected==w.id?"selected":""}" data-warehouse-card="${w.id}" tabindex="0" role="button" aria-label="نمایش موجودی ${safe(w.name)}"><div class="warehouse-icon"><i data-lucide="warehouse"></i></div><div class="warehouse-meta"><strong>${safe(w.name)}</strong><span>${safe(w.city)} · ${fa(items.length)} نوع قلم</span></div><div class="warehouse-numbers"><strong>${fa(total)}</strong><small>مجموع موجودی</small></div></article>`;
 }).join("");
 icons();
}
function renderInventory(){
 const q=$("itemSearch").value.trim().toLocaleLowerCase("fa"),category=$("categoryFilter").value,stock=$("stockFilter").value,warehouse=$("warehouseFilter").value;
 const rows=inventory.filter(i=>{
  const w=warehouseById(i.warehouseId);
  return (!q||`${i.name} ${i.category} ${w?.name||""}`.toLocaleLowerCase("fa").includes(q)) &&
   (category==="all"||i.category===category) &&
   (stock==="all"||(stock==="low"?i.quantity<=i.threshold:i.quantity>i.threshold)) &&
   (warehouse==="all"||i.warehouseId===Number(warehouse));
 });
 $("inventoryTable").innerHTML=rows.map(i=>{
  const w=warehouseById(i.warehouseId),low=i.quantity<=i.threshold,percent=Math.min(100,Math.round(i.quantity/Math.max(i.threshold*2,1)*100));
  return `<tr><td><div class="item-name"><span class="item-icon"><i data-lucide="${safe(i.icon)}"></i></span>${safe(i.name)}</div></td><td>${safe(i.category)}</td><td>${safe(w?.name||"—")}</td><td><div class="stock-cell"><strong>${fa(i.quantity)} ${safe(i.unit)}</strong><div class="stock-line"><span class="${low?"low":""}" style="width:${percent}%"></span></div></div></td><td>${fa(i.threshold)} ${safe(i.unit)}</td><td><span class="stock-status ${low?"low":"normal"}">${low?"کم‌موجود":"موجودی کافی"}</span></td></tr>`;
 }).join("");
 $("inventoryEmpty").hidden=rows.length>0;
 $("inventoryCount").textContent=`${fa(rows.length)} قلم`;
 $("inventorySummary").textContent=`نمایش ${fa(rows.length)} قلم از ${fa(inventory.length)} قلم ثبت‌شده`;
 icons();
}
function renderDonations(){
 $("donationList").innerHTML=donations.slice().reverse().slice(0,5).map(d=>{
  const donor=donorById(d.donorId),w=warehouseById(d.warehouseId);
  return `<div class="donation-row"><div class="donation-icon"><i data-lucide="hand-heart"></i></div><div class="donation-info"><strong>${safe(d.item)}</strong><span>از طرف ${safe(donor?.name||"اهداکننده")} · ${safe(w?.name||"")}</span></div><div class="donation-quantity">${fa(d.quantity)} ${safe(d.unit)}</div></div>`;
 }).join("")||'<div class="empty-state">هنوز کمکی ثبت نشده است.</div>';
}
function renderDonors(){
 $("donorList").innerHTML=donors.map(d=>`<div class="donor-row"><div class="donor-avatar">${safe(d.name.trim()[0]||"؟")}</div><div class="donor-info"><strong>${safe(d.name)}</strong><span>${safe(d.phone)}</span></div><small class="donor-kind">${safe(d.type)}</small></div>`).join("");
}
function populateSelects(){
 $("warehouseFilter").innerHTML='<option value="all">همه انبارها</option>'+warehouses.map(w=>`<option value="${w.id}">${safe(w.name)}</option>`).join("");
 $("categoryFilter").innerHTML='<option value="all">همه دسته‌ها</option>'+[...new Set(inventory.map(i=>i.category))].map(c=>`<option>${safe(c)}</option>`).join("");
 $("donationWarehouse").innerHTML=warehouses.map(w=>`<option value="${w.id}">${safe(w.name)}</option>`).join("");
 $("donationDonor").innerHTML=donors.map(d=>`<option value="${d.id}">${safe(d.name)}</option>`).join("");
}
function refresh(){updateStats();renderWarehouseCards();renderInventory();renderDonations();renderDonors();populateSelects()}
function openModal(id){$(id).hidden=false;document.body.style.overflow="hidden";icons()}
function closeModals(){document.querySelectorAll(".modal-overlay").forEach(m=>m.hidden=true);document.body.style.overflow=""}
function setupSidebar(){
 const side=$("sidebar"),back=$("sidebarBackdrop"),close=()=>{side.classList.remove("open");back.classList.remove("show")};
 $("sidebarToggle").addEventListener("click",()=>{side.classList.toggle("open");back.classList.toggle("show")});
 $("sidebarClose").addEventListener("click",close);back.addEventListener("click",close);
}
function setupTheme(){
 if(localStorage.getItem("crisisred-theme")==="dark")document.body.classList.add("dark-theme");
 $("themeToggle").addEventListener("click",()=>{document.body.classList.toggle("dark-theme");localStorage.setItem("crisisred-theme",document.body.classList.contains("dark-theme")?"dark":"light")});
}
function registerDonation(event){
 event.preventDefault();$("donationError").textContent="";
 const donorId=Number($("donationDonor").value),warehouseId=Number($("donationWarehouse").value),item=$("donationItem").value.trim(),quantity=Number($("donationQuantity").value),unit=$("donationUnit").value,category=$("donationCategory").value;
 if(!donorById(donorId)||!warehouseById(warehouseId)||!item||!category||!Number.isInteger(quantity)||quantity<=0){$("donationError").textContent="لطفاً همه فیلدهای ضروری را به‌درستی تکمیل کنید.";return}
 const existing=inventory.find(i=>i.name.toLocaleLowerCase("fa")===item.toLocaleLowerCase("fa")&&i.warehouseId===warehouseId);
 if(existing){existing.quantity+=quantity}else{inventory.push({id:Math.max(0,...inventory.map(i=>i.id))+1,name:item,category,warehouseId,quantity,threshold:Math.max(5,Math.ceil(quantity*.2)),unit,icon:"package"})}
 donations.push({id:Math.max(0,...donations.map(d=>d.id))+1,donorId,item,quantity,unit,warehouseId,date:new Intl.DateTimeFormat("fa-IR").format(new Date())});
 $("donationForm").reset();closeModals();refresh();toast("کمک اهدایی با موفقیت ثبت شد.");
}
function registerDonor(event){
 event.preventDefault();$("donorError").textContent="";
 const name=$("donorName").value.trim(),phone=$("donorPhone").value.trim(),type=$("donorType").value;
 if(!name||!/^(\+98|0)?9\d{9}$/.test(phone.replace(/[\s-]/g,""))){$("donorError").textContent="نام و شماره تماس معتبر را وارد کنید.";return}
 if(donors.some(d=>d.phone.replace(/\s/g,"")===phone.replace(/\s/g,""))){$("donorError").textContent="این شماره تماس قبلاً ثبت شده است.";return}
 donors.push({id:Math.max(0,...donors.map(d=>d.id))+1,name,phone,type,notes:$("donorNotes").value.trim()});
 $("donorForm").reset();closeModals();refresh();toast("اهداکننده جدید ثبت شد.");
}
document.addEventListener("DOMContentLoaded",()=>{
 populateSelects();refresh();setupSidebar();setupTheme();
 ["itemSearch","categoryFilter","stockFilter"].forEach(id=>$(id).addEventListener(id==="itemSearch"?"input":"change",renderInventory));
 $("warehouseFilter").addEventListener("change",()=>{renderWarehouseCards();renderInventory()});
 $("warehouseCards").addEventListener("click",e=>{const card=e.target.closest("[data-warehouse-card]");if(card){$("warehouseFilter").value=card.dataset.warehouseCard;renderWarehouseCards();renderInventory()}});
 $("warehouseCards").addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-warehouse-card]")){e.preventDefault();e.target.click()}});
 $("addDonationBtn").addEventListener("click",()=>openModal("donationModal"));
 $("addDonorBtn").addEventListener("click",()=>openModal("donorModal"));
 document.querySelectorAll("[data-close-modal]").forEach(b=>b.addEventListener("click",closeModals));
 document.querySelectorAll(".modal-overlay").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModals()}));
 $("donationForm").addEventListener("submit",registerDonation);$("donorForm").addEventListener("submit",registerDonor);
 $("showAllDonations").addEventListener("click",()=>toast("در نسخه فعلی، چهار کمک اخیر نمایش داده می‌شود."));
 document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModals()});
});
