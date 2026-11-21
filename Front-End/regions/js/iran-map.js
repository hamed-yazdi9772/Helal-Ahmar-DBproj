/* ============================================================
   IranMap — نقشه سبک و بدون وابستگی خارجی (بدون Leaflet / بدون CDN)
   - همیشه یک نقشه ساده‌شده آفلاین از ایران نمایش می‌دهد (مرز + شهرهای اصلی).
   - در صورت دسترسی، تایل‌های آنلاین را به‌عنوان زمینه اضافه می‌کند؛
     اگر بارگذاری نشدند (فیلترینگ/قطعی)، بی‌صدا به نقشه آفلاین برمی‌گردد.
   ============================================================ */
(() => {
"use strict";

/* ---------- تنظیمات (برای تغییر منبع نقشه فقط همین بخش را عوض کنید) ---------- */
const MAP_CONFIG = {
  // آدرس تایل‌ها؛ برای استفاده فقط از نقشه آفلاین مقدار را null بگذارید.
  // اگر سرور تایل داخلی/اختصاصی دارید، آدرس آن را اینجا بگذارید، مثلاً:
  // "https://tiles.example.ir/{z}/{x}/{y}.png"
  tileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: "© OpenStreetMap",
  failuresBeforeFallback: 4,   // بعد از این تعداد خطا و بدون هیچ تایل موفق، نقشه زمینه خاموش می‌شود
  timeoutMs: 7000,             // اگر در این مدت هیچ تایلی بارگذاری نشد، نقشه زمینه خاموش می‌شود
  minZoom: 4, maxZoom: 14,
  home: { lat: 32.6, lng: 54.3, zoom: 5 }
};

/* ---------- داده‌های ساده‌شده (تقریبی، فقط برای جهت‌یابی) ---------- */
const IRAN = [[48.88,38.43],[48.4,38.95],[48.1,39.3],[47.95,39.7],[47.4,39.45],[46.9,39.15],[46.4,38.88],[45.6,38.95],[45.0,39.1],[44.8,39.65],[44.4,39.4],[44.03,39.35],[44.2,38.9],[44.35,38.4],[44.2,38.0],[44.25,37.5],[44.8,37.15],[45.1,36.85],[45.25,36.4],[45.95,35.8],[46.15,35.15],[45.75,34.85],[45.5,34.45],[45.6,34.1],[46.1,33.7],[46.1,33.1],[46.6,32.9],[47.4,32.4],[47.8,31.9],[47.7,31.2],[48.0,30.6],[48.2,30.3],[48.95,30.05],[49.15,30.3],[49.8,30.15],[50.2,29.95],[50.5,29.55],[50.85,28.95],[51.3,28.2],[51.9,27.85],[52.6,27.4],[53.4,26.9],[54.3,26.7],[54.9,26.55],[55.6,26.75],[56.05,27.1],[56.3,27.15],[56.9,27.1],[57.3,26.4],[57.75,25.65],[58.6,25.55],[59.5,25.4],[60.65,25.3],[61.6,25.2],[61.65,26.2],[62.4,26.3],[63.3,27.1],[62.8,28.0],[61.8,29.75],[61.2,30.6],[61.75,31.3],[60.85,32.2],[60.6,33.0],[60.85,33.6],[60.5,34.1],[60.9,34.6],[60.65,35.0],[61.27,35.62],[61.2,36.6],[60.35,36.65],[59.6,37.3],[58.55,37.65],[57.4,38.15],[56.3,38.2],[55.4,38.05],[54.7,37.5],[53.95,37.35],[53.7,36.9],[52.6,36.65],[51.5,36.7],[50.7,36.85],[50.0,37.3],[49.4,37.5],[49.0,38.2]];
const CITIES = [
  ["تهران",35.6892,51.389],["مشهد",36.2972,59.6067],["تبریز",38.0962,46.2738],["شیراز",29.5918,52.5837],
  ["اصفهان",32.6546,51.668],["اهواز",31.3183,48.6706],["زاهدان",29.4963,60.8629],["کرمانشاه",34.3142,47.065],
  ["رشت",37.2808,49.5832],["گرگان",36.8427,54.4396],["بندرعباس",27.1832,56.2666],["کرمان",30.2839,57.0834],
  ["یزد",31.8974,54.3569],["ارومیه",37.5527,45.076]
];
const LABELS = [
  ["دریای خزر",38.7,51.3,"water"],["خلیج فارس",27.9,50.3,"water"],["دریای عمان",24.7,59.6,"water"],
  ["ترکیه",39.2,42.9,"country"],["عراق",33.2,43.6,"country"],["ترکمنستان",39.2,58.3,"country"],
  ["افغانستان",33.8,63.6,"country"],["پاکستان",28.4,65.4,"country"],["آذربایجان",40.4,48.2,"country"]
];

/* ---------- ابزارهای تصویرسازی (Web Mercator) ---------- */
const TILE = 256;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const faNum = n => new Intl.NumberFormat("fa-IR").format(n);
const worldSize = z => TILE * Math.pow(2, z);
function project(lat, lng, z) {
  const s = worldSize(z), la = clamp(lat, -85.05, 85.05) * Math.PI / 180;
  return { x: (lng + 180) / 360 * s, y: (1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * s };
}
function unproject(x, y, z) {
  const s = worldSize(z), n = Math.PI - 2 * Math.PI * y / s;
  return { lat: 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))), lng: x / s * 360 - 180 };
}

class IranMap {
  constructor(el, opts = {}) {
    this.el = el;
    this.opts = opts;
    this.center = { lat: MAP_CONFIG.home.lat, lng: MAP_CONFIG.home.lng };
    this.zoom = MAP_CONFIG.home.zoom;
    this.markers = [];
    this.selected = "";
    this.pending = null;
    this.pickMode = false;
    this.tilesWanted = !!MAP_CONFIG.tileUrl;
    this.tilesState = MAP_CONFIG.tileUrl ? "loading" : "off"; // loading | ok | failed | off
    this.tileEls = new Map();
    this.tileFail = 0; this.tileOk = 0;
    this._build();
    this._bind();
    this.resize();
    this._armTileTimeout();
  }

  /* ----- ساخت DOM ----- */
  _build() {
    const el = this.el;
    el.classList.add("imap");
    el.tabIndex = 0;
    el.innerHTML = `
      <div class="imap-tiles" aria-hidden="true"></div>
      <svg class="imap-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="false"></svg>
      <div class="imap-controls">
        <button type="button" class="imap-btn" data-ctl="in" aria-label="بزرگ‌نمایی" title="بزرگ‌نمایی">+</button>
        <button type="button" class="imap-btn" data-ctl="out" aria-label="کوچک‌نمایی" title="کوچک‌نمایی">−</button>
        <button type="button" class="imap-btn small" data-ctl="fit" aria-label="نمایش همه مناطق" title="نمایش همه مناطق">همه</button>
      </div>
      <div class="imap-badge"></div>`;
    this.tilePane = el.querySelector(".imap-tiles");
    this.svg = el.querySelector(".imap-svg");
    this.badge = el.querySelector(".imap-badge");
    this.popup = null; this.pickbar = null;
  }

  _bind() {
    const el = this.el;
    let drag = null;
    el.addEventListener("pointerdown", e => {
      if (e.target.closest(".imap-controls,.imap-popup,.imap-pickbar")) return;
      drag = { x: e.clientX, y: e.clientY, cx: this.center, moved: false, code: e.target.closest("[data-code]")?.dataset.code || "" };
      el.classList.add("is-dragging");
    });
    window.addEventListener("pointermove", e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      const p = project(drag.cx.lat, drag.cx.lng, this.zoom);
      this.center = unproject(p.x - dx, p.y - dy, this.zoom);
      this.render();
    });
    window.addEventListener("pointerup", e => {
      if (!drag) return;
      const d = drag; drag = null;
      el.classList.remove("is-dragging");
      if (d.moved) return;
      if (this.pickMode) { this._pickAt(e.clientX, e.clientY); return; }   // در حالت انتخاب مختصات، کلیک همیشه مختصات می‌گیرد
      if (d.code) { this.select(d.code, { popup: true, notify: true }); return; }
      this._closePopup();
    });
    window.addEventListener("pointercancel", () => { drag = null; el.classList.remove("is-dragging"); });
    el.addEventListener("wheel", e => {
      e.preventDefault();
      if (this._wheelLock) return;
      this._wheelLock = true; setTimeout(() => (this._wheelLock = false), 160);
      this.zoomBy(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY);
    }, { passive: false });
    el.addEventListener("dblclick", e => { if (!e.target.closest("[data-code],.imap-controls,.imap-popup")) this.zoomBy(1, e.clientX, e.clientY); });
    el.addEventListener("click", e => {
      const ctl = e.target.closest("[data-ctl]")?.dataset.ctl;
      if (ctl === "in") this.zoomBy(1);
      if (ctl === "out") this.zoomBy(-1);
      if (ctl === "fit") this.fit();
      if (e.target.closest(".imap-popup-close")) this._closePopup();
      if (e.target.closest("[data-cancel-pick]")) this.setPickMode(false, true);
    });
    el.addEventListener("keydown", e => {
      const marker = e.target.closest?.("[data-code]");
      if (marker && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); this.select(marker.dataset.code, { popup: true, notify: true, focus: true }); return; }
      if (e.target !== el) { if (e.key === "Escape") { this._closePopup(); if (this.pickMode) this.setPickMode(false, true); } return; }
      const step = 80, p = project(this.center.lat, this.center.lng, this.zoom);
      const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (mv) { e.preventDefault(); this.center = unproject(p.x + mv[0], p.y + mv[1], this.zoom); this.render(); }
      if (e.key === "+" || e.key === "=") this.zoomBy(1);
      if (e.key === "-") this.zoomBy(-1);
      if (e.key === "Escape" && this.pickMode) this.setPickMode(false, true);
    });
    if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(el);
    else window.addEventListener("resize", () => this.resize());
  }

  /* ----- API عمومی ----- */
  setMarkers(list) {
    this.markers = list.map(m => ({ ...m }));
    if (this.selected && !this.markers.some(m => m.code === this.selected)) { this.selected = ""; this._closePopup(); }
    this.render();
  }
  setPending(latlng) { this.pending = latlng ? { lat: latlng.lat, lng: latlng.lng } : null; this.render(); }
  setTilesEnabled(on) {
    this.tilesWanted = !!on && !!MAP_CONFIG.tileUrl;
    if (this.tilesWanted && this.tilesState !== "ok") { this.tilesState = "loading"; this.tileFail = 0; this.tileOk = 0; this._armTileTimeout(); }
    if (!this.tilesWanted) this._clearTiles();
    this.render();
  }
  setPickMode(on, cancelled = false) {
    this.pickMode = on;
    this.el.classList.toggle("is-picking", on);
    this.pickbar?.remove(); this.pickbar = null;
    if (on) {
      this._closePopup();
      this.pickbar = document.createElement("div");
      this.pickbar.className = "imap-pickbar";
      this.pickbar.innerHTML = `<span>روی نقشه کلیک کنید تا مختصات منطقه ثبت شود.</span><button type="button" data-cancel-pick>انصراف</button>`;
      this.el.appendChild(this.pickbar);
    }
    if (!on && cancelled) this.opts.onPickCancel?.();
  }
  select(code, o = {}) {
    this.selected = code || "";
    const m = this.markers.find(x => x.code === code);
    if (m && o.fly) { this.center = { lat: m.lat, lng: m.lng }; this.zoom = clamp(Math.max(this.zoom, 7), MAP_CONFIG.minZoom, MAP_CONFIG.maxZoom); }
    this.render();
    if (m && o.popup) this._openPopup(m);
    else if (!m) this._closePopup();
    if (o.focus) this.svg.querySelector(`[data-code="${CSS.escape(code)}"]`)?.focus();
    if (o.notify) this.opts.onSelect?.(code);
  }
  fit() {
    const pts = this.markers.map(m => [m.lng, m.lat]);
    const b = pts.length ? pts : IRAN;
    const w = this.w || 600, h = this.h || 400, pad = 60;
    const lngs = b.map(p => p[0]), lats = b.map(p => p[1]);
    const minLng = Math.min(...lngs), maxLng = Math.max(...lngs), minLat = Math.min(...lats), maxLat = Math.max(...lats);
    let z = MAP_CONFIG.maxZoom;
    for (; z > MAP_CONFIG.minZoom; z--) {
      const a = project(maxLat, minLng, z), c = project(minLat, maxLng, z);
      if (c.x - a.x <= w - pad * 2 && c.y - a.y <= h - pad * 2) break;
    }
    if (pts.length === 1) z = Math.min(z, 8);
    this.zoom = clamp(z, MAP_CONFIG.minZoom, MAP_CONFIG.maxZoom);
    this.center = { lat: (minLat + maxLat) / 2, lng: (minLng + maxLng) / 2 };
    this._closePopup(); this.render();
  }
  zoomBy(dir, cx, cy) {
    const nz = clamp(this.zoom + dir, MAP_CONFIG.minZoom, MAP_CONFIG.maxZoom);
    if (nz === this.zoom) return;
    if (cx != null) {
      const r = this.el.getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
      const c = project(this.center.lat, this.center.lng, this.zoom);
      const at = unproject(c.x + px - this.w / 2, c.y + py - this.h / 2, this.zoom);
      const a = project(at.lat, at.lng, nz);
      this.center = unproject(a.x - (px - this.w / 2), a.y - (py - this.h / 2), nz);
    }
    this.zoom = nz; this._closePopup(); this.render();
  }
  resize() {
    const r = this.el.getBoundingClientRect();
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.svg.setAttribute("viewBox", `0 0 ${this.w} ${this.h}`);
    this.render();
  }

  /* ----- منطق داخلی ----- */
  _pt(lat, lng, o) { const p = project(lat, lng, this.zoom); return { x: p.x - o.x, y: p.y - o.y }; }
  _origin() { const c = project(this.center.lat, this.center.lng, this.zoom); return { x: c.x - this.w / 2, y: c.y - this.h / 2 }; }
  _pickAt(clientX, clientY) {
    const r = this.el.getBoundingClientRect(), o = this._origin();
    const ll = unproject(o.x + clientX - r.left, o.y + clientY - r.top, this.zoom);
    this.pending = ll;
    this.setPickMode(false);
    this.render();
    this.opts.onPick?.({ lat: ll.lat, lng: ll.lng });
  }
  _openPopup(m) {
    this._closePopup();
    const o = this._origin(), p = this._pt(m.lat, m.lng, o);
    const pop = document.createElement("div");
    pop.className = "imap-popup";
    pop.dataset.for = m.code;
    pop.style.left = `${p.x}px`; pop.style.top = `${p.y - 38}px`;
    pop.innerHTML = `<button type="button" class="imap-popup-close" aria-label="بستن">×</button><b>${esc(m.name)}</b>${m.subtitle ? `<span>${esc(m.subtitle)}</span>` : ""}${m.population != null ? `<span>جمعیت: ${faNum(m.population)} نفر</span>` : ""}<span class="coord">${m.lat.toFixed(4)}, ${m.lng.toFixed(4)}</span>`;
    this.el.appendChild(pop); this.popup = pop;
  }
  _closePopup() { this.popup?.remove(); this.popup = null; }
  _repositionPopup(o) {
    if (!this.popup) return;
    const m = this.markers.find(x => x.code === this.popup.dataset.for);
    if (!m) return this._closePopup();
    const p = this._pt(m.lat, m.lng, o);
    this.popup.style.left = `${p.x}px`; this.popup.style.top = `${p.y - 38}px`;
  }

  /* ----- تایل‌های آنلاین (اختیاری) ----- */
  _armTileTimeout() {
    clearTimeout(this._tt);
    if (!this.tilesWanted) return;
    this._tt = setTimeout(() => { if (this.tilesState === "loading" && this.tileOk === 0) this._tilesFailed(); }, MAP_CONFIG.timeoutMs);
  }
  _tilesFailed() { this.tilesState = "failed"; this._clearTiles(); this.render(); this.opts.onStatus?.(this.tilesState); }
  _clearTiles() { this.tileEls.forEach(i => i.remove()); this.tileEls.clear(); }
  _renderTiles(o) {
    const active = this.tilesWanted && this.tilesState !== "failed" && !!MAP_CONFIG.tileUrl;
    if (!active) { if (this.tileEls.size) this._clearTiles(); return; }
    const z = this.zoom, n = Math.pow(2, z);
    const x0 = Math.floor(o.x / TILE), x1 = Math.floor((o.x + this.w) / TILE);
    const y0 = Math.max(0, Math.floor(o.y / TILE)), y1 = Math.min(n - 1, Math.floor((o.y + this.h) / TILE));
    const need = new Set();
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const wx = ((x % n) + n) % n, key = `${z}/${wx}/${y}/${x}`;
      need.add(key);
      let img = this.tileEls.get(key);
      if (!img) {
        img = new Image(); img.alt = ""; img.draggable = false; img.decoding = "async";
        img.onload = () => { this.tileOk++; if (this.tilesState !== "ok") { this.tilesState = "ok"; this._updateBadge(); this.opts.onStatus?.("ok"); } };
        img.onerror = () => { img.remove(); this.tileEls.delete(key); this.tileFail++; if (this.tileOk === 0 && this.tileFail >= MAP_CONFIG.failuresBeforeFallback) this._tilesFailed(); };
        img.src = MAP_CONFIG.tileUrl.replace("{z}", z).replace("{x}", wx).replace("{y}", y);
        this.tilePane.appendChild(img); this.tileEls.set(key, img);
      }
      img.style.transform = `translate(${x * TILE - o.x}px,${y * TILE - o.y}px)`;
      img.style.left = "0"; img.style.top = "0";
    }
    this.tileEls.forEach((img, key) => { if (!need.has(key)) { img.remove(); this.tileEls.delete(key); } });
  }
  _updateBadge() {
    const t = this.tilesState, on = this.tilesWanted;
    this.badge.textContent = !on || t === "off" ? "نقشه ساده‌شده (آفلاین)"
      : t === "ok" ? `نقشه زمینه آنلاین · ${MAP_CONFIG.attribution}`
      : t === "failed" ? "نقشه زمینه در دسترس نیست؛ نقشه ساده‌شده نمایش داده می‌شود"
      : "در حال بارگذاری نقشه زمینه…";
    this.el.classList.toggle("has-tiles", on && t === "ok");
  }

  /* ----- ترسیم ----- */
  render() {
    if (!this.w) return;
    const o = this._origin(), z = this.zoom;
    this._renderTiles(o);
    this._updateBadge();

    const poly = IRAN.map((p, i) => { const q = this._pt(p[1], p[0], o); return `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; }).join("") + "Z";
    let s = `<path class="imap-land" d="${poly}"/>`;
    if (z <= 7) s += LABELS.filter(l => z <= 6 || l[3] === "water").map(l => { const q = this._pt(l[1], l[2], o); return `<text class="imap-text ${l[3]}" x="${q.x.toFixed(1)}" y="${q.y.toFixed(1)}">${esc(l[0])}</text>`; }).join("");
    s += CITIES.map(c => { const q = this._pt(c[1], c[2], o); return `<g aria-hidden="true"><circle class="imap-city" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="2.6"/><text class="imap-text" x="${q.x.toFixed(1)}" y="${(q.y + 14).toFixed(1)}">${esc(c[0])}</text></g>`; }).join("");

    const pin = "M0 0C-7-9-12-14-12-20A12 12 0 1 1 12-20C12-14 7-9 0 0Z";
    const sorted = [...this.markers].sort((a, b) => (a.code === this.selected) - (b.code === this.selected));
    s += sorted.map(m => {
      const q = this._pt(m.lat, m.lng, o), sel = m.code === this.selected, sc = sel ? 1.25 : 1;
      return `<g class="imap-marker${sel ? " is-selected" : ""}${m.isChild ? " is-child" : ""}" data-code="${esc(m.code)}" tabindex="0" role="button" aria-label="${esc(m.name)}" transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) scale(${sc})">
        <circle class="imap-focus" cx="0" cy="-20" r="17"/><path class="imap-pin" d="${pin}"/><circle class="imap-pin-dot" cx="0" cy="-20" r="4.5"/>
        ${z >= 7 || sel ? `<text class="imap-text region-label" x="0" y="13">${esc(m.name)}</text>` : ""}</g>`;
    }).join("");
    if (this.pending) {
      const q = this._pt(this.pending.lat, this.pending.lng, o);
      s += `<g class="imap-pending" transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})" aria-label="موقعیت انتخاب‌شده"><path class="imap-pin" d="${pin}"/><circle class="imap-pin-dot" cx="0" cy="-20" r="4.5"/></g>`;
    }
    this.svg.innerHTML = s;
    this._repositionPopup(o);
  }
}

window.IranMap = IranMap;
window.IRAN_MAP_CONFIG = MAP_CONFIG;
})();
