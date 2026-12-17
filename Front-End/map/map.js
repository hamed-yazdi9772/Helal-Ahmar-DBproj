
/* =========================================
   CrisisRed - Crisis Map
   Main JavaScript
========================================= */


/* =========================================
   1. API Connection and Data
========================================= */

const API_BASE = "http://127.0.0.1:8000/api";

const ERROR_MESSAGES = {
    "Region not found": "منطقه موردنظر پیدا نشد.",
    "Duplicate need ids": "شناسه نیازها تکراری است.",
    "A need does not belong to this region": "یکی از نیازها متعلق به این منطقه نیست.",
    "A need that already has allocations cannot be removed":
        "نیازی که تخصیص دارد حذف نمی‌شود. فقط مقدار یا اولویت آن را ویرایش کنید.",
    "A region whose needs have allocations cannot be deleted":
        "این منطقه نیازهایی با تخصیص ثبت‌شده دارد و حذف نمی‌شود.",
    "Region could not be updated because of related data":
        "به‌دلیل وجود اطلاعات وابسته، ویرایش منطقه ممکن نشد.",
    "Region could not be deleted because of related data":
        "به‌دلیل وجود اطلاعات وابسته، حذف منطقه ممکن نشد."
};

async function api(path, options = {}) {
    let response;

    try {
        response = await fetch(API_BASE + path, {
            headers: { "Content-Type": "application/json" },
            ...options,
            body: options.body ? JSON.stringify(options.body) : undefined
        });
    } catch (error) {
        throw new Error(
            "اتصال به سرور برقرار نشد. مطمئن شوید بک‌اند اجرا شده است."
        );
    }

    if (response.status === 204) return null;

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        const detail = result.detail;

        if (Array.isArray(detail)) {
            throw new Error(
                "اطلاعات واردشده معتبر نیست: " +
                detail.map(item => item.msg).join("، ")
            );
        }

        throw new Error(
            ERROR_MESSAGES[detail] || detail || "ارتباط با سرور ناموفق بود."
        );
    }

    return result;
}

// داده‌ها از سرور خوانده می‌شوند
let regions = [];
let activeTeamsCount = 0;


/* =========================================
   3. Global Variables
========================================= */

let map = null;
let markers = [];
let selectedRegion = null;

let drawnItems = null;

let isDrawingRegion = false;
let pendingRegionLayer = null;
let editingRegionId = null;

const severityLabels = {
    critical: "بحرانی",
    high: "زیاد",
    medium: "متوسط",
    low: "کم"
};

const severityColors = {
    critical: "#E31E24",
    high: "#E89A32",
    medium: "#397BC5",
    low: "#27845C"
};


/* =========================================
   4. Helper Functions
========================================= */

function formatNumber(number) {
    return Number(number || 0).toLocaleString("fa-IR");
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[char];
    });
}

function getNeedStatus(need) {
    return need.status;
}

function getRegionUncoveredNeeds(region) {
    return (region.needs || []).filter(need => {
        return need.status === "uncovered";
    });
}

function getRegionCoverage(region) {
    return region.coverage;
}

function getRegionMarkerColor(region) {
    const uncovered = getRegionUncoveredNeeds(region);

    if (uncovered.length === 0) return "#27845C";

    const hasCritical = uncovered.some(
        need => need.priority === "critical"
    );

    if (hasCritical) return "#E31E24";

    const hasHigh = uncovered.some(
        need => need.priority === "high"
    );

    if (hasHigh) return "#E89A32";

    return "#397BC5";
}

function severityText(severity) {
    return severityLabels[severity] || "نامشخص";
}

function refreshIcons() {
    if (window.lucide) {
        lucide.createIcons();
    }
}

function refreshMapData() {
    filterRegions();
    updateStatistics();
    renderRegionsTable(
        getFilteredRegions()
    );
}

function getFilteredRegions() {
    const searchElement = document.getElementById("searchInput");
    const severityElement = document.getElementById("severityFilter");
    const needElement = document.getElementById("needFilter");

    if (!searchElement || !severityElement || !needElement) {
        return [...regions];
    }

    const searchValue = searchElement.value.trim().toLowerCase();
    const severityValue = severityElement.value;
    const needValue = needElement.value;

    return regions.filter(region => {
        const matchesSearch =
            region.name.toLowerCase().includes(searchValue) ||
            region.code.toLowerCase().includes(searchValue);

        const matchesSeverity =
            severityValue === "all" ||
            region.severity === severityValue;

        const matchesNeed =
            needValue === "all" ||
            getRegionCoverage(region) === needValue;

        return matchesSearch && matchesSeverity && matchesNeed;
    });
}


/* =========================================
   5. Initialize Map
========================================= */

function initializeMap() {
    const mapElement = document.getElementById("crisisMap");

    if (!mapElement) {
        console.error("Map element not found!");
        return;
    }

    if (typeof L === "undefined") {
        console.error("Leaflet library not loaded!");
        return;
    }

    map = L.map("crisisMap").setView(
        [35.6997, 51.3380],
        11
    );

    L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution: '&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
        }
    ).addTo(map);

    initializeDrawingTools();

    renderMarkers(regions);

    setTimeout(() => {
        map.invalidateSize();
    }, 300);
}


/* =========================================
   6. Create Map Markers
========================================= */

function createMarkerIcon(color) {
    return L.divIcon({
        className: "crisis-marker-container",
        html: `
            <div style="
                width: 19px;
                height: 19px;
                background: ${color};
                border: 3px solid white;
                border-radius: 50%;
                box-shadow: 0 2px 9px rgba(0,0,0,0.35);
            "></div>
        `,
        iconSize: [25, 25],
        iconAnchor: [12, 12]
    });
}

function renderMarkers(data) {
    if (!map) return;

    markers.forEach(marker => {
        map.removeLayer(marker);
    });

    markers = [];

    data.forEach(region => {
        const color = getRegionMarkerColor(region);

        const marker = L.marker(
            [region.lat, region.lng],
            {
                icon: createMarkerIcon(color)
            }
        ).addTo(map);

        marker.bindPopup(`
            <div style="min-width:140px;direction:rtl;text-align:right">
                <strong>${escapeHTML(region.name)}</strong>
                <hr>
                <div>کد منطقه: ${escapeHTML(region.code)}</div>
                <div>شدت بحران: ${severityText(region.severity)}</div>
                <div>تعداد نیازها: ${(region.needs || []).length}</div>
            </div>
        `);

        marker.on("click", () => {
            showRegionDetails(region.id);
        });

        markers.push(marker);
    });

    updateVisibleCount(data.length);
}


/* =========================================
   7. Show Region Details
========================================= */

function showRegionDetails(regionId) {
    const region = regions.find(
        item => item.id === regionId
    );

    if (!region) return;

    selectedRegion = region;

    const detailsPanel = document.getElementById("regionDetails");

    if (!detailsPanel) return;

    const detailsContent = detailsPanel.querySelector(".details-content");

    if (!detailsContent) return;

    const uncoveredNeeds = getRegionUncoveredNeeds(region);
    const coverage = getRegionCoverage(region);

    const needsHTML = (region.needs || []).map(need => {
        const allocated = need.allocatedQuantity;
        const status = getNeedStatus(need);

        const statusText = status === "covered"
            ? "تأمین‌شده"
            : "تأمین‌نشده";

        const statusColor = status === "covered"
            ? "#27845C"
            : "#E31E24";

        return `
            <div style="
                padding: 12px;
                border: 1px solid var(--border);
                border-radius: 10px;
                margin-bottom: 10px;
            ">
                <div style="
                    display:flex;
                    justify-content:space-between;
                    gap:8px;
                    margin-bottom:8px;
                ">
                    <strong>${escapeHTML(need.type)}</strong>

                    <span style="
                        color:${statusColor};
                        font-size:10px;
                        font-weight:700;
                    ">
                        ${statusText}
                    </span>
                </div>

                <div style="font-size:11px;color:var(--text-secondary)">
                    مقدار موردنیاز: ${formatNumber(need.quantity)}
                </div>

                <div style="font-size:11px;color:var(--text-secondary)">
                    مقدار تخصیص‌یافته: ${formatNumber(allocated)}
                </div>

                <div style="font-size:11px;color:var(--text-secondary)">
                    اولویت: ${severityText(need.priority)}
                </div>
            </div>
        `;
    }).join("");

    const incidentsHTML = (region.incidents || []).map(incident => {
        return `
            <div style="
                padding: 10px;
                background: var(--surface-soft);
                border-radius: 9px;
                margin-bottom: 8px;
                font-size: 11px;
            ">
                <strong>${escapeHTML(incident.type)}</strong>

                <div style="color:var(--text-secondary)">
                    شدت: ${escapeHTML(incident.severity)}
                    | زمان: ${escapeHTML(incident.time)}
                </div>
            </div>
        `;
    }).join("");

    const customActions = region.isCustom
        ? `
            <div style="
                display:flex;
                gap:8px;
                margin-bottom:18px;
            ">
                <button
                    type="button"
                    data-region-action="edit"
                    style="
                        flex:1;
                        padding:10px;
                        border:0;
                        border-radius:8px;
                        background:#397BC5;
                        color:white;
                        font-family:inherit;
                        cursor:pointer;
                    ">
                    <i data-lucide="pencil"></i>
                    ویرایش منطقه
                </button>

                <button
                    type="button"
                    data-region-action="delete"
                    style="
                        flex:1;
                        padding:10px;
                        border:0;
                        border-radius:8px;
                        background:#E31E24;
                        color:white;
                        font-family:inherit;
                        cursor:pointer;
                    ">
                    <i data-lucide="trash-2"></i>
                    حذف منطقه
                </button>
            </div>
        `
        : "";

    detailsContent.innerHTML = `
        <div style="margin-bottom:18px">

            <div style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                margin-bottom:15px;
            ">
                <strong style="font-size:16px">
                    ${escapeHTML(region.name)}
                </strong>

                <span style="
                    background:${coverage === "covered"
                        ? "rgba(39,132,92,0.12)"
                        : "rgba(227,30,36,0.11)"};
                    color:${coverage === "covered"
                        ? "#27845C"
                        : "#E31E24"};
                    padding:5px 9px;
                    border-radius:7px;
                    font-size:10px;
                ">
                    ${coverage === "covered"
                        ? "پوشش کامل"
                        : "نیازمند تأمین"}
                </span>
            </div>

            ${customActions}

            <div style="
                display:grid;
                grid-template-columns:1fr 1fr;
                gap:10px;
            ">
                <div style="
                    background:var(--surface-soft);
                    padding:12px;
                    border-radius:10px;
                ">
                    <small style="color:var(--text-secondary)">
                        کد منطقه
                    </small>

                    <strong style="display:block">
                        ${escapeHTML(region.code)}
                    </strong>
                </div>

                <div style="
                    background:var(--surface-soft);
                    padding:12px;
                    border-radius:10px;
                ">
                    <small style="color:var(--text-secondary)">
                        جمعیت
                    </small>

                    <strong style="display:block">
                        ${formatNumber(region.population)}
                    </strong>
                </div>
            </div>

            <div style="
                margin-top:12px;
                font-size:11px;
                color:var(--text-secondary);
            ">
                مختصات: ${region.lat} , ${region.lng}
            </div>

            <div style="
                margin-top:8px;
                font-size:11px;
                color:var(--text-secondary);
            ">
                شدت بحران: ${severityText(region.severity)}
            </div>

            ${region.description ? `
                <div style="
                    margin-top:10px;
                    padding:10px;
                    background:var(--surface-soft);
                    border-radius:9px;
                    font-size:11px;
                    line-height:1.9;
                ">
                    <strong>توضیحات منطقه:</strong>

                    <div style="color:var(--text-secondary)">
                        ${escapeHTML(region.description)}
                    </div>
                </div>
            ` : ""}
        </div>

        <div style="margin-bottom:20px">
            <h4 style="margin-bottom:12px">
                نیازهای منطقه
            </h4>

            ${needsHTML || "نیازی برای این منطقه ثبت نشده است."}

            <div style="
                padding:10px;
                background:rgba(227,30,36,0.07);
                border-radius:9px;
                color:var(--primary);
                font-size:11px;
                font-weight:600;
            ">
                تعداد نیازهای تأمین‌نشده:
                ${formatNumber(uncoveredNeeds.length)}
            </div>
        </div>

        <div>
            <h4 style="margin-bottom:12px">
                حادثه‌های ثبت‌شده
            </h4>

            ${incidentsHTML || "حادثه‌ای ثبت نشده است."}
        </div>
    `;

    detailsContent.querySelectorAll("[data-region-action]").forEach(button => {
        button.addEventListener("click", () => {
            const action = button.dataset.regionAction;

            if (action === "edit") {
                openRegionModal(region);
            }

            if (action === "delete") {
                deleteCustomRegion(region.id);
            }
        });
    });

    refreshIcons();
}


/* =========================================
   8. Reset Region Details
========================================= */

function resetRegionDetails() {
    selectedRegion = null;

    const detailsContent = document.querySelector(
        "#regionDetails .details-content"
    );

    if (!detailsContent) return;

    detailsContent.innerHTML = `
        <div class="empty-details">
            <div class="empty-icon">
                <i data-lucide="map-pinned"></i>
            </div>

            <strong>منطقه‌ای انتخاب نشده است</strong>

            <p>
                برای مشاهده اطلاعات، یکی از نشانگرهای
                روی نقشه را انتخاب کنید.
            </p>
        </div>
    `;

    refreshIcons();
}


/* =========================================
   9. Render Regions Table
========================================= */

function renderRegionsTable(data) {
    const tableBody = document.getElementById("regionsTable");

    if (!tableBody) return;

    if (data.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align:center;padding:25px">
                    منطقه‌ای پیدا نشد.
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = data.map(region => {
        const coverage = getRegionCoverage(region);
        const uncovered = getRegionUncoveredNeeds(region);

        const coverageText = coverage === "covered"
            ? "تأمین‌شده"
            : "تأمین‌نشده";

        const coverageColor = coverage === "covered"
            ? "#27845C"
            : "#E31E24";

        return `
            <tr>
                <td><strong>${escapeHTML(region.name)}</strong></td>
                <td>${severityText(region.severity)}</td>
                <td>${formatNumber((region.needs || []).length)}</td>
                <td>
                    <span style="color:${coverageColor};font-weight:700">
                        ${coverageText}
                        (${formatNumber(uncovered.length)})
                    </span>
                </td>
            </tr>
        `;
    }).join("");
}


/* =========================================
   10. Update Statistics
========================================= */

function updateStatistics() {
    const totalRegions = regions.length;

    const criticalRegions = regions.filter(region => {
        return region.severity === "critical";
    }).length;

    const unmetNeeds = regions.reduce((total, region) => {
        return total + getRegionUncoveredNeeds(region).length;
    }, 0);

    const totalElement = document.getElementById("totalRegions");
    const criticalElement = document.getElementById("criticalRegions");
    const unmetElement = document.getElementById("unmetNeeds");
    const teamsElement = document.getElementById("activeTeams");

    if (totalElement) totalElement.textContent = formatNumber(totalRegions);
    if (criticalElement) criticalElement.textContent = formatNumber(criticalRegions);
    if (unmetElement) unmetElement.textContent = formatNumber(unmetNeeds);
    if (teamsElement) teamsElement.textContent = formatNumber(activeTeamsCount);
}


/* =========================================
   11. Update Visible Map Count
========================================= */

function updateVisibleCount(count) {
    const element = document.getElementById("visibleCount");

    if (element) {
        element.textContent = `${formatNumber(count)} منطقه`;
    }
}


/* =========================================
   12. Filter Regions
========================================= */

function filterRegions() {
    const filteredRegions = getFilteredRegions();

    renderMarkers(filteredRegions);
    renderRegionsTable(filteredRegions);

    if (
        selectedRegion &&
        !filteredRegions.some(region => region.id === selectedRegion.id)
    ) {
        resetRegionDetails();
    }
}


/* =========================================
   13. Reset Filters
========================================= */

function resetFilters() {
    const searchElement = document.getElementById("searchInput");
    const severityElement = document.getElementById("severityFilter");
    const needElement = document.getElementById("needFilter");

    if (searchElement) searchElement.value = "";
    if (severityElement) severityElement.value = "all";
    if (needElement) needElement.value = "all";

    filterRegions();
}


/* =========================================
   14. Theme Toggle
========================================= */

function initializeTheme() {
    const themeToggle = document.getElementById("themeToggle");
    const savedTheme = localStorage.getItem("crisisred-theme");

    if (savedTheme === "dark") {
        document.body.classList.add("dark-theme");
    }

    updateThemeIcon();

    if (!themeToggle) return;

    themeToggle.addEventListener("click", () => {
        document.body.classList.toggle("dark-theme");

        const isDark = document.body.classList.contains("dark-theme");

        localStorage.setItem(
            "crisisred-theme",
            isDark ? "dark" : "light"
        );

        updateThemeIcon();
    });
}

function updateThemeIcon() {
    const themeToggle = document.getElementById("themeToggle");

    if (!themeToggle) return;

    const isDark = document.body.classList.contains("dark-theme");

    themeToggle.innerHTML = isDark
        ? '<i data-lucide="sun"></i>'
        : '<i data-lucide="moon"></i>';

    refreshIcons();
}


/* =========================================
   15. Sidebar Toggle
========================================= */

function initializeSidebar() {
    const toggle = document.getElementById("sidebarToggle");
    const sidebar = document.getElementById("sidebar");
    const closeButton = document.getElementById("sidebarClose");
    const backdrop = document.getElementById("sidebarBackdrop");

    if (!toggle || !sidebar) return;

    const isMobile = () => {
        return window.matchMedia("(max-width: 900px)").matches;
    };

    function openMobileSidebar() {
        sidebar.classList.add("open");
        document.body.classList.add("sidebar-open");
        toggle.setAttribute("aria-expanded", "true");
    }

    function closeMobileSidebar() {
        sidebar.classList.remove("open");
        document.body.classList.remove("sidebar-open");
        toggle.setAttribute("aria-expanded", "false");
    }

    toggle.addEventListener("click", () => {
        if (isMobile()) {
            if (sidebar.classList.contains("open")) {
                closeMobileSidebar();
            } else {
                openMobileSidebar();
            }
            return;
        }

        document.body.classList.toggle("sidebar-collapsed");

        setTimeout(() => {
            if (map) map.invalidateSize();
        }, 300);
    });

    if (closeButton) {
        closeButton.addEventListener("click", closeMobileSidebar);
    }

    if (backdrop) {
        backdrop.addEventListener("click", closeMobileSidebar);
    }

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && isMobile()) {
            closeMobileSidebar();
        }
    });

    sidebar.querySelectorAll(".nav-item").forEach(item => {
        item.addEventListener("click", () => {
            if (isMobile()) closeMobileSidebar();
        });
    });

    window.addEventListener("resize", () => {
        if (!isMobile()) closeMobileSidebar();
    });
}


/* =========================================
   16. Close Details
========================================= */

function initializeDetailsButton() {
    const closeButton = document.getElementById("closeDetails");

    if (!closeButton) return;

    closeButton.addEventListener("click", () => {
        resetRegionDetails();
    });
}


/* =========================================
   17. Locate User
========================================= */

function initializeLocateButton() {
    const locateButton = document.getElementById("locateBtn");

    if (!locateButton) return;

    locateButton.addEventListener("click", () => {
        if (!navigator.geolocation) {
            alert("مرورگر شما از موقعیت‌یابی پشتیبانی نمی‌کند.");
            return;
        }

        navigator.geolocation.getCurrentPosition(
            position => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;

                map.setView([lat, lng], 14);

                L.marker([lat, lng])
                    .addTo(map)
                    .bindPopup("موقعیت فعلی شما")
                    .openPopup();
            },
            () => {
                alert("دسترسی به موقعیت مکانی امکان‌پذیر نیست.");
            }
        );
    });
}


/* =========================================
   18. Fullscreen Map
========================================= */

function initializeFullscreen() {
    const button = document.getElementById("fullscreenBtn");
    const mapWrap = document.getElementById("mapWrap");

    if (!button || !mapWrap) return;

    button.addEventListener("click", async () => {
        try {
            if (!document.fullscreenElement) {
                await mapWrap.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }

            setTimeout(() => {
                if (map) map.invalidateSize();
            }, 300);
        } catch (error) {
            console.error("Fullscreen error:", error);
        }
    });

    document.addEventListener("fullscreenchange", () => {
        setTimeout(() => {
            if (map) map.invalidateSize();
        }, 200);
    });
}


/* =========================================
   19. Initialize Filters
========================================= */

function initializeFilters() {
    const searchElement = document.getElementById("searchInput");
    const severityElement = document.getElementById("severityFilter");
    const needElement = document.getElementById("needFilter");
    const resetButton = document.getElementById("resetFilters");

    if (searchElement) {
        searchElement.addEventListener("input", filterRegions);
    }

    if (severityElement) {
        severityElement.addEventListener("change", filterRegions);
    }

    if (needElement) {
        needElement.addEventListener("change", filterRegions);
    }

    if (resetButton) {
        resetButton.addEventListener("click", resetFilters);
    }
}


/* =========================================
   20. Drawing Tools
========================================= */

function initializeDrawingTools() {
    if (!map) return;

    if (typeof L.Control.Draw === "undefined") {
        console.error("Leaflet Draw library not loaded!");
        return;
    }

    drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);

    loadCustomRegions();

    const addRegionButton = document.getElementById("addRegionBtn");

    if (addRegionButton) {
        addRegionButton.addEventListener("click", startRegionDrawing);
    }

    map.on(L.Draw.Event.CREATED, handleRegionCreated);

    const drawControl = new L.Control.Draw({
        position: "topleft",

        draw: {
            polygon: false,
            rectangle: false,
            circle: false,
            circlemarker: false,
            marker: false,
            polyline: false
        },

        edit: {
            featureGroup: drawnItems,
            edit: false,
            remove: false
        }
    });

    map.addControl(drawControl);
}


/* =========================================
   21. Start Drawing Region
========================================= */

function startRegionDrawing() {
    if (!map) return;

    if (typeof L.Draw.Polygon === "undefined") {
        alert("ابزار رسم محدوده بارگذاری نشده است.");
        return;
    }

    if (isDrawingRegion || pendingRegionLayer) return;

    isDrawingRegion = true;

    const polygonDrawer = new L.Draw.Polygon(map, {
        allowIntersection: false,
        showArea: true,

        shapeOptions: {
            color: "#E31E24",
            weight: 3,
            fillColor: "#E31E24",
            fillOpacity: 0.2
        }
    });

    polygonDrawer.enable();
}


/* =========================================
   22. Modal Elements
========================================= */

function getModalElements() {
    return {
        modal: document.getElementById("regionModal"),
        form: document.getElementById("regionForm"),
        title: document.getElementById("regionModalTitle"),
        subtitle: document.getElementById("regionModalSubtitle"),

        name: document.getElementById("regionNameInput"),
        population: document.getElementById("regionPopulationInput"),
        severity: document.getElementById("regionSeverityInput"),
        description: document.getElementById("regionDescriptionInput"),

        needsList: document.getElementById("needsList"),
        incidentsList: document.getElementById("incidentsList"),

        error: document.getElementById("regionFormError"),
        saveButton: document.getElementById("saveRegionBtn")
    };
}


/* =========================================
   23. Open Region Modal
========================================= */

function openRegionModal(region = null) {
    const elements = getModalElements();

    if (!elements.modal || !elements.form) {
        console.error("Region modal elements not found.");
        return;
    }

    editingRegionId = region ? region.id : null;

    elements.form.reset();

    elements.needsList.innerHTML = "";
    elements.incidentsList.innerHTML = "";

    elements.error.hidden = true;
    elements.error.textContent = "";

    if (region) {
        elements.title.textContent = "ویرایش منطقه";
        elements.subtitle.textContent =
            "اطلاعات منطقه انتخاب‌شده را ویرایش کنید.";

        elements.saveButton.textContent = "ذخیره تغییرات";

        elements.name.value = region.name || "";
        elements.population.value = region.population ?? 0;
        elements.severity.value = region.severity || "medium";
        elements.description.value = region.description || "";

        (region.needs || []).forEach(need => {
            addNeedRow(need);
        });

        (region.incidents || []).forEach(incident => {
            addIncidentRow(incident);
        });

    } else {
        elements.title.textContent = "ثبت منطقه جدید";
        elements.subtitle.textContent =
            "اطلاعات محدوده و وضعیت امدادی را وارد کنید.";

        elements.saveButton.textContent = "ثبت منطقه";

        elements.severity.value = "medium";

        addNeedRow();
        addIncidentRow();
    }

    elements.modal.hidden = false;

    document.body.style.overflow = "hidden";

    refreshIcons();

    setTimeout(() => {
        elements.name.focus();
    }, 100);
}


/* =========================================
   24. Close Region Modal
========================================= */

function closeRegionModal(cancelDrawing = false) {
    const elements = getModalElements();

    if (!elements.modal) return;

    elements.modal.hidden = true;

    document.body.style.overflow = "";

    editingRegionId = null;

    if (cancelDrawing && pendingRegionLayer) {
        if (drawnItems) {
            drawnItems.removeLayer(pendingRegionLayer);
        }

        pendingRegionLayer = null;
    }

    elements.form?.reset();

    if (elements.needsList) {
        elements.needsList.innerHTML = "";
    }

    if (elements.incidentsList) {
        elements.incidentsList.innerHTML = "";
    }

    if (elements.error) {
        elements.error.hidden = true;
        elements.error.textContent = "";
    }
}


/* =========================================
   25. Dynamic Need Rows
========================================= */

function addNeedRow(need = {}) {
    const list = document.getElementById("needsList");

    if (!list) return;

    const row = document.createElement("div");
    row.className = "region-dynamic-item";

    if (need.id) {
        row.dataset.needId = need.id;
    }

    const typeField = document.createElement("div");
    typeField.className = "region-dynamic-field";

    const typeLabel = document.createElement("label");
    typeLabel.textContent = "نوع نیاز";

    const typeInput = document.createElement("input");
    typeInput.type = "text";
    typeInput.className = "need-type";
    typeInput.placeholder = "مثلاً آب آشامیدنی";
    typeInput.maxLength = 100;
    typeInput.value = need.type || "";

    typeField.append(typeLabel, typeInput);

    const quantityField = document.createElement("div");
    quantityField.className = "region-dynamic-field";

    const quantityLabel = document.createElement("label");
    quantityLabel.textContent = "مقدار موردنیاز";

    const quantityInput = document.createElement("input");
    quantityInput.type = "number";
    quantityInput.className = "need-quantity";
    quantityInput.min = "0";
    quantityInput.step = "1";
    quantityInput.placeholder = "تعداد";
    quantityInput.value = need.quantity ?? "";

    quantityField.append(quantityLabel, quantityInput);

    const priorityField = document.createElement("div");
    priorityField.className = "region-dynamic-field";

    const priorityLabel = document.createElement("label");
    priorityLabel.textContent = "اولویت";

    const prioritySelect = document.createElement("select");
    prioritySelect.className = "need-priority";

    prioritySelect.innerHTML = `
        <option value="critical">بحرانی</option>
        <option value="high">زیاد</option>
        <option value="medium">متوسط</option>
        <option value="low">کم</option>
    `;

    prioritySelect.value = need.priority || "medium";

    priorityField.append(priorityLabel, prioritySelect);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "region-remove-button";
    removeButton.setAttribute("aria-label", "حذف نیاز");
    removeButton.innerHTML = '<i data-lucide="trash-2"></i>';

    removeButton.addEventListener("click", () => {
        row.remove();
        refreshIcons();
    });

    row.append(
        typeField,
        quantityField,
        priorityField,
        removeButton
    );

    list.appendChild(row);

    refreshIcons();
}


/* =========================================
   26. Dynamic Incident Rows
========================================= */

function addIncidentRow(incident = {}) {
    const list = document.getElementById("incidentsList");

    if (!list) return;

    const row = document.createElement("div");
    row.className = "region-dynamic-item";

    const typeField = document.createElement("div");
    typeField.className = "region-dynamic-field";

    const typeLabel = document.createElement("label");
    typeLabel.textContent = "نوع حادثه";

    const typeInput = document.createElement("input");
    typeInput.type = "text";
    typeInput.className = "incident-type";
    typeInput.placeholder = "مثلاً زلزله";
    typeInput.maxLength = 100;
    typeInput.value = incident.type || "";

    typeField.append(typeLabel, typeInput);

    const severityField = document.createElement("div");
    severityField.className = "region-dynamic-field";

    const severityLabel = document.createElement("label");
    severityLabel.textContent = "شدت حادثه";

    const severitySelect = document.createElement("select");
    severitySelect.className = "incident-severity";

    severitySelect.innerHTML = `
        <option value="کم">کم</option>
        <option value="متوسط">متوسط</option>
        <option value="زیاد">زیاد</option>
        <option value="بحرانی">بحرانی</option>
    `;

    severitySelect.value = incident.severity || "متوسط";

    severityField.append(severityLabel, severitySelect);

    const timeField = document.createElement("div");
    timeField.className = "region-dynamic-field";

    const timeLabel = document.createElement("label");
    timeLabel.textContent = "زمان وقوع";

    const timeInput = document.createElement("input");
    timeInput.type = "text";
    timeInput.className = "incident-time";
    timeInput.placeholder = "مثلاً امروز";
    timeInput.maxLength = 100;
    timeInput.value = incident.time || "";

    timeField.append(timeLabel, timeInput);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "region-remove-button";
    removeButton.setAttribute("aria-label", "حذف حادثه");
    removeButton.innerHTML = '<i data-lucide="trash-2"></i>';

    removeButton.addEventListener("click", () => {
        row.remove();
        refreshIcons();
    });

    row.append(
        typeField,
        severityField,
        timeField,
        removeButton
    );

    list.appendChild(row);

    refreshIcons();
}


/* =========================================
   27. Read Modal Form
========================================= */

function readRegionForm() {
    const elements = getModalElements();

    const name = elements.name.value.trim();
    const populationValue = elements.population.value.trim();
    const severity = elements.severity.value;
    const description = elements.description.value.trim();

    if (!name) {
        return {
            error: "لطفاً نام منطقه را وارد کنید."
        };
    }

    if (
        populationValue !== "" &&
        (!Number.isInteger(Number(populationValue)) ||
            Number(populationValue) < 0)
    ) {
        return {
            error: "جمعیت باید یک عدد صحیح و نامنفی باشد."
        };
    }

    if (!Object.prototype.hasOwnProperty.call(severityLabels, severity)) {
        return {
            error: "شدت بحران انتخاب‌شده معتبر نیست."
        };
    }

    const needs = [];

    const needRows = elements.needsList.querySelectorAll(
        ".region-dynamic-item"
    );

    for (const row of needRows) {
        const type = row.querySelector(".need-type").value.trim();
        const quantityValue = row.querySelector(".need-quantity").value;
        const priority = row.querySelector(".need-priority").value;

        if (!type && quantityValue === "") {
            continue;
        }

        if (!type) {
            return {
                error: "برای هر نیاز، نوع آن را وارد کنید."
            };
        }

        if (
            quantityValue === "" ||
            !Number.isInteger(Number(quantityValue)) ||
            Number(quantityValue) < 0
        ) {
            return {
                error: `مقدار نیاز «${type}» باید عدد صحیح و نامنفی باشد.`
            };
        }

        needs.push({
            id: row.dataset.needId ? Number(row.dataset.needId) : undefined,
            type,
            quantity: Number(quantityValue),
            priority
        });
    }

    const incidents = [];

    const incidentRows = elements.incidentsList.querySelectorAll(
        ".region-dynamic-item"
    );

    for (const row of incidentRows) {
        const type = row.querySelector(".incident-type").value.trim();
        const severityValue = row.querySelector(".incident-severity").value;
        const time = row.querySelector(".incident-time").value.trim();

        if (!type && !time) {
            continue;
        }

        if (!type) {
            return {
                error: "برای هر حادثه، نوع آن را وارد کنید."
            };
        }

        if (!time) {
            return {
                error: `زمان وقوع حادثه «${type}» را وارد کنید.`
            };
        }

        incidents.push({
            type,
            severity: severityValue,
            time
        });
    }

    return {
        data: {
            name,
            population: populationValue === ""
                ? 0
                : Number(populationValue),
            severity,
            description,
            needs,
            incidents
        }
    };
}


/* =========================================
   28. Show Modal Error
========================================= */

function showRegionFormError(message) {
    const errorElement = document.getElementById("regionFormError");

    if (!errorElement) return;

    errorElement.textContent = message;
    errorElement.hidden = false;
}


/* =========================================
   29. Save Region Form
========================================= */

async function handleRegionFormSubmit(event) {
    event.preventDefault();

    const elements = getModalElements();
    const result = readRegionForm();

    if (result.error) {
        showRegionFormError(result.error);
        return;
    }

    const information = result.data;

    if (elements.saveButton) elements.saveButton.disabled = true;

    try {
        const saved = editingRegionId !== null
            ? await updateCustomRegion(editingRegionId, information)
            : await createCustomRegion(information);

        if (saved) closeRegionModal(false);
    } catch (error) {
        showRegionFormError(error.message);
    } finally {
        if (elements.saveButton) elements.saveButton.disabled = false;
    }
}


/* =========================================
   30. Handle New Polygon
========================================= */

function handleRegionCreated(event) {
    isDrawingRegion = false;

    pendingRegionLayer = event.layer;

    styleCustomRegion(pendingRegionLayer);

    openRegionModal();
}


/* =========================================
   31. Create Custom Region
========================================= */

async function createCustomRegion(information) {
    if (!pendingRegionLayer) return false;

    const layer = pendingRegionLayer;
    const center = layer.getBounds().getCenter();

    const saved = await api("/crisis-map/regions", {
        method: "POST",
        body: {
            name: information.name,
            population: information.population,
            severity: information.severity,
            description: information.description,
            lat: Number(center.lat.toFixed(6)),
            lng: Number(center.lng.toFixed(6)),
            geometry: layer.toGeoJSON().geometry,
            needs: information.needs,
            incidents: information.incidents
        }
    });

    layer.feature = {
        type: "Feature",
        properties: {
            id: saved.id,
            name: saved.name
        }
    };

    layer._crisisRegionId = saved.id;

    drawnItems.addLayer(layer);

    addCustomRegionPopup(layer, saved);

    regions.push(saved);

    pendingRegionLayer = null;

    resetFilters();
    updateStatistics();

    showRegionDetails(saved.id);

    map.setView(
        [saved.lat, saved.lng],
        13
    );

    return true;
}


/* =========================================
   32. Update Custom Region
========================================= */

async function updateCustomRegion(regionId, information) {
    const regionIndex = regions.findIndex(region => {
        return region.id === regionId && region.isCustom === true;
    });

    if (regionIndex === -1) return false;

    // lat, lng و geometry عمداً فرستاده نمی‌شوند تا تغییر نکنند
    const updatedRegion = await api(
        "/crisis-map/regions/" + regionId,
        {
            method: "PUT",
            body: {
                name: information.name,
                population: information.population,
                severity: information.severity,
                description: information.description,
                needs: information.needs,
                incidents: information.incidents
            }
        }
    );

    regions[regionIndex] = updatedRegion;

    const layer = findCustomRegionLayer(regionId);

    if (layer) {
        addCustomRegionPopup(layer, updatedRegion);
    }

    resetFilters();
    updateStatistics();

    showRegionDetails(regionId);

    return true;
}


/* =========================================
   33. Find Custom Region Layer
========================================= */

function findCustomRegionLayer(regionId) {
    if (!drawnItems) return null;

    let foundLayer = null;

    drawnItems.eachLayer(layer => {
        if (layer._crisisRegionId === regionId) {
            foundLayer = layer;
        }
    });

    return foundLayer;
}


/* =========================================
   34. Style Custom Region
========================================= */

function styleCustomRegion(layer) {
    layer.setStyle({
        color: "#E31E24",
        weight: 3,
        opacity: 0.9,
        fillColor: "#E31E24",
        fillOpacity: 0.2
    });
}


/* =========================================
   35. Custom Region Popup
========================================= */

function addCustomRegionPopup(layer, region) {
    const popupContent = document.createElement("div");
    popupContent.className = "custom-region-popup";

    const title = document.createElement("strong");
    title.textContent = region.name;

    const description = document.createElement("p");
    description.textContent =
        region.description || "توضیحاتی ثبت نشده است.";

    const info = document.createElement("p");
    info.textContent =
        `کد منطقه: ${region.code} | جمعیت: ${formatNumber(region.population)}`;

    const detailsButton = document.createElement("button");
    detailsButton.type = "button";
    detailsButton.textContent = "مشاهده جزئیات";

    detailsButton.style.cssText = `
        margin-top:8px;
        padding:7px 10px;
        border:0;
        border-radius:6px;
        background:#397BC5;
        color:white;
        cursor:pointer;
        font-family:inherit;
    `;

    detailsButton.addEventListener("click", () => {
        showRegionDetails(region.id);
        map.closePopup();
    });

    popupContent.append(
        title,
        description,
        info,
        detailsButton
    );

    layer.unbindPopup();
    layer.bindPopup(popupContent);
    layer._crisisRegionId = region.id;
}


/* =========================================
   36. Delete Custom Region
========================================= */

async function deleteCustomRegion(regionId) {
    const region = regions.find(item => item.id === regionId);

    if (!region || region.isCustom !== true) {
        return;
    }

    const confirmed = window.confirm(
        `آیا از حذف منطقه «${region.name}» مطمئن هستید؟\nاین عملیات قابل بازگشت نیست.`
    );

    if (!confirmed) return;

    try {
        await api("/crisis-map/regions/" + regionId, {
            method: "DELETE"
        });
    } catch (error) {
        alert(error.message);
        return;
    }

    const layer = findCustomRegionLayer(regionId);

    if (layer && drawnItems) {
        drawnItems.removeLayer(layer);
    }

    const regionIndex = regions.findIndex(item => {
        return item.id === regionId;
    });

    if (regionIndex !== -1) {
        regions.splice(regionIndex, 1);
    }

    if (selectedRegion && selectedRegion.id === regionId) {
        resetRegionDetails();
    }

    resetFilters();
    updateStatistics();
}


/* =========================================
   37. Draw Saved Regions On The Map
========================================= */

// مناطقی که هندسه (geometry) دارند از روی داده‌ی سرور روی نقشه رسم می‌شوند
function loadCustomRegions() {
    regions
        .filter(region => {
            return region.geometry &&
                region.geometry.type === "Polygon";
        })
        .forEach(region => {
            const feature = {
                type: "Feature",
                properties: {
                    id: region.id,
                    name: region.name
                },
                geometry: region.geometry
            };

            const layer = L.geoJSON(feature, {
                style: {
                    color: "#E31E24",
                    weight: 3,
                    opacity: 0.9,
                    fillColor: "#E31E24",
                    fillOpacity: 0.2
                }
            });

            layer.eachLayer(childLayer => {
                childLayer._crisisRegionId = region.id;

                drawnItems.addLayer(childLayer);

                addCustomRegionPopup(childLayer, region);
            });
        });
}


/* =========================================
   39. Initialize Region Modal
========================================= */

function initializeRegionModal() {
    const elements = getModalElements();

    if (!elements.modal || !elements.form) {
        console.error("Region modal HTML not found.");
        return;
    }

    const addNeedButton = document.getElementById("addNeedBtn");
    const addIncidentButton = document.getElementById("addIncidentBtn");

    const closeButton = document.getElementById("closeRegionModal");
    const cancelButton = document.getElementById("cancelRegionModal");

    if (addNeedButton) {
        addNeedButton.addEventListener("click", () => {
            addNeedRow();
        });
    }

    if (addIncidentButton) {
        addIncidentButton.addEventListener("click", () => {
            addIncidentRow();
        });
    }

    if (closeButton) {
        closeButton.addEventListener("click", () => {
            closeRegionModal(true);
        });
    }

    if (cancelButton) {
        cancelButton.addEventListener("click", () => {
            closeRegionModal(true);
        });
    }

    elements.form.addEventListener(
        "submit",
        handleRegionFormSubmit
    );

    elements.modal.addEventListener("click", event => {
        if (event.target === elements.modal) {
            closeRegionModal(true);
        }
    });

    document.addEventListener("keydown", event => {
        if (
            event.key === "Escape" &&
            !elements.modal.hidden
        ) {
            closeRegionModal(true);
        }
    });
}


/* =========================================
   40. Initialize Application
========================================= */

const ACTIVITY_STYLES = {
    incident: ["alert-circle", "red"],
    need: ["alert-circle", "red"],
    allocation: ["check-circle-2", "green"],
    team: ["users", "blue"]
};

async function loadActivities() {
    const container = document.getElementById("mapActivities");

    if (!container) return;

    try {
        const list = await api("/crisis-map/activities?limit=5");

        container.innerHTML = list.map(item => {
            const [icon, tone] =
                ACTIVITY_STYLES[item.type] || ["activity", "blue"];

            return `
                <div class="activity-item">
                    <div class="activity-icon ${tone}">
                        <i data-lucide="${icon}"></i>
                    </div>

                    <div>
                        <strong>${escapeHTML(item.title)}</strong>
                        <span>${escapeHTML(item.description)}</span>
                    </div>
                </div>
            `;
        }).join("");

        refreshIcons();
    } catch (error) {
        container.innerHTML = "";
    }
}

async function loadSummary() {
    try {
        const summary = await api("/crisis-map/summary");
        activeTeamsCount = summary.activeTeams;
    } catch (error) {
        activeTeamsCount = 0;
    }
}

async function initializeApplication() {
    initializeTheme();

    // اول داده از سرور خوانده می‌شود، بعد نقشه ساخته می‌شود
    try {
        regions = await api("/crisis-map/regions");
    } catch (error) {
        alert("اتصال به سرور برقرار نشد: " + error.message);
    }

    await loadSummary();

    initializeMap();

    updateStatistics();

    renderRegionsTable(regions);

    initializeFilters();

    initializeSidebar();

    initializeDetailsButton();

    initializeLocateButton();

    initializeFullscreen();

    initializeRegionModal();

    refreshIcons();

    loadActivities();

    console.log(
        "CrisisRed application initialized successfully."
    );
}


/* =========================================
   41. Start Application
========================================= */

document.addEventListener(
    "DOMContentLoaded",
    initializeApplication
);
