/* داده‌های نمونه؛ پس از آماده‌شدن API، این آرایه با پاسخ سرور جایگزین می‌شود. */
const volunteers = [
    {id:1, firstName:"علی", lastName:"رضایی", phone:"0912 345 6789", city:"تهران", skills:["کمک‌های اولیه","امداد و نجات"], experience:4, status:"available", age:29, email:"ali.rezaei@example.com", activityArea:"منطقه شمالی", joinedAt:"۱۴۰۱/۰۵/۱۲", notes:"دارای گواهی کمک‌های اولیه و سابقه حضور در عملیات امدادی."},
    {id:2, firstName:"مریم", lastName:"احمدی", phone:"0912 456 7890", city:"کرج", skills:["پرستاری","مراقبت پزشکی"], experience:6, status:"busy", age:32, email:"maryam.ahmadi@example.com", activityArea:"منطقه مرکزی", joinedAt:"۱۳۹۹/۰۹/۲۰", notes:"پرستار؛ در حال حاضر عضو یک تیم عملیاتی است."},
    {id:3, firstName:"حسین", lastName:"محمدی", phone:"0913 234 5678", city:"کرمان", skills:["رانندگی","امداد و نجات"], experience:3, status:"available", age:27, email:"hossein.mohammadi@example.com", activityArea:"کرمان و اطراف", joinedAt:"۱۴۰۲/۰۲/۰۸", notes:"دارای گواهینامه پایه دوم و آشنا با مسیرهای منطقه."},
    {id:4, firstName:"زهرا", lastName:"کریمی", phone:"0912 567 8901", city:"تهران", skills:["روان‌شناسی","حمایت روانی"], experience:2, status:"inactive", age:26, email:"zahra.karimi@example.com", activityArea:"تهران", joinedAt:"۱۴۰۲/۱۱/۰۳", notes:"آمادگی همکاری در حوزه حمایت روانی پس از بحران."},
    {id:5, firstName:"رضا", lastName:"اکبری", phone:"0915 123 4567", city:"مشهد", skills:["تدارکات","مدیریت انبار"], experience:5, status:"available", age:35, email:"reza.akbari@example.com", activityArea:"مشهد", joinedAt:"۱۴۰۰/۰۳/۱۷", notes:"دارای تجربه در تهیه، نگهداری و توزیع اقلام امدادی."},
    {id:6, firstName:"نگار", lastName:"حسینی", phone:"0913 678 9012", city:"کرمان", skills:["کمک‌های اولیه","آموزش"], experience:1, status:"busy", age:23, email:"negar.hosseini@example.com", activityArea:"جنوب استان کرمان", joinedAt:"۱۴۰۳/۰۱/۲۵", notes:"علاقه‌مند به آموزش همگانی و فعالیت‌های داوطلبانه."},
    {id:7, firstName:"امیر", lastName:"جعفری", phone:"0911 234 5678", city:"رشت", skills:["امداد و نجات","رانندگی"], experience:7, status:"available", age:38, email:"amir.jafari@example.com", activityArea:"رشت و مناطق اطراف", joinedAt:"۱۳۹۸/۰۶/۰۱", notes:"سابقه طولانی در عملیات جست‌وجو و نجات."},
    {id:8, firstName:"فاطمه", lastName:"موسوی", phone:"0912 789 0123", city:"کرج", skills:["آشپزی","تدارکات"], experience:2, status:"available", age:25, email:"fatemeh.mousavi@example.com", activityArea:"کرج", joinedAt:"۱۴۰۲/۰۷/۱۴", notes:"آماده همکاری در پشتیبانی و تهیه غذای تیم‌های امدادی."}
];

const statusLabels = {available:"آماده فعالیت", busy:"در حال مأموریت", inactive:"غیرفعال"};
const $ = id => document.getElementById(id);
const toPersian = value => Number(value).toLocaleString("fa-IR");
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[ch]));
const fullName = v => `${v.firstName} ${v.lastName}`;
const initials = v => `${v.firstName[0] || ""}${v.lastName[0] || ""}`;

function refreshIcons(){ if(window.lucide) lucide.createIcons(); }

function initializeFilters(){
    const cities = [...new Set(volunteers.map(v=>v.city))].sort((a,b)=>a.localeCompare(b,"fa"));
    const skills = [...new Set(volunteers.flatMap(v=>v.skills))].sort((a,b)=>a.localeCompare(b,"fa"));
    $("cityFilter").innerHTML = '<option value="all">همه شهرها</option>' + cities.map(c=>`<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join("");
    $("skillFilter").innerHTML = '<option value="all">همه مهارت‌ها</option>' + skills.map(s=>`<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join("");
}

function updateStatistics(){
    $("totalVolunteers").textContent = toPersian(volunteers.length);
    $("availableVolunteers").textContent = toPersian(volunteers.filter(v=>v.status==="available").length);
    $("busyVolunteers").textContent = toPersian(volunteers.filter(v=>v.status==="busy").length);
    $("activeCities").textContent = toPersian(new Set(volunteers.map(v=>v.city)).size);
}

function getFilteredVolunteers(){
    const query = $("searchInput").value.trim().toLocaleLowerCase("fa");
    const city = $("cityFilter").value, skill = $("skillFilter").value, status = $("statusFilter").value;
    return volunteers.filter(v=>{
        const text = `${fullName(v)} ${v.phone} ${v.city} ${v.skills.join(" ")}`.toLocaleLowerCase("fa");
        return (!query || text.includes(query)) &&
            (city==="all" || v.city===city) &&
            (skill==="all" || v.skills.includes(skill)) &&
            (status==="all" || v.status===status);
    });
}

function renderTable(){
    const filtered = getFilteredVolunteers();
    $("volunteersTable").innerHTML = filtered.map(v=>`
        <tr>
            <td><div class="volunteer-cell"><div class="person-avatar">${escapeHTML(initials(v))}</div><div class="person-info"><strong>${escapeHTML(fullName(v))}</strong><span>${escapeHTML(v.phone)}</span></div></div></td>
            <td>${escapeHTML(v.city)}</td>
            <td><div class="skill-list">${v.skills.map(s=>`<span class="skill-chip">${escapeHTML(s)}</span>`).join("")}</div></td>
            <td>${toPersian(v.experience)} سال</td>
            <td><span class="status-pill ${v.status}">${statusLabels[v.status]}</span></td>
            <td><button class="details-button" type="button" data-volunteer-id="${v.id}"><i data-lucide="eye"></i> مشاهده جزئیات</button></td>
        </tr>`).join("");
    $("emptyState").hidden = filtered.length !== 0;
    $("resultCount").textContent = `${toPersian(filtered.length)} داوطلب`;
    $("tableSummary").textContent = `نمایش ${toPersian(filtered.length)} مورد از ${toPersian(volunteers.length)} داوطلب`;
    refreshIcons();
}

function openDetails(id){
    const v = volunteers.find(item=>item.id===Number(id));
    if(!v) return;
    $("modalName").textContent = fullName(v);
    $("modalBody").innerHTML = `
        <div class="modal-profile"><div class="person-avatar">${escapeHTML(initials(v))}</div><div><strong>${escapeHTML(fullName(v))}</strong><span>${escapeHTML(v.city)} · ${statusLabels[v.status]}</span></div></div>
        <div class="detail-grid">
            <div class="detail-item"><span>شماره تماس</span><strong dir="ltr">${escapeHTML(v.phone)}</strong></div>
            <div class="detail-item"><span>ایمیل</span><strong dir="ltr">${escapeHTML(v.email)}</strong></div>
            <div class="detail-item"><span>سن</span><strong>${toPersian(v.age)} سال</strong></div>
            <div class="detail-item"><span>سابقه فعالیت</span><strong>${toPersian(v.experience)} سال</strong></div>
            <div class="detail-item"><span>شهر محل سکونت</span><strong>${escapeHTML(v.city)}</strong></div>
            <div class="detail-item"><span>محدوده فعالیت</span><strong>${escapeHTML(v.activityArea)}</strong></div>
            <div class="detail-item"><span>تاریخ عضویت</span><strong>${escapeHTML(v.joinedAt)}</strong></div>
            <div class="detail-item"><span>وضعیت فعلی</span><strong>${statusLabels[v.status]}</strong></div>
        </div>
        <div class="detail-section"><h3>مهارت‌ها</h3><div class="skill-list">${v.skills.map(s=>`<span class="skill-chip">${escapeHTML(s)}</span>`).join("")}</div></div>
        <div class="detail-section"><h3>توضیحات</h3><p style="font-size:11px;color:var(--text-secondary);line-height:2">${escapeHTML(v.notes)}</p></div>`;
    $("volunteerModal").hidden = false;
    document.body.style.overflow = "hidden";
    refreshIcons();
}
function closeDetails(){ $("volunteerModal").hidden=true; document.body.style.overflow=""; }

function setupTheme(){
    const saved = localStorage.getItem("crisisred-theme");
    if(saved==="dark") document.body.classList.add("dark-theme");
    $("themeToggle").addEventListener("click",()=>{
        document.body.classList.toggle("dark-theme");
        localStorage.setItem("crisisred-theme",document.body.classList.contains("dark-theme")?"dark":"light");
    });
}
function setupSidebar(){
    const sidebar=$("sidebar"), backdrop=$("sidebarBackdrop");
    const close=()=>{sidebar.classList.remove("open");backdrop.classList.remove("show");};
    $("sidebarToggle").addEventListener("click",()=>{sidebar.classList.toggle("open");backdrop.classList.toggle("show");});
    $("sidebarClose").addEventListener("click",close);
    backdrop.addEventListener("click",close);
}

document.addEventListener("DOMContentLoaded",()=>{
    initializeFilters(); updateStatistics(); renderTable(); setupTheme(); setupSidebar();
    ["searchInput","cityFilter","skillFilter","statusFilter"].forEach(id=>$(id).addEventListener(id==="searchInput"?"input":"change",renderTable));
    $("resetFilters").addEventListener("click",()=>{ $("searchInput").value="";$("cityFilter").value="all";$("skillFilter").value="all";$("statusFilter").value="all";renderTable();});
    $("volunteersTable").addEventListener("click",event=>{const button=event.target.closest("[data-volunteer-id]");if(button)openDetails(button.dataset.volunteerId);});
    $("closeModal").addEventListener("click",closeDetails);$("closeModalFooter").addEventListener("click",closeDetails);
    $("volunteerModal").addEventListener("click",event=>{if(event.target===$("volunteerModal"))closeDetails();});
    document.addEventListener("keydown",event=>{if(event.key==="Escape")closeDetails();});
});
