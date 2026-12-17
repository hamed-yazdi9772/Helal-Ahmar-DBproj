/* =========================================
   CRISIS RED - TEAMS PAGE
========================================= */

"use strict";


/* =========================================
   API Connection
========================================= */

const API_BASE = "http://127.0.0.1:8000/api";

const ERROR_MESSAGES = {
    "Team already has a leader": "این تیم از قبل سرپرست دارد.",
    "Volunteer is already a member of a team": "این داوطلب قبلاً عضو یک تیم شده است.",
    "Team code already exists": "این کد تیم قبلاً ثبت شده است.",
    "Team not found": "تیم موردنظر پیدا نشد.",
    "Volunteer not found": "داوطلب موردنظر پیدا نشد.",
    "Member not found in this team": "این عضو در این تیم وجود ندارد.",
    "Promote another member to leader before removing the current leader":
        "ابتدا یکی از اعضای دیگر را سرپرست کنید؛ سپس می‌توانید سرپرست فعلی را حذف کنید."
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

        throw new Error("اتصال به سرور برقرار نشد. مطمئن شوید بک‌اند اجرا شده است.");

    }

    if (response.status === 204) return null;

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {

        const detail = result.detail;

        if (Array.isArray(detail)) {

            const codeError = detail.some(item =>
                Array.isArray(item.loc) && item.loc.includes("code")
            );

            throw new Error(
                codeError
                    ? "کد تیم فقط می‌تواند شامل حروف انگلیسی، عدد، - و _ و حداکثر ۲۰ کاراکتر باشد."
                    : "اطلاعات واردشده معتبر نیست."
            );

        }

        throw new Error(
            ERROR_MESSAGES[detail] || detail || "ارتباط با سرور ناموفق بود."
        );

    }

    return result;

}


/* =========================================
   Data (loaded from the server)
========================================= */

let teams = [];
let volunteers = [];
let activities = [];

let selectedTeamId = null;


const ACTIVITY_STYLES = {
    "ایجاد تیم جدید": ["users-round", "blue"],
    "ویرایش تیم": ["pencil", "blue"],
    "افزودن داوطلب به تیم": ["user-plus", "green"],
    "تغییر سرپرست تیم": ["shield-check", "red"],
    "حذف عضو از تیم": ["user-round-x", "red"],
    "حذف تیم": ["trash-2", "red"]
};


/* =========================================
   Helpers
========================================= */

const fa = value =>
    Number(value).toLocaleString("fa-IR");


function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, char => {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[char];

    });

}


function refreshIcons() {

    if (
        window.lucide &&
        typeof window.lucide.createIcons === "function"
    ) {
        window.lucide.createIcons();
    }

}


function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }

}


function showToast(message) {

    const toast = document.getElementById("toastMessage");
    const toastText = document.getElementById("toastText");

    if (!toast || !toastText) return;

    toastText.textContent = message;

    toast.classList.add("show");

    window.setTimeout(() => {
        toast.classList.remove("show");
    }, 2600);

}


function getSearchValue() {

    return document.getElementById("teamSearch")?.value || "";

}


/* =========================================
   Status Helpers
========================================= */

function getStatusText(status) {

    const labels = {
        active: "فعال",
        standby: "آماده‌باش",
        inactive: "غیرفعال"
    };

    return labels[status] || "نامشخص";

}


function getStatusClass(status) {

    const classes = {
        active: "active",
        standby: "standby",
        inactive: "inactive"
    };

    return classes[status] || "inactive";

}


/* =========================================
   Statistics
========================================= */

function renderStatistics() {

    const totalTeams = teams.length;

    const activeTeams = teams.filter(team =>
        team.status === "active"
    ).length;

    const totalMembers = teams.reduce((total, team) => {
        return total + team.members.length;
    }, 0);

    const totalLeaders = teams.reduce((total, team) => {

        return total + team.members.filter(member =>
            member.role === "leader"
        ).length;

    }, 0);


    setText("totalTeams", fa(totalTeams));
    setText("activeTeams", fa(activeTeams));
    setText("totalMembers", fa(totalMembers));
    setText("totalLeaders", fa(totalLeaders));

    setText("teamCountLabel", `${fa(totalTeams)} تیم`);

}


/* =========================================
   Render Team Cards
========================================= */

function renderTeams(searchValue = "") {

    const grid = document.getElementById("teamsGrid");
    const emptyState = document.getElementById("emptyState");

    if (!grid || !emptyState) return;


    const query = searchValue.trim().toLowerCase();


    const filteredTeams = teams.filter(team => {

        return (
            team.name.toLowerCase().includes(query) ||
            team.code.toLowerCase().includes(query)
        );

    });


    grid.innerHTML = filteredTeams.map(team => {

        const leaders = team.members.filter(member =>
            member.role === "leader"
        );

        const previewMembers = team.members.slice(0, 3);

        const extraMembers = Math.max(
            0,
            team.members.length - previewMembers.length
        );


        const avatars = previewMembers.map(member => {

            const firstLetter = member.fullName.trim().charAt(0);

            return `
                <div
                    class="member-avatar"
                    title="${escapeHTML(member.fullName)}">

                    ${escapeHTML(firstLetter)}

                </div>
            `;

        }).join("");


        const moreAvatar = extraMembers > 0
            ? `<div class="member-avatar more">+${fa(extraMembers)}</div>`
            : "";


        return `

            <article class="team-card">

                <div class="team-card-top">

                    <div class="team-identity">

                        <div class="team-icon">
                            <i data-lucide="users-round"></i>
                        </div>

                        <div class="team-name">

                            <h4>${escapeHTML(team.name)}</h4>

                            <span>${escapeHTML(team.code)}</span>

                        </div>

                    </div>


                    <span class="team-status ${getStatusClass(team.status)}">
                        ${getStatusText(team.status)}
                    </span>

                </div>


                <p class="team-description">
                    ${escapeHTML(team.description)}
                </p>


                <div class="team-card-info">

                    <div class="team-info-item">

                        <i data-lucide="users"></i>

                        <div>
                            <span>تعداد اعضا</span>
                            <strong>${fa(team.members.length)} نفر</strong>
                        </div>

                    </div>


                    <div class="team-info-item">

                        <i data-lucide="shield-check"></i>

                        <div>
                            <span>سرپرستان</span>
                            <strong>${fa(leaders.length)} نفر</strong>
                        </div>

                    </div>

                </div>


                <div class="team-card-footer">

                    <div class="team-members-preview">
                        ${avatars}
                        ${moreAvatar}
                    </div>


                    <div class="team-card-actions">

                        <button
                            type="button"
                            class="team-delete-btn"
                            data-delete-team="${team.id}"
                            aria-label="حذف تیم ${escapeHTML(team.name)}"
                            title="حذف تیم">

                            <i data-lucide="trash-2"></i>

                        </button>


                        <button
                            type="button"
                            class="team-details-btn"
                            data-team="${team.id}">

                            مشاهده جزئیات
                            <i data-lucide="arrow-left"></i>

                        </button>

                    </div>

                </div>

            </article>

        `;

    }).join("");


    emptyState.hidden = filteredTeams.length !== 0;

    renderStatistics();

    refreshIcons();

}


/* =========================================
   Activities
========================================= */

function renderActivities() {

    const container = document.getElementById("teamActivities");

    if (!container) return;


    container.innerHTML = activities.map(item => `

        <div class="activity-item">

            <div class="activity-icon ${item.tone}">
                <i data-lucide="${item.icon}"></i>
            </div>

            <div>
                <strong>${escapeHTML(item.title)}</strong>
                <span>${escapeHTML(item.detail)}</span>
            </div>

        </div>

    `).join("");


    refreshIcons();

}


async function loadTeams() {

    try {

        teams = await api("/teams");

    } catch (error) {

        showToast(error.message);

    }

    renderTeams(getSearchValue());

}


async function loadActivities() {

    try {

        const list = await api("/teams/activities?limit=5");

        activities = list.map(item => {

            const [icon, tone] =
                ACTIVITY_STYLES[item.title] || ["users-round", "green"];

            return {
                icon,
                tone,
                title: item.title,
                detail: item.description
            };

        });

    } catch (error) {

        activities = [];

    }

    renderActivities();

}


async function loadVolunteers() {

    try {

        volunteers = await api("/teams/volunteers/available");

    } catch (error) {

        volunteers = [];

        showToast(error.message);

    }

    renderVolunteerOptions();

}


function replaceTeam(updated) {

    const index = teams.findIndex(item => item.id === updated.id);

    if (index === -1) {
        teams.unshift(updated);
    } else {
        teams[index] = updated;
    }

}


function refreshTeamViews(team) {

    renderMembers(team);

    renderTeamSummary(team);

    renderTeams(getSearchValue());

}


/* =========================================
   Modal Functions
========================================= */

function openModal(id) {

    const modal = document.getElementById(id);

    if (!modal) return;

    modal.hidden = false;

    document.body.style.overflow = "hidden";

    refreshIcons();

}


function closeModal(id) {

    const modal = document.getElementById(id);

    if (!modal) return;

    modal.hidden = true;

    const anotherOpen = document.querySelector(
        ".modal-overlay:not([hidden])"
    );

    if (!anotherOpen) {
        document.body.style.overflow = "";
    }

}


function initializeModals() {

    document.querySelectorAll("[data-close]").forEach(button => {

        button.addEventListener("click", () => {

            closeModal(button.dataset.close);

        });

    });


    document.querySelectorAll(".modal-overlay").forEach(modal => {

        modal.addEventListener("click", event => {

            if (event.target === modal) {
                closeModal(modal.id);
            }

        });

    });


    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {

            document.querySelectorAll(".modal-overlay").forEach(modal => {

                if (!modal.hidden) {
                    closeModal(modal.id);
                }

            });

        }

    });

}


/* =========================================
   Create New Team
========================================= */

function initializeCreateTeam() {

    const addButton = document.getElementById("addTeamBtn");
    const form = document.getElementById("teamForm");

    if (!addButton || !form) return;


    addButton.addEventListener("click", () => {

        form.reset();

        openModal("teamModal");

    });


    form.addEventListener("submit", async event => {

        event.preventDefault();


        const code = document.getElementById("teamCode").value.trim();

        const name = document.getElementById("teamName").value.trim();

        const status = document.getElementById("teamStatus").value;


        if (!name) {

            showToast("لطفاً نام تیم را وارد کنید.");

            return;

        }


        if (code && !/^[A-Za-z0-9][A-Za-z0-9_-]{0,19}$/.test(code)) {

            showToast(
                "کد تیم فقط می‌تواند شامل حروف انگلیسی، عدد، - و _ و حداکثر ۲۰ کاراکتر باشد."
            );

            return;

        }


        const submitButton = form.querySelector('button[type="submit"]');

        if (submitButton) submitButton.disabled = true;


        try {

            await api("/teams", {
                method: "POST",
                body: {
                    code: code || null,
                    name,
                    status,
                    description: "تیم امدادی ثبت‌شده در سامانه"
                }
            });

            await loadTeams();

            await loadActivities();

            closeModal("teamModal");

            showToast("تیم جدید با موفقیت ایجاد شد.");

        } catch (error) {

            showToast(error.message);

        } finally {

            if (submitButton) submitButton.disabled = false;

        }

    });

}


/* =========================================
   Volunteer Select
========================================= */

function renderVolunteerOptions() {

    const select = document.getElementById("volunteerSelect");

    if (!select) return;


    select.innerHTML = `

        <option value="">انتخاب داوطلب</option>

        ${volunteers.map(volunteer => `

            <option value="${volunteer.id}">
                ${escapeHTML(volunteer.fullName)}
            </option>

        `).join("")}

    `;

}


/* =========================================
   Team Details
========================================= */

async function openTeamDetails(teamId) {

    const team = teams.find(item =>
        item.id === teamId
    );

    if (!team) return;


    selectedTeamId = teamId;


    setText("detailsTeamName", team.name);

    setText("detailsTeamCode", `کد تیم: ${team.code}`);


    renderTeamSummary(team);

    renderMembers(team);


    const dateInput = document.getElementById("membershipDate");

    if (dateInput) {
        dateInput.value = new Date().toISOString().slice(0, 10);
    }


    openModal("detailsModal");


    // فهرست داوطلبان آزاد هر بار از سرور خوانده می‌شود
    await loadVolunteers();

}


function renderTeamSummary(team) {

    const summary = document.getElementById("teamDetailsSummary");

    if (!summary) return;


    const leaders = team.members.filter(member =>
        member.role === "leader"
    );


    summary.innerHTML = `

        <div class="detail-summary-item">

            <span>وضعیت تیم</span>

            <strong>${getStatusText(team.status)}</strong>

        </div>


        <div class="detail-summary-item">

            <span>تعداد اعضا</span>

            <strong>${fa(team.members.length)} نفر</strong>

        </div>


        <div class="detail-summary-item">

            <span>سرپرستان</span>

            <strong>${fa(leaders.length)} نفر</strong>

        </div>

    `;

}


/* =========================================
   Render Members
========================================= */

function renderMembers(team) {

    const list = document.getElementById("membersList");

    if (!list) return;


    setText("memberCount", `${fa(team.members.length)} عضو`);


    if (team.members.length === 0) {

        list.innerHTML = `

            <div class="no-members">
                هنوز داوطلبی به این تیم اضافه نشده است.
            </div>

        `;

        refreshIcons();

        return;

    }


    list.innerHTML = team.members.map(member => {

        const isLeader = member.role === "leader";

        const roleText = isLeader ? "سرپرست" : "عضو";

        const roleClass = isLeader ? "leader" : "";


        return `

            <div class="member-row">

                <div class="member-row-avatar">
                    <i data-lucide="user-round"></i>
                </div>


                <div class="member-row-info">

                    <strong>${escapeHTML(member.fullName)}</strong>

                    <span>
                        تاریخ عضویت:
                        ${escapeHTML(member.joinedAt)}
                    </span>

                </div>


                <div class="member-row-actions">

                    ${!isLeader ? `

                        <button
                            type="button"
                            class="member-promote-btn"
                            data-promote-member="${member.personId}"
                            title="تعیین به‌عنوان سرپرست"
                            aria-label="تعیین ${escapeHTML(member.fullName)} به‌عنوان سرپرست">

                            <i data-lucide="shield-check"></i>
                            <span>سرپرست‌کردن</span>

                        </button>

                    ` : ""}


                    <span class="role-badge ${roleClass}">
                        ${roleText}
                    </span>


                    <button
                        type="button"
                        class="member-remove-btn"
                        data-remove-member="${member.personId}"
                        title="حذف عضو از تیم"
                        aria-label="حذف ${escapeHTML(member.fullName)} از تیم">

                        <i data-lucide="user-round-x"></i>

                    </button>

                </div>

            </div>

        `;

    }).join("");


    refreshIcons();

}


/* =========================================
   Add Volunteer To Team
========================================= */

function initializeAddMember() {

    const form = document.getElementById("memberForm");

    if (!form) return;


    form.addEventListener("submit", async event => {

        event.preventDefault();


        const team = teams.find(item =>
            item.id === selectedTeamId
        );

        if (!team) return;


        const volunteerId = Number(
            document.getElementById("volunteerSelect").value
        );

        const role = document.getElementById("memberRole").value;

        const date = document.getElementById("membershipDate").value;


        if (!volunteerId || !date) {

            showToast("لطفاً اطلاعات عضویت را کامل کنید.");

            return;

        }


        try {

            const updated = await api(
                "/teams/" + selectedTeamId + "/members",
                {
                    method: "POST",
                    body: {
                        personId: volunteerId,
                        role,
                        joinedAt: date
                    }
                }
            );

            replaceTeam(updated);

            refreshTeamViews(updated);

            await loadVolunteers();

            await loadActivities();


            form.reset();

            document.getElementById("membershipDate").value =
                new Date().toISOString().slice(0, 10);


            showToast("داوطلب با موفقیت به تیم اضافه شد.");

        } catch (error) {

            showToast(error.message);

        }

    });

}


/* =========================================
   Delete Team
========================================= */

async function deleteTeam(teamId) {

    const team = teams.find(item =>
        item.id === teamId
    );

    if (!team) return;


    const memberCount = team.members.length;


    const message = memberCount > 0

        ? `آیا از حذف تیم «${team.name}» مطمئن هستید؟

این تیم ${fa(memberCount)} عضو دارد.
اعضا از فهرست داوطلبان حذف نمی‌شوند، اما عضویت آن‌ها در این تیم پاک می‌شود.`

        : `آیا از حذف تیم «${team.name}» مطمئن هستید؟`;


    if (!window.confirm(message)) return;


    try {

        await api("/teams/" + teamId, { method: "DELETE" });

        teams = teams.filter(item =>
            item.id !== teamId
        );


        // اگر جزئیات همین تیم باز است، پنجره بسته شود
        if (selectedTeamId === teamId) {

            closeModal("detailsModal");

            selectedTeamId = null;

        }


        renderTeams(getSearchValue());

        await loadVolunteers();

        await loadActivities();


        showToast("تیم با موفقیت حذف شد.");

    } catch (error) {

        showToast(error.message);

    }

}


/* =========================================
   Remove Member From Team
========================================= */

async function removeMember(teamId, personId) {

    const team = teams.find(item =>
        item.id === teamId
    );

    if (!team) return;


    const member = team.members.find(item =>
        item.personId === personId
    );

    if (!member) return;


    // سرپرست تیم تا زمانی که سرپرست دیگری تعیین نشده حذف نمی‌شود
    if (member.role === "leader") {

        showToast(
            "ابتدا یکی از اعضای دیگر را سرپرست کنید؛ سپس می‌توانید سرپرست فعلی را حذف کنید."
        );

        return;

    }


    const confirmed = window.confirm(

        `آیا می‌خواهید «${member.fullName}» را از تیم «${team.name}» خارج کنید؟

اطلاعات او در فهرست داوطلبان باقی می‌ماند.`

    );


    if (!confirmed) return;


    try {

        const updated = await api(
            "/teams/" + teamId + "/members/" + personId,
            { method: "DELETE" }
        );

        replaceTeam(updated);

        refreshTeamViews(updated);

        await loadVolunteers();

        await loadActivities();


        showToast("عضو با موفقیت از تیم خارج شد.");

    } catch (error) {

        showToast(error.message);

    }

}


/* =========================================
   Promote Member To Team Leader
========================================= */

async function promoteMember(teamId, personId) {

    const team = teams.find(item =>
        item.id === teamId
    );

    if (!team) return;


    const member = team.members.find(item =>
        item.personId === personId
    );

    if (!member || member.role === "leader") return;


    const currentLeader = team.members.find(item =>
        item.role === "leader"
    );


    const confirmationText = currentLeader

        ? `سرپرستی تیم «${team.name}» از ${currentLeader.fullName} به ${member.fullName} منتقل شود؟`

        : `${member.fullName} به‌عنوان سرپرست تیم «${team.name}» تعیین شود؟`;


    if (!window.confirm(confirmationText)) return;


    try {

        const updated = await api(
            "/teams/" + teamId + "/members/" + personId + "/leader",
            { method: "PATCH" }
        );

        replaceTeam(updated);

        refreshTeamViews(updated);

        await loadActivities();


        showToast("سرپرست تیم با موفقیت تغییر کرد.");

    } catch (error) {

        showToast(error.message);

    }

}


/* =========================================
   Search
========================================= */

function initializeSearch() {

    const searchInput = document.getElementById("teamSearch");

    const resetButton = document.getElementById("resetSearch");


    if (searchInput) {

        searchInput.addEventListener("input", () => {

            renderTeams(searchInput.value);

        });

    }


    if (resetButton) {

        resetButton.addEventListener("click", () => {

            if (searchInput) {
                searchInput.value = "";
            }

            renderTeams();

        });

    }

}


/* =========================================
   Team Card Events
========================================= */

function initializeTeamCards() {

    const grid = document.getElementById("teamsGrid");

    if (!grid) return;


    grid.addEventListener("click", event => {

        // حذف تیم
        const deleteButton = event.target.closest(
            "[data-delete-team]"
        );


        if (deleteButton) {

            event.stopPropagation();

            deleteTeam(Number(deleteButton.dataset.deleteTeam));

            return;

        }


        // مشاهده جزئیات تیم
        const detailsButton = event.target.closest(
            "[data-team]"
        );


        if (detailsButton) {

            openTeamDetails(Number(detailsButton.dataset.team));

        }

    });

}


/* =========================================
   Member Row Actions
========================================= */

function initializeMemberActions() {

    const list = document.getElementById("membersList");

    if (!list) return;


    list.addEventListener("click", event => {

        // حذف عضو
        const removeButton = event.target.closest(
            "[data-remove-member]"
        );


        if (removeButton) {

            const memberId = Number(
                removeButton.dataset.removeMember
            );

            removeMember(selectedTeamId, memberId);

            return;

        }


        // تغییر سرپرست
        const promoteButton = event.target.closest(
            "[data-promote-member]"
        );


        if (promoteButton) {

            const memberId = Number(
                promoteButton.dataset.promoteMember
            );

            promoteMember(selectedTeamId, memberId);

        }

    });

}


/* =========================================
   Theme
========================================= */

function initializeTheme() {

    const themeButton = document.getElementById("themeToggle");

    if (!themeButton) return;


    try {

        if (localStorage.getItem("crisisred-theme") === "dark") {

            document.body.classList.add("dark-theme");

        }

    } catch (error) { }


    function updateThemeIcon() {

        themeButton.innerHTML =

            document.body.classList.contains("dark-theme")

                ? '<i data-lucide="sun"></i>'

                : '<i data-lucide="moon"></i>';


        refreshIcons();

    }


    updateThemeIcon();


    themeButton.addEventListener("click", () => {

        document.body.classList.toggle("dark-theme");


        try {

            localStorage.setItem(
                "crisisred-theme",

                document.body.classList.contains("dark-theme")
                    ? "dark"
                    : "light"
            );

        } catch (error) { }


        updateThemeIcon();

    });

}


/* =========================================
   Sidebar
========================================= */

function initializeSidebar() {

    const sidebar = document.getElementById("sidebar");

    const toggle = document.getElementById("sidebarToggle");

    const closeButton = document.getElementById("sidebarClose");

    const backdrop = document.getElementById("sidebarBackdrop");


    if (!sidebar || !toggle) return;


    const isMobile = () =>
        window.matchMedia("(max-width: 900px)").matches;


    function closeMobileMenu() {

        sidebar.classList.remove("open");

        document.body.classList.remove("sidebar-open");

        toggle.setAttribute("aria-expanded", "false");

    }


    function openMobileMenu() {

        sidebar.classList.add("open");

        document.body.classList.add("sidebar-open");

        toggle.setAttribute("aria-expanded", "true");

    }


    toggle.addEventListener("click", () => {

        if (isMobile()) {

            sidebar.classList.contains("open")
                ? closeMobileMenu()
                : openMobileMenu();

        } else {

            document.body.classList.toggle("sidebar-collapsed");

        }

    });


    if (closeButton) {

        closeButton.addEventListener(
            "click",
            closeMobileMenu
        );

    }


    if (backdrop) {

        backdrop.addEventListener(
            "click",
            closeMobileMenu
        );

    }


    sidebar.querySelectorAll(".nav-item").forEach(link => {

        link.addEventListener("click", () => {

            if (isMobile()) {
                closeMobileMenu();
            }

        });

    });


    document.addEventListener("keydown", event => {

        if (event.key === "Escape" && isMobile()) {

            closeMobileMenu();

        }

    });


    window.addEventListener("resize", () => {

        if (!isMobile()) {
            closeMobileMenu();
        }

    });

}


/* =========================================
   Date and Last Updated
========================================= */

function initializeDate() {

    const now = new Date();

    const dateLabel = document.getElementById("todayLabel");


    if (dateLabel) {

        dateLabel.innerHTML = `

            <i data-lucide="calendar-days"></i>

            ${now.toLocaleDateString("fa-IR")}

        `;

    }


    setText(
        "lastUpdated",

        `آخرین به‌روزرسانی: ${
            now.toLocaleTimeString("fa-IR", {
                hour: "2-digit",
                minute: "2-digit"
            })
        }`
    );


    refreshIcons();

}


/* =========================================
   Initialize Application
========================================= */

function initializeTeamsPage() {

    loadTeams();

    loadActivities();

    initializeTheme();

    initializeSidebar();

    initializeModals();

    initializeCreateTeam();

    initializeAddMember();

    initializeSearch();

    initializeTeamCards();

    initializeMemberActions();

    initializeDate();

    refreshIcons();

}


document.addEventListener(
    "DOMContentLoaded",
    initializeTeamsPage
);