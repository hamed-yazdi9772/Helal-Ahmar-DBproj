(() => {
"use strict";
const $ = selector => document.querySelector(selector);
const fa = value => new Intl.NumberFormat("fa-IR").format(value);
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------------- داده‌های آزمایشی ----------------
   در نسخه متصل به بک‌اند از موجودیت Region و روابط «آسیب‌دیدن» (حادثه ۱ ← N منطقه)،
   «زیرمجموعه بودن» (منطقه ← منطقه) و «داشتن» (منطقه ۱ ← N نیاز) خوانده می‌شوند. */
const incidents = [
  {code:"INC-001",name:"سیل استان گلستان"},
  {code:"INC-002",name:"زلزله منطقه غرب"},
  {code:"INC-003",name:"آتش‌سوزی مراتع"},
  {code:"INC-004",name:"رانش زمین جاده کوهستانی"}
];
let regions = [
  {code:"REG-001",name:"استان گلستان",population:1869000,parent:"",incident:"INC-001",lat:37.2894,lng:55.1376},
  {code:"REG-002",name:"آق‌قلا",population:132000,parent:"REG-001",incident:"INC-001",lat:37.0125,lng:54.4552},
  {code:"REG-003",name:"گمیشان",population:68000,parent:"REG-001",incident:"INC-001",lat:37.0718,lng:54.0763},
  {code:"REG-007",name:"گنبدکاووس",population:178000,parent:"REG-001",incident:"INC-001",lat:37.2509,lng:55.1672},
  {code:"REG-004",name:"استان کرمانشاه",population:1990000,parent:"",incident:"INC-002",lat:34.3142,lng:47.0650},
  {code:"REG-005",name:"سرپل‌ذهاب",population:90000,parent:"REG-004",incident:"INC-002",lat:34.4611,lng:45.8626},
  {code:"REG-008",name:"قصر شیرین",population:20000,parent:"REG-004",incident:"INC-002",lat:34.5159,lng:45.5778},
  {code:"REG-006",name:"جنگل‌های حاشیه شهر",population:24000,parent:"",incident:"INC-003",lat:36.85,lng:51.45},
  {code:"REG-009",name:"محور کوهستانی شمال",population:6000,parent:"",incident:"INC-004",lat:36.65,lng:51.3}
];
// تعداد نیازهای ثبت‌شده برای هر منطقه (رابطه منطقه ۱ ← N نیاز) — فقط نمونه
const needsByRegion = {"REG-002":3,"REG-003":2,"REG-005":1};

const incidentName = code => incidents.find(i => i.code === code)?.name || "";
const regionByCode = code => regions.find(r => r.code === code);
const childrenOf = code => regions.filter(r => r.parent === code);
const descendantsOf = code => childrenOf(code).flatMap(c => [c.code, ...descendantsOf(c.code)]);
let selectedCode = "";

/* تم و منوی کشویی در assets/js/layout.js مدیریت می‌شوند. */

/* ---------------- نقشه ---------------- */
let map = null;
const mapStatus = $("#mapStatus");
function initMap() {
  if (!window.IranMap) { $("#regionsMap").textContent = "نقشه در دسترس نیست؛ مختصات مناطق همچنان در فهرست قابل مشاهده است."; $("#tilesToggle").disabled = true; return; }
  map = new IranMap($("#regionsMap"), {
    onSelect: code => setSelected(code, {fromMap:true}),
    onPick: ll => {
      $("#latitude").value = ll.lat.toFixed(6);
      $("#longitude").value = ll.lng.toFixed(6);
      setFormMessage("مختصات انتخاب شد؛ اطلاعات منطقه را بررسی و ذخیره کنید.", true);
      $("#regionDialog").showModal();
    },
    onPickCancel: () => $("#regionDialog").showModal(),
    onStatus: s => {
      mapStatus.textContent = s === "failed" ? "نقشه زمینه آنلاین در دسترس نیست (ممکن است به‌دلیل محدودیت شبکه باشد). نقشه ساده‌شده نمایش داده می‌شود و ثبت مختصات همچنان کار می‌کند." : "";
    }
  });
  syncMarkers(true);
  $("#tilesToggle").addEventListener("change", e => { mapStatus.textContent = ""; map.setTilesEnabled(e.target.checked); });
}
function syncMarkers(fit = false) {
  if (!map) return;
  map.setMarkers(regions.map(r => ({code:r.code,name:r.name,lat:r.lat,lng:r.lng,population:r.population,isChild:!!r.parent,subtitle:incidentName(r.incident) || "بدون حادثه مرتبط"})));
  if (fit) map.fit();
}
function setSelected(code, o = {}) {
  selectedCode = code;
  if (map && !o.fromMap) map.select(code, {fly:true, popup:true});
  render(false);
  if (o.scroll) $("#regionsMap").scrollIntoView({behavior:"smooth", block:"center"});
}

/* ---------------- فیلترها و رندر ---------------- */
function fillSelects() {
  const opts = incidents.map(i => `<option value="${esc(i.code)}">${esc(i.name)}</option>`).join("");
  $("#incidentFilter").innerHTML = `<option value="">همه حوادث</option>${opts}`;
  $("#relatedIncident").innerHTML = `<option value="">بدون حادثه مرتبط</option>${opts}`;
}
function fillParents(editingCode = "") {
  const blocked = new Set(editingCode ? [editingCode, ...descendantsOf(editingCode)] : []);
  $("#parentRegion").innerHTML = `<option value="">بدون منطقه بالادستی (منطقه اصلی)</option>` +
    regions.filter(r => !blocked.has(r.code)).map(r => `<option value="${esc(r.code)}">${esc(r.name)}</option>`).join("");
}
function filtered() {
  const q = $("#regionSearch").value.trim().toLocaleLowerCase("fa");
  const inc = $("#incidentFilter").value, level = $("#hierarchyFilter").value;
  return regions.filter(r =>
    (!q || `${r.name} ${r.code}`.toLocaleLowerCase("fa").includes(q)) &&
    (!inc || r.incident === inc) &&
    (!level || (level === "root" ? !r.parent : !!r.parent)));
}
function render(syncMap = true) {
  const list = filtered();
  $("#regionRows").innerHTML = list.map(r => {
    const inc = incidentName(r.incident);
    return `<tr class="${r.code === selectedCode ? "is-selected" : ""}">
      <td><span class="code-ltr">${esc(r.code)}</span></td>
      <td><span class="region-name">${esc(r.name)}</span></td>
      <td>${fa(r.population)}</td>
      <td>${r.parent ? esc(regionByCode(r.parent)?.name || "—") : "—"}</td>
      <td>${inc ? `<span class="incident-tag"><i data-lucide="flag"></i>${esc(inc)}</span>` : `<span class="incident-tag none">—</span>`}</td>
      <td><span class="coord">${r.lat.toFixed(4)}, ${r.lng.toFixed(4)}</span></td>
      <td><div class="row-actions">
        <button class="table-action" type="button" data-act="details" data-code="${esc(r.code)}">جزئیات</button>
        <button class="table-action" type="button" data-act="map" data-code="${esc(r.code)}">نقشه</button>
        <button class="table-action" type="button" data-act="edit" data-code="${esc(r.code)}">ویرایش</button>
        <button class="table-action delete" type="button" data-act="delete" data-code="${esc(r.code)}">حذف</button>
      </div></td></tr>`;
  }).join("");
  window.CrisisUI?.refreshIcons();
  $("#regionEmpty").hidden = list.length > 0;
  $("#regionResultCount").textContent = `${fa(list.length)} منطقه`;
  $("#totalRegions").textContent = fa(regions.length);
  $("#affectedRegions").textContent = fa(regions.filter(r => r.incident).length);
  $("#rootRegions").textContent = fa(regions.filter(r => !r.parent).length);
  $("#childRegions").textContent = fa(regions.filter(r => r.parent).length);
  renderTree();
  if (syncMap) syncMarkers();
}
function renderTree() {
  const node = (r, depth) => `<button type="button" class="tree-node ${depth ? "child" : "parent"} ${r.code === selectedCode ? "is-selected" : ""}" style="margin-right:${depth * 16}px;width:calc(100% - ${depth * 16}px)" data-tree="${esc(r.code)}">
      <span class="tree-name">${esc(r.name)}</span><span class="tree-meta">${esc(r.code)} · ${fa(r.population)} نفر</span></button>` +
    childrenOf(r.code).map(c => node(c, depth + 1)).join("");
  $("#regionTree").innerHTML = regions.filter(r => !r.parent).map(r => node(r, 0)).join("") || `<p class="muted small">هنوز منطقه‌ای ثبت نشده است.</p>`;
}

/* ---------------- فرم ثبت/ویرایش ---------------- */
function setFormMessage(text, ok = false) { const m = $("#regionMessage"); m.textContent = text; m.classList.toggle("ok", ok); }
function openForm(item) {
  $("#regionForm").reset();
  setFormMessage("");
  document.querySelectorAll("#regionForm .invalid").forEach(x => x.classList.remove("invalid"));
  $("#editingCode").value = item?.code || "";
  $("#regionDialogTitle").textContent = item ? "ویرایش منطقه" : "ثبت منطقه جدید";
  $("#regionCode").disabled = !!item;
  fillParents(item?.code || "");
  if (item) {
    $("#regionCode").value = item.code; $("#regionName").value = item.name; $("#population").value = item.population;
    $("#parentRegion").value = item.parent; $("#relatedIncident").value = item.incident;
    $("#latitude").value = item.lat; $("#longitude").value = item.lng;
  }
  map?.setPending(null);
  $("#regionDialog").showModal();
}
function fail(selector, text) { $(selector).classList.add("invalid"); $(selector).focus(); setFormMessage(text); return false; }
function validate(old) {
  document.querySelectorAll("#regionForm .invalid").forEach(x => x.classList.remove("invalid"));
  const code = $("#regionCode").value.trim(), name = $("#regionName").value.trim();
  const pop = $("#population").value, latV = $("#latitude").value, lngV = $("#longitude").value;
  if (!code) return fail("#regionCode", "کد منطقه را وارد کنید.");
  if (!old && regions.some(r => r.code.toLowerCase() === code.toLowerCase())) return fail("#regionCode", "این کد منطقه قبلاً ثبت شده است.");
  if (!name) return fail("#regionName", "نام منطقه را وارد کنید.");
  if (pop === "" || !Number.isInteger(Number(pop)) || Number(pop) < 0) return fail("#population", "جمعیت باید یک عدد صحیح و نامنفی باشد.");
  const parent = $("#parentRegion").value;
  if (parent && old && (parent === old || descendantsOf(old).includes(parent))) return fail("#parentRegion", "انتخاب این منطقه باعث ایجاد چرخه در ساختار زیرمجموعه‌ها می‌شود.");
  const lat = Number(latV), lng = Number(lngV);
  if (latV === "" || !Number.isFinite(lat) || lat < -90 || lat > 90) return fail("#latitude", "عرض جغرافیایی باید بین ‎-۹۰ تا ۹۰ باشد.");
  if (lngV === "" || !Number.isFinite(lng) || lng < -180 || lng > 180) return fail("#longitude", "طول جغرافیایی باید بین ‎-۱۸۰ تا ۱۸۰ باشد.");
  return {code: old || code, name, population: Number(pop), parent, incident: $("#relatedIncident").value, lat, lng};
}
$("#openCreate").addEventListener("click", () => openForm());
$("#closeRegionDialog").addEventListener("click", () => $("#regionDialog").close());
$("#cancelRegion").addEventListener("click", () => { map?.setPending(null); $("#regionDialog").close(); });
$("#regionDialog").addEventListener("close", () => { if (!map?.pickMode) map?.setPending(null); });
$("#pickOnMap").addEventListener("click", () => {
  if (!map) { setFormMessage("نقشه بارگذاری نشده است؛ مختصات را دستی وارد کنید."); return; }
  $("#regionDialog").close();
  map.setPickMode(true);
  $("#regionsMap").scrollIntoView({behavior:"smooth", block:"center"});
  $("#regionsMap").focus({preventScroll:true});
});
$("#regionForm").addEventListener("submit", e => {
  e.preventDefault();
  const old = $("#editingCode").value, item = validate(old);
  if (!item) return;
  regions = old ? regions.map(r => r.code === old ? item : r) : [...regions, item];
  map?.setPending(null);
  $("#regionDialog").close();
  selectedCode = item.code;
  render();
  map?.select(item.code, {fly:true, popup:true});
});

/* ---------------- جزئیات و حذف ---------------- */
function showDetails(item) {
  const kids = childrenOf(item.code), needs = needsByRegion[item.code] || 0;
  $("#regionDetailsContent").innerHTML = `
    <div class="details-grid">
      <div class="detail-cell"><span>کد منطقه</span><strong dir="ltr">${esc(item.code)}</strong></div>
      <div class="detail-cell"><span>نام منطقه</span><strong>${esc(item.name)}</strong></div>
      <div class="detail-cell"><span>جمعیت</span><strong>${fa(item.population)} نفر</strong></div>
      <div class="detail-cell"><span>مختصات</span><strong class="coord">${item.lat}, ${item.lng}</strong></div>
      <div class="detail-cell"><span>منطقه بالادستی</span><strong>${esc(regionByCode(item.parent)?.name || "ندارد")}</strong></div>
      <div class="detail-cell"><span>حادثه مرتبط</span><strong>${esc(incidentName(item.incident) || "ندارد")}</strong></div>
      <div class="detail-cell"><span>تعداد نیازهای ثبت‌شده</span><strong>${fa(needs)}</strong></div>
      <div class="detail-cell"><span>تعداد زیرمجموعه‌ها</span><strong>${fa(kids.length)}</strong></div>
    </div>
    <section class="details-section"><h3>زیرمجموعه‌ها</h3>
      ${kids.length ? `<div class="child-list">${kids.map(k => `<span class="child-chip">${esc(k.name)}</span>`).join("")}</div>` : `<p class="details-note">این منطقه زیرمجموعه‌ای ندارد.</p>`}
    </section>
    <div class="dialog-actions"><button class="btn btn-primary" type="button" id="detailsShowMap" data-code="${esc(item.code)}">نمایش روی نقشه</button></div>`;
  $("#regionDetails").showModal();
}
let pendingDelete = "";
function askDelete(item) {
  const kids = childrenOf(item.code).length, needs = needsByRegion[item.code] || 0;
  if (kids) { alertDialog("حذف ممکن نیست", `ابتدا ${fa(kids)} زیرمجموعه‌ی «${item.name}» را به منطقه دیگری منتقل یا حذف کنید.`); return; }
  if (needs) { alertDialog("حذف ممکن نیست", `برای «${item.name}» ${fa(needs)} نیاز ثبت شده است؛ ابتدا نیازهای مرتبط را مدیریت کنید.`); return; }
  pendingDelete = item.code;
  $("#confirmTitle").textContent = "حذف منطقه";
  $("#confirmText").textContent = `منطقه «${item.name}» از داده‌های آزمایشی حذف شود؟`;
  $("#confirmYes").hidden = false; $("#confirmNo").textContent = "انصراف";
  $("#confirmDialog").showModal();
}
function alertDialog(title, text) {
  pendingDelete = "";
  $("#confirmTitle").textContent = title; $("#confirmText").textContent = text;
  $("#confirmYes").hidden = true; $("#confirmNo").textContent = "متوجه شدم";
  $("#confirmDialog").showModal();
}
$("#confirmNo").addEventListener("click", () => $("#confirmDialog").close());
$("#confirmYes").addEventListener("click", () => {
  if (pendingDelete) { regions = regions.filter(r => r.code !== pendingDelete); if (selectedCode === pendingDelete) selectedCode = ""; pendingDelete = ""; render(); }
  $("#confirmDialog").close();
});
$("#closeRegionDetails").addEventListener("click", () => $("#regionDetails").close());
$("#regionDetails").addEventListener("click", e => {
  const b = e.target.closest("#detailsShowMap"); if (!b) return;
  $("#regionDetails").close(); setSelected(b.dataset.code, {scroll:true});
});

$("#regionRows").addEventListener("click", e => {
  const b = e.target.closest("button[data-act]"); if (!b) return;
  const item = regionByCode(b.dataset.code); if (!item) return;
  if (b.dataset.act === "edit") openForm(item);
  if (b.dataset.act === "delete") askDelete(item);
  if (b.dataset.act === "details") showDetails(item);
  if (b.dataset.act === "map") setSelected(item.code, {scroll:true});
});
$("#regionTree").addEventListener("click", e => {
  const b = e.target.closest("[data-tree]"); if (b) setSelected(b.dataset.tree, {scroll:true});
});
["#regionSearch","#incidentFilter","#hierarchyFilter"].forEach(s => $(s).addEventListener(s === "#regionSearch" ? "input" : "change", () => render(false)));


fillSelects();
render(false);
initMap();
})();
