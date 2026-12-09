/* ==================================================
   CRISIS MANAGEMENT SYSTEM — layout.js
   منطق مشترک قالب: تم روشن/تیره، منوی کشویی (Sidebar) و آیکون‌های Lucide
   در همه صفحات از همین فایل استفاده می‌شود؛ هیچ صفحه‌ای نسخه مستقل ندارد.
================================================== */
(function () {
  "use strict";

  var THEME_KEY = "crisis-management-theme";   // کلید مشترک کل پروژه
  var root = document.documentElement;
  var body = document.body;
  var $ = function (selector) { return document.querySelector(selector); };

  /* ---------- آیکون‌ها ---------- */
  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  }

  /* ---------- تم ---------- */
  function applyTheme(theme, persist) {
    var isDark = theme === "dark";
    root.dataset.theme = isDark ? "dark" : "light";

    var toggle = $("#themeToggle");
    if (toggle) {
      toggle.setAttribute("aria-label", isDark ? "فعال‌سازی حالت روشن" : "فعال‌سازی حالت تیره");
      toggle.setAttribute("title", isDark ? "حالت روشن" : "حالت تیره");
      toggle.setAttribute("aria-pressed", String(isDark));
      var icon = toggle.querySelector(".theme-toggle-icon");
      if (icon) icon.innerHTML = '<i data-lucide="' + (isDark ? "sun" : "moon") + '"></i>';
      var label = toggle.querySelector(".theme-toggle-label");
      if (label) label.textContent = isDark ? "حالت روشن" : "حالت تیره";
    }

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isDark ? "#171316" : "#E31E24");

    if (persist) {
      try { localStorage.setItem(THEME_KEY, isDark ? "dark" : "light"); }
      catch (error) { /* اگر localStorage در دسترس نبود، تم فقط در همین صفحه اعمال می‌شود */ }
    }
    refreshIcons();
  }

  function initTheme() {
    applyTheme(root.dataset.theme === "dark" ? "dark" : "light", false);
    var toggle = $("#themeToggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true);
      });
    }
    // همگام‌سازی با تب‌های دیگر
    window.addEventListener("storage", function (event) {
      if (event.key === THEME_KEY) applyTheme(event.newValue === "dark" ? "dark" : "light", false);
    });
  }

  /* ---------- Sidebar ---------- */
  function initSidebar() {
    var sidebar = $("#sidebar");
    var toggle = $("#sidebarToggle");
    var closeButton = $("#sidebarClose");
    var backdrop = $("#sidebarBackdrop");
    if (!sidebar || !toggle) return;

    var isMobile = function () { return window.matchMedia("(max-width: 900px)").matches; };

    function openDrawer() {
      sidebar.classList.add("open");
      body.classList.add("sidebar-open");
      toggle.setAttribute("aria-expanded", "true");
      if (closeButton) closeButton.focus();
    }
    function closeDrawer(returnFocus) {
      if (!sidebar.classList.contains("open")) return;
      sidebar.classList.remove("open");
      body.classList.remove("sidebar-open");
      toggle.setAttribute("aria-expanded", "false");
      if (returnFocus) toggle.focus();
    }

    toggle.setAttribute("aria-expanded", isMobile() ? "false" : "true");
    toggle.addEventListener("click", function () {
      if (isMobile()) {
        if (sidebar.classList.contains("open")) closeDrawer(true); else openDrawer();
        return;
      }
      var collapsed = body.classList.toggle("sidebar-collapsed");
      toggle.setAttribute("aria-expanded", String(!collapsed));
      // نقشه‌ها و نمودارها بعد از تغییر عرض باید اندازه خود را بازنگری کنند
      setTimeout(function () { window.dispatchEvent(new Event("resize")); }, 320);
    });

    if (closeButton) closeButton.addEventListener("click", function () { closeDrawer(true); });
    if (backdrop) backdrop.addEventListener("click", function () { closeDrawer(true); });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isMobile()) closeDrawer(true);
    });
    sidebar.querySelectorAll(".nav-item").forEach(function (item) {
      item.addEventListener("click", function () { if (isMobile()) closeDrawer(false); });
    });
    window.addEventListener("resize", function () {
      if (!isMobile()) closeDrawer(false);
    });
  }

  /* ---------- اطلاعات کاربر واردشده ---------- */
  function initHeaderUser() {
    var nameElement = $("#headerUserName");
    var roleElement = $("#headerUserRole");

    if (!nameElement || !roleElement) return;

    try {
      var user = JSON.parse(sessionStorage.getItem("authUser") || "null");

      if (!user) return;

      nameElement.textContent = user.name || "کاربر";

      var roles = {
        crisis_manager: "مدیر بحران",
        volunteer: "داوطلب"
      };

      roleElement.textContent = "(" + (roles[user.role] || "کاربر") + ")";
    } catch (error) {
      console.error("خطا در دریافت اطلاعات کاربر:", error);
    }
  }

  function init() {
    initTheme();
    initSidebar();
    refreshIcons();
    initHeaderUser();
  }

  window.CrisisUI = { refreshIcons: refreshIcons, applyTheme: applyTheme };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
