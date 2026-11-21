(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const fa = number => new Intl.NumberFormat("fa-IR").format(number);
  const faDate = value => {
    if (!value) return "—";
    const date = new Date(`${value}T12:00:00`);
    return new Intl.DateTimeFormat("fa-IR").format(date);
  };
  const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  // Mock Data؛ فیلدهای اصلی با ویژگی‌های موجود در ERD هماهنگ‌اند.
  // regions نمایش رابطه «آسیب‌دیدن حادثه و منطقه» است، نه ویژگی مستقل حادثه.
  let incidents = [
    { code:"INC-001", name:"سیل استان گلستان", type:"سیل", severity:"بحرانی", start:"2026-03-18", end:"", regions:["آق‌قلا","گمیشان","گنبدکاووس"] },
    { code:"INC-002", name:"زلزله منطقه غرب", type:"زلزله", severity:"زیاد", start:"2026-02-11", end:"2026-02-15", regions:["سرپل‌ذهاب","قصر شیرین"] },
    { code:"INC-003", name:"آتش‌سوزی مراتع", type:"آتش‌سوزی", severity:"متوسط", start:"2026-04-02", end:"", regions:["جنگل‌های حاشیه شهر"] },
    { code:"INC-004", name:"رانش زمین جاده کوهستانی", type:"رانش زمین", severity:"کم", start:"2026-01-09", end:"2026-01-10", regions:["محور کوهستانی شمال"] }
  ];

  const severityClass = { "بحرانی":"critical", "زیاد":"high", "متوسط":"medium", "کم":"low" };
  const isActive = incident => !incident.end;
  const duration = incident => {
    const start = new Date(`${incident.start}T12:00:00`);
    const end = incident.end ? new Date(`${incident.end}T12:00:00`) : new Date();
    const days = Math.max(1, Math.ceil((end - start) / 86400000) + 1);
    return `${fa(days)} روز`;
  };

  // کد حادثه‌ای که در حال ویرایش است؛ null یعنی فرم در حالت ثبت جدید است.
  let editingCode = null;

  function render() {
    const query = $("#searchInput").value.trim().toLocaleLowerCase("fa");
    const type = $("#typeFilter").value;
    const severity = $("#severityFilter").value;
    const status = $("#statusFilter").value;

    const rows = incidents.filter(item => {
      const matchesQuery = !query || `${item.name} ${item.code}`.toLocaleLowerCase("fa").includes(query);
      return matchesQuery &&
        (!type || item.type === type) &&
        (!severity || item.severity === severity) &&
        (!status || (status === "active" ? isActive(item) : !isActive(item)));
    });

    $("#incidentRows").innerHTML = rows.map(item => `
      <tr>
        <td><span class="incident-code">${esc(item.code)}</span></td>
        <td><span class="incident-name">${esc(item.name)}</span></td>
        <td>${esc(item.type)}</td>
        <td><span class="severity severity-${severityClass[item.severity]}">${esc(item.severity)}</span></td>
        <td>${faDate(item.start)}</td>
        <td>${duration(item)}</td>
        <td>${faDate(item.end)}</td>
        <td>${fa(item.regions.length)} منطقه</td>
        <td><span class="incident-status ${isActive(item) ? "status-active" : "status-completed"}">${isActive(item) ? "فعال" : "پایان‌یافته"}</span></td>
        <td>
          <div class="row-actions">
            <button class="row-action" type="button" data-action="details" data-code="${esc(item.code)}"><i data-lucide="eye"></i>مشاهده</button>
            <button class="row-action row-action-edit" type="button" data-action="edit" data-code="${esc(item.code)}"><i data-lucide="pencil"></i>ویرایش</button>
            <button class="row-action row-action-delete" type="button" data-action="delete" data-code="${esc(item.code)}"><i data-lucide="trash-2"></i>حذف</button>
          </div>
        </td>
      </tr>
    `).join("");

    $("#emptyState").hidden = rows.length > 0;
    $("#resultCount").textContent = `${fa(rows.length)} حادثه`;
    $("#totalCount").textContent = fa(incidents.length);
    $("#activeCount").textContent = fa(incidents.filter(isActive).length);
    $("#criticalCount").textContent = fa(incidents.filter(item => item.severity === "بحرانی" && isActive(item)).length);
    $("#regionCount").textContent = fa(incidents.reduce((sum, item) => sum + item.regions.length, 0));
    const badge = $(".nav-item.active .nav-badge");
    if (badge) badge.textContent = fa(incidents.filter(isActive).length);
    window.CrisisUI?.refreshIcons();
  }

  function openCreateForm() {
    editingCode = null;
    $("#incidentForm").reset();
    $("#dialogTitle").textContent = "ثبت حادثه جدید";
    $("#incidentForm button[type='submit']").textContent = "ذخیره حادثه";
    $("#dialogMessage").textContent = "";
    $("#incidentDialog").showModal();
  }

  function openEditForm(item) {
    editingCode = item.code;
    $("#incidentForm").reset();
    $("#dialogTitle").textContent = "ویرایش حادثه";
    $("#incidentForm button[type='submit']").textContent = "ذخیره تغییرات";
    $("#dialogMessage").textContent = "";

    $("#incidentName").value = item.name;
    $("#incidentCode").value = item.code;
    $("#incidentType").value = item.type;
    $("#incidentSeverity").value = item.severity;
    $("#startDate").value = item.start;
    $("#endDate").value = item.end;

    const selectedRegions = new Set(item.regions);
    Array.from($("#incidentRegions").options).forEach(option => {
      option.selected = selectedRegions.has(option.value);
    });

    $("#incidentDialog").showModal();
  }

  function openDetails(item) {
    $("#detailsContent").innerHTML = `
      <div class="details-grid">
        <div class="detail-cell"><span>کد حادثه</span><strong dir="ltr">${esc(item.code)}</strong></div>
        <div class="detail-cell"><span>نام حادثه</span><strong>${esc(item.name)}</strong></div>
        <div class="detail-cell"><span>نوع حادثه</span><strong>${esc(item.type)}</strong></div>
        <div class="detail-cell"><span>شدت حادثه</span><strong>${esc(item.severity)}</strong></div>
        <div class="detail-cell"><span>تاریخ شروع</span><strong>${faDate(item.start)}</strong></div>
        <div class="detail-cell"><span>تاریخ پایان</span><strong>${faDate(item.end)}</strong></div>
        <div class="detail-cell"><span>مدت حادثه</span><strong>${duration(item)}</strong></div>
        <div class="detail-cell"><span>وضعیت زمانی</span><strong>${isActive(item) ? "فعال" : "پایان‌یافته"}</strong></div>
      </div>
      <section class="details-section">
        <h3>مناطق آسیب‌دیده مرتبط</h3>
        <div class="region-chips">${item.regions.map(region => `<span class="region-chip"><i data-lucide="map-pin"></i>${esc(region)}</span>`).join("") || "هنوز منطقه‌ای مرتبط نشده است."}</div>
        <p class="details-note">این بخش ارتباط حادثه با موجودیت منطقه را نمایش می‌دهد. در نسخه متصل به پایگاه داده، مناطق از رابطه مربوط در ERD خوانده می‌شوند.</p>
      </section>
    `;
    window.CrisisUI?.refreshIcons();
    $("#detailsDialog").showModal();
  }

  function deleteIncident(item) {
    const confirmed = window.confirm(`آیا از حذف حادثه «${item.name}» با کد ${item.code} مطمئن هستید؟`);
    if (!confirmed) return;

    incidents = incidents.filter(incident => incident.code !== item.code);
    render();
  }

  // تم و منوی کشویی در ../assets/js/layout.js مدیریت می‌شوند.

  ["#searchInput", "#typeFilter", "#severityFilter", "#statusFilter"].forEach(selector => {
    const element = $(selector);
    element.addEventListener(selector === "#searchInput" ? "input" : "change", render);
  });

  $("#openCreate").addEventListener("click", openCreateForm);
  $("#closeDialog").addEventListener("click", () => $("#incidentDialog").close());
  $("#cancelDialog").addEventListener("click", () => $("#incidentDialog").close());
  $("#closeDetails").addEventListener("click", () => $("#detailsDialog").close());

  $("#incidentForm").addEventListener("submit", event => {
    event.preventDefault();

    const code = $("#incidentCode").value.trim();
    const start = $("#startDate").value;
    const end = $("#endDate").value;

    const duplicateCode = incidents.some(item =>
      item.code.toLocaleLowerCase() === code.toLocaleLowerCase() &&
      item.code !== editingCode
    );
    if (duplicateCode) {
      $("#dialogMessage").textContent = "این کد حادثه قبلاً ثبت شده است.";
      return;
    }
    if (end && end < start) {
      $("#dialogMessage").textContent = "تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.";
      return;
    }

    const updatedIncident = {
      code,
      name: $("#incidentName").value.trim(),
      type: $("#incidentType").value,
      severity: $("#incidentSeverity").value,
      start,
      end,
      regions: Array.from($("#incidentRegions").selectedOptions, option => option.value)
    };

    if (editingCode !== null) {
      const index = incidents.findIndex(item => item.code === editingCode);
      if (index !== -1) incidents[index] = updatedIncident;
    } else {
      incidents.unshift(updatedIncident);
    }

    editingCode = null;
    $("#incidentDialog").close();
    render();
  });

  $("#incidentRows").addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const item = incidents.find(incident => incident.code === button.dataset.code);
    if (!item) return;

    if (button.dataset.action === "details") openDetails(item);
    if (button.dataset.action === "edit") openEditForm(item);
    if (button.dataset.action === "delete") deleteIncident(item);
  });

  render();
})();
