(() => {
"use strict";
const $ = selector => document.querySelector(selector);
const fa = value => new Intl.NumberFormat("fa-IR").format(value);
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

// Mock data only. In production, reporter identity and records must come from the authenticated API.
const currentReporterId = "REPORTER-DEMO-01";
const myRegions = [
  {code:"REG-002",name:"آق‌قلا"},
  {code:"REG-003",name:"گمیشان"}
];

// Need attributes: code, type, priority, region and reporter.
let needs = [
  {code:"N-001",type:"آب آشامیدنی",region:"REG-002",priority:"urgent",reporter:currentReporterId},
  {code:"N-002",type:"غذا",region:"REG-002",priority:"high",reporter:currentReporterId},
  {code:"N-003",type:"تیم پزشکی",region:"REG-003",priority:"urgent",reporter:currentReporterId},
  {code:"N-004",type:"چادر و اسکان",region:"REG-003",priority:"normal",reporter:currentReporterId},
  {code:"N-005",type:"دارو",region:"REG-002",priority:"high",reporter:currentReporterId}
];

// Allocation relationship attributes: amount, start, end and status.
let allocations = [
  {id:"AS-001",needCode:"N-001",amount:250,start:"2026-11-08",end:"",status:"in_progress"},
  {id:"AS-002",needCode:"N-002",amount:300,start:"2026-11-09",end:"2026-11-14",status:"completed"},
  {id:"AS-003",needCode:"N-003",amount:2,start:"2026-11-07",end:"2026-11-10",status:"completed"},
  {id:"AS-004",needCode:"N-004",amount:40,start:"2026-11-10",end:"",status:"in_progress"}
];

const regionName = code => myRegions.find(r => r.code === code)?.name || "—";
const priorityText = {urgent:"فوری",high:"زیاد",normal:"عادی"};
const allocationStatusText = {pending:"در انتظار",in_progress:"در حال انجام",completed:"تکمیل‌شده"};
const coverageText = {pending:"بدون تخصیص / در انتظار تأمین",progress:"در حال تأمین",covered:"تأمین‌شده"};
const coverageClass = {pending:"coverage-pending",progress:"coverage-progress",covered:"coverage-covered"};
const date = value => value ? new Intl.DateTimeFormat("fa-IR").format(new Date(`${value}T12:00:00`)) : "—";

// تم و منوی کشویی در assets/js/layout.js مدیریت می‌شوند.

// Coverage is derived from linked allocations; Need has no standalone status field.
function coverageOf(need) {
  const related = allocations.filter(a => a.needCode === need.code);
  if (!related.length) return "pending";
  if (related.every(a => a.status === "completed")) return "covered";
  return "progress";
}

function render() {
  const owned = needs.filter(n => n.reporter === currentReporterId);
  const query = $("#needSearch").value.trim().toLocaleLowerCase("fa");
  const region = $("#needRegionFilter").value;
  const type = $("#needTypeFilter").value;
  const status = $("#needStatusFilter").value;
  const filtered = owned.filter(n =>
    (!query || `${n.code} ${n.type}`.toLocaleLowerCase("fa").includes(query)) &&
    (!region || n.region === region) &&
    (!type || n.type === type) &&
    (!status || coverageOf(n) === status)
  );

  $("#needRows").innerHTML = filtered.map(n => {
    const coverage = coverageOf(n);
    return `<tr>
      <td><span class="need-code">${esc(n.code)}</span></td>
      <td><span class="need-type">${esc(n.type)}</span></td>
      <td>${esc(regionName(n.region))}</td>
      <td><span class="priority priority-${n.priority}">${priorityText[n.priority]}</span></td>
      <td><span class="coverage-status ${coverageClass[coverage]}">${coverageText[coverage]}</span></td>
      <td><div class="row-actions"><button class="table-action" type="button" data-act="details" data-code="${esc(n.code)}">جزئیات</button></div></td>
    </tr>`;
  }).join("");

  $("#needEmpty").hidden = filtered.length > 0;
  $("#needResultCount").textContent = `${fa(filtered.length)} نیاز`;
  $("#allNeeds").textContent = fa(owned.length);
  $("#pendingNeeds").textContent = fa(owned.filter(n => coverageOf(n) === "pending").length);
  $("#progressNeeds").textContent = fa(owned.filter(n => coverageOf(n) === "progress").length);
  $("#coveredNeeds").textContent = fa(owned.filter(n => coverageOf(n) === "covered").length);
}

function fillRegions() {
  const options = myRegions.map(r => `<option value="${esc(r.code)}">${esc(r.name)}</option>`).join("");
  $("#needRegion").insertAdjacentHTML("beforeend", options);
  $("#needRegionFilter").insertAdjacentHTML("beforeend", options);
}

function openCreateForm() {
  $("#needForm").reset();
  $("#needMessage").textContent = "";
  $("#needDialog").showModal();
}
$("#openNeedCreate").addEventListener("click", openCreateForm);
$("#closeNeedDialog").addEventListener("click", () => $("#needDialog").close());
$("#cancelNeed").addEventListener("click", () => $("#needDialog").close());

$("#needForm").addEventListener("submit", event => {
  event.preventDefault();
  const code = $("#needCode").value.trim();
  if (needs.some(n => n.code.toLocaleLowerCase() === code.toLocaleLowerCase())) {
    $("#needMessage").textContent = "این کد نیاز قبلاً ثبت شده است.";
    return;
  }
  needs.unshift({
    code,
    type:$("#needType").value,
    region:$("#needRegion").value,
    priority:$("#needPriority").value,
    reporter:currentReporterId
  });
  $("#needDialog").close();
  render();
});

function showDetails(need) {
  const related = allocations.filter(a => a.needCode === need.code);
  const coverage = coverageOf(need);
  const allocationRows = related.length
    ? `<table class="allocation-table"><thead><tr><th>کد تخصیص</th><th>مقدار</th><th>شروع</th><th>پایان</th><th>وضعیت تخصیص</th></tr></thead><tbody>
      ${related.map(a => `<tr><td dir="ltr">${esc(a.id)}</td><td>${fa(a.amount)}</td><td>${date(a.start)}</td><td>${date(a.end)}</td><td>${allocationStatusText[a.status] || "—"}</td></tr>`).join("")}
      </tbody></table>`
    : `<p class="details-note">برای این نیاز هنوز تخصیصی ثبت نشده است.</p>`;

  $("#needDetailsContent").innerHTML = `
    <div class="details-grid">
      <div class="detail-cell"><span>کد نیاز</span><strong dir="ltr">${esc(need.code)}</strong></div>
      <div class="detail-cell"><span>نوع نیاز</span><strong>${esc(need.type)}</strong></div>
      <div class="detail-cell"><span>منطقه</span><strong>${esc(regionName(need.region))}</strong></div>
      <div class="detail-cell"><span>اولویت</span><strong>${priorityText[need.priority]}</strong></div>
      <div class="detail-cell"><span>وضعیت پوشش</span><strong>${coverageText[coverage]}</strong></div>
      <div class="detail-cell"><span>تعداد تخصیص‌ها</span><strong>${fa(related.length)}</strong></div>
    </div>
    <section class="details-section"><h3>تخصیص‌های مرتبط</h3>${allocationRows}
      <p class="details-note">مقدار، تاریخ شروع، تاریخ پایان و وضعیت، ویژگی‌های رابطه تخصیص هستند؛ گزارش‌دهنده آن‌ها را در فرم ثبت نیاز وارد یا ویرایش نمی‌کند.</p>
    </section>`;
  $("#needDetails").showModal();
}

$("#needRows").addEventListener("click", event => {
  const button = event.target.closest('button[data-act="details"]');
  if (!button) return;
  const need = needs.find(n => n.code === button.dataset.code && n.reporter === currentReporterId);
  if (need) showDetails(need);
});
$("#closeNeedDetails").addEventListener("click", () => $("#needDetails").close());

["#needSearch","#needRegionFilter","#needTypeFilter","#needStatusFilter"].forEach(selector => {
  $(selector).addEventListener(selector === "#needSearch" ? "input" : "change", render);
});


fillRegions();
render();
})();