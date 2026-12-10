
(async () => {
    const API_BASE = "http://127.0.0.1:8000/api";
    const token = sessionStorage.getItem("accessToken");

    if (!token) {
        window.location.replace("../auth/login.html");
        return;
    }

    const $ = (id) => document.getElementById(id);

    function logout() {
        sessionStorage.removeItem("accessToken");
        sessionStorage.removeItem("authUser");
        window.location.replace("../auth/login.html");
    }

    async function apiRequest(endpoint, options = {}) {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            headers: {
                Authorization: `Bearer ${token}`,
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...options.headers
            }
        });

        if (response.status === 401) {
            logout();
            throw new Error("نشست شما منقضی شده است.");
        }

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            let message = data.detail || "عملیات ناموفق بود.";

            if (Array.isArray(message)) {
                message = message.map(item => item.msg).join("، ");
            }

            throw new Error(message);
        }

        return data;
    }

    // دریافت اطلاعات واقعی کاربر
    let authUser;

    try {
        authUser = await apiRequest("/users/me");

        sessionStorage.setItem("authUser", JSON.stringify(authUser));
    } catch (error) {
        console.error("Profile API Error:", error);
        alert(error.message || "دریافت اطلاعات پروفایل ناموفق بود.");
        return;
    }

    // نمایش پیام
    const toast = $("toast");
    let toastTimer;

    function showToast(message) {
        if (!toast) {
            alert(message);
            return;
        }

        toast.textContent = message;
        toast.classList.add("show");

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {
            toast.classList.remove("show");
        }, 3000);
    }

    // نقش واقعی کاربر
    const CURRENT_ROLE =
        authUser.role === "crisis_manager"
            ? "crisis_manager"
            : "volunteer";

    const ROLES = {
        crisis_manager: "مدیر بحران",
        volunteer: "داوطلب"
    };

    const roleLabel = ROLES[CURRENT_ROLE];

    // نمایش اطلاعات اصلی
    $("profileDisplayName").textContent = authUser.name || "";
    $("profileDisplayEmail").textContent = authUser.email || "";
    $("sidebarUserName").textContent = authUser.name || "";
    $("headerUserName").textContent = authUser.name || "";

    $("profileInitial").textContent =
        [...(authUser.name || "")][0] || "؟";

    $("profileRole").textContent = "نقش: " + roleLabel;
    $("roleBadge").textContent = "حساب " + roleLabel;
    $("sidebarUserRole").textContent = roleLabel;

    document.querySelectorAll("[data-roles]").forEach(element => {
        element.hidden =
            !element.dataset.roles.split(" ").includes(CURRENT_ROLE);
    });

    if (CURRENT_ROLE !== "volunteer" && $("pageDescription")) {
        $("pageDescription").textContent =
            "اطلاعات شخصی و تنظیمات حساب خود را مشاهده و ویرایش کنید.";
    }

    // تبدیل ارقام فارسی و عربی به انگلیسی
    function normalizeDigits(value) {
        const digits = {
            "۰": "0", "۱": "1", "۲": "2", "۳": "3",
            "۴": "4", "۵": "5", "۶": "6", "۷": "7",
            "۸": "8", "۹": "9",
            "٠": "0", "١": "1", "٢": "2", "٣": "3",
            "٤": "4", "٥": "5", "٦": "6", "٧": "7",
            "٨": "8", "٩": "9"
        };

        return String(value).replace(/[۰-۹٠-٩]/g, digit => digits[digit]);
    }

    // تقویم شمسی
    const persianCalendar = new Intl.DateTimeFormat(
        "en-US-u-ca-persian-nu-latn",
        {
            year: "numeric",
            month: "numeric",
            day: "numeric",
            timeZone: "UTC"
        }
    );

    function getPersianDate(date) {
        return Object.fromEntries(
            persianCalendar.formatToParts(date)
                .map(part => [part.type, Number(part.value)])
        );
    }

    // تبدیل شمسی به میلادی
    function jalaliToGregorian(value) {
        const normalized = normalizeDigits(value);
        const match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);

        if (!match) {
            throw new Error("تاریخ تولد را به شکل سال/ماه/روز وارد کنید.");
        }

        const [, year, month, day] = match.map(Number);

        if (
            year < 1300 || year > 1500 ||
            month < 1 || month > 12 ||
            day < 1 || day > 31
        ) {
            throw new Error("تاریخ تولد معتبر نیست.");
        }

        const start = Date.UTC(year + 621, 0, 1);
        const end = Date.UTC(year + 623, 0, 1);

        for (
            let timestamp = start;
            timestamp < end;
            timestamp += 86400000
        ) {
            const parts = getPersianDate(new Date(timestamp));

            if (
                parts.year === year &&
                parts.month === month &&
                parts.day === day
            ) {
                return new Date(timestamp).toISOString().slice(0, 10);
            }
        }

        throw new Error("تاریخ واردشده در تقویم شمسی معتبر نیست.");
    }

    // تبدیل میلادی به شمسی
    function gregorianToJalali(value) {
        if (!value) return "";

        const [year, month, day] =
            value.slice(0, 10).split("-").map(Number);

        const date = new Date(Date.UTC(year, month - 1, day));
        const parts = getPersianDate(date);

        return `${parts.year}/${String(parts.month).padStart(2, "0")}/${String(parts.day).padStart(2, "0")}`;
    }

    // محاسبه سن
    function calculateAge(birthDate) {
        const normalized = normalizeDigits(birthDate);
        const match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);

        if (!match) return "";

        const [, year, month, day] = match.map(Number);
        const today = getPersianDate(new Date());

        const age = today.year - year -
            (
                today.month < month ||
                (today.month === month && today.day < day)
                    ? 1
                    : 0
            );

        return age >= 0 && age <= 120 ? age : "";
    }

    // عناصر اطلاعات شخصی
    const usernameInput = $("username");
    const cityInput = $("city");
    const birthDateInput = $("birthDate");
    const ageInput = $("age");

    // پر کردن فرم از اطلاعات دیتابیس
    $("fullName").value = authUser.name || "";
    $("email").value = authUser.email || "";
    $("phone").value = authUser.phone || "";

    if (usernameInput) {
        usernameInput.value = authUser.username || "";
    }

    if (cityInput) {
        cityInput.value = authUser.city || "";
    }

    if (birthDateInput) {
        birthDateInput.value = gregorianToJalali(authUser.birth_date);
    }

    if (ageInput) {
        ageInput.value = birthDateInput.value
            ? calculateAge(birthDateInput.value)
            : "";
    }

    if ($("profileDisplayUsername")) {
        $("profileDisplayUsername").textContent =
            authUser.username || "ثبت نشده";
    }

    if ($("profileDisplayCity")) {
        $("profileDisplayCity").textContent =
            authUser.city || "ثبت نشده";
    }

    // محاسبه خودکار سن هنگام تغییر تاریخ تولد
    birthDateInput?.addEventListener("input", () => {
        ageInput.value = calculateAge(birthDateInput.value);
    });

    // ذخیره اطلاعات شخصی
    $("profileForm").addEventListener("submit", async event => {
        event.preventDefault();

        const name = $("fullName").value.trim();
        const phone = normalizeDigits($("phone").value.trim());
        const username = usernameInput.value.trim();
        const city = cityInput.value.trim();
        const birthDate = birthDateInput.value.trim();

        if (name.length < 3) {
            showToast("نام و نام خانوادگی باید حداقل ۳ کاراکتر باشد.");
            return;
        }

        if (!/^09\d{9}$/.test(phone)) {
            showToast("شماره تلفن باید ۱۱ رقم و با ۰۹ شروع شود.");
            return;
        }

        if (
            username &&
            !/^[a-zA-Z0-9_]{3,30}$/.test(username)
        ) {
            showToast("نام کاربری باید ۳ تا ۳۰ کاراکتر انگلیسی، عدد یا _ باشد.");
            return;
        }

        if (!city) {
            showToast("شهر محل فعالیت را وارد کنید.");
            return;
        }

        let birthDateGregorian = null;

        try {
            if (birthDate) {
                birthDateGregorian = jalaliToGregorian(birthDate);

                if (!calculateAge(birthDate)) {
                    throw new Error("تاریخ تولد معتبر نیست.");
                }
            }
        } catch (error) {
            showToast(error.message);
            return;
        }

        const submitButton =
            event.currentTarget.querySelector('[type="submit"]');

        const originalText = submitButton.textContent;

        submitButton.disabled = true;
        submitButton.textContent = "در حال ذخیره...";

        try {
            authUser = await apiRequest("/users/me", {
                method: "PUT",
                body: JSON.stringify({
                    name,
                    phone,
                    username: username || null,
                    city,
                    birth_date: birthDateGregorian
                })
            });

            sessionStorage.setItem("authUser", JSON.stringify(authUser));

            updateProfileDisplay();

            showToast("اطلاعات پروفایل با موفقیت ذخیره شد.");

        } catch (error) {
            console.error("Profile Update Error:", error);
            showToast(error.message || "ذخیره اطلاعات ناموفق بود.");
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = originalText;
        }
    });

    // به‌روزرسانی نمایش اطلاعات پروفایل
    function updateProfileDisplay() {
        $("profileDisplayName").textContent = authUser.name || "";
        $("profileDisplayEmail").textContent = authUser.email || "";
        $("sidebarUserName").textContent = authUser.name || "";
        $("headerUserName").textContent = authUser.name || "";

        $("profileInitial").textContent =
            [...(authUser.name || "")][0] || "؟";

        $("fullName").value = authUser.name || "";
        $("email").value = authUser.email || "";
        $("phone").value = authUser.phone || "";

        usernameInput.value = authUser.username || "";
        cityInput.value = authUser.city || "";

        birthDateInput.value = gregorianToJalali(authUser.birth_date);

        ageInput.value = birthDateInput.value
            ? calculateAge(birthDateInput.value)
            : "";

        if ($("profileDisplayUsername")) {
            $("profileDisplayUsername").textContent =
                authUser.username || "ثبت نشده";
        }

        if ($("profileDisplayCity")) {
            $("profileDisplayCity").textContent =
                authUser.city || "ثبت نشده";
        }
    }

    // باز و بسته کردن فرم تغییر رمز عبور
    const passwordForm = $("passwordForm");
    const changePasswordBtn = $("changePasswordBtn");

    changePasswordBtn.addEventListener("click", () => {
        const open = passwordForm.hidden;

        passwordForm.hidden = !open;
        changePasswordBtn.setAttribute("aria-expanded", String(open));

        if (open) {
            $("currentPassword").focus();
        }
    });

    // تغییر رمز عبور در بک‌اند
    passwordForm.addEventListener("submit", async event => {
        event.preventDefault();

        const current = $("currentPassword").value;
        const next = $("newPassword").value;
        const confirm = $("confirmPassword").value;

        if (!current) {
            showToast("رمز عبور فعلی را وارد کنید.");
            return;
        }

        if (next.length < 8) {
            showToast("رمز عبور جدید باید حداقل ۸ کاراکتر باشد.");
            return;
        }

        if (next === current) {
            showToast("رمز عبور جدید باید با رمز فعلی متفاوت باشد.");
            return;
        }

        if (next !== confirm) {
            showToast("تکرار رمز عبور با رمز جدید یکسان نیست.");
            return;
        }

        const submitButton =
            passwordForm.querySelector('[type="submit"]');

        if (!submitButton) {
            showToast("دکمه ثبت تغییر رمز پیدا نشد.");
            return;
        }

        const originalText = submitButton.textContent;

        submitButton.disabled = true;
        submitButton.textContent = "در حال تغییر رمز...";

        try {
            await apiRequest("/users/me/change-password", {
                method: "POST",
                body: JSON.stringify({
                    current_password: current,
                    new_password: next
                })
            });

            passwordForm.reset();
            passwordForm.hidden = true;

            changePasswordBtn.setAttribute("aria-expanded", "false");

            showToast("رمز عبور با موفقیت تغییر کرد.");

        } catch (error) {
            console.error("Change Password Error:", error);
            showToast(error.message || "تغییر رمز عبور ناموفق بود.");
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = originalText;
        }
    });

    // دکمه ویرایش اطلاعات
    $("editInfoBtn")?.addEventListener("click", () => {
        $("personalInfo").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        $("fullName").focus({
            preventScroll: true
        });
    });

    // ------------------------------
    // مدیریت مهارت‌ها
    // ------------------------------

    const tags = $("skillTags");
    const skillNameInput = $("skillName");
    const skillLevelInput = $("skillLevel");
    const addSkillButton = $("addSkill");

    let currentSkills = Array.isArray(authUser.skills)
        ? authUser.skills.map(skill => ({
            skill_name: skill.skill_name,
            skill_level: skill.skill_level
        }))
        : [];

    // ساخت تگ مهارت
    function createSkillTag(skill) {
        const tag = document.createElement("span");
        tag.className = "skill-tag";
        tag.dataset.skill = skill.skill_name;

        const title = document.createElement("span");
        title.textContent = skill.skill_name;

        const badge = document.createElement("b");
        badge.textContent = skill.skill_level;

        const remove = document.createElement("button");
        remove.type = "button";
        remove.setAttribute(
            "aria-label",
            "حذف مهارت " + skill.skill_name
        );

        const icon = document.createElement("i");
        icon.setAttribute("data-lucide", "x");

        remove.appendChild(icon);

        remove.addEventListener("click", async () => {
            const updatedSkills = currentSkills.filter(
                item => item.skill_name !== skill.skill_name
            );

            await saveSkills(updatedSkills);
        });

        tag.append(title, badge, remove);

        return tag;
    }

    // نمایش مهارت‌ها
    function renderSkills(skills) {
        tags.replaceChildren();

        skills.forEach(skill => {
            tags.appendChild(createSkillTag(skill));
        });

        window.CrisisUI?.refreshIcons();
    }

    // ذخیره فهرست کامل مهارت‌ها
    async function saveSkills(updatedSkills) {
        if (tags.dataset.saving === "true") {
            showToast("لطفاً تا پایان ذخیره قبلی صبر کنید.");
            return;
        }

        tags.dataset.saving = "true";

        if (addSkillButton) {
            addSkillButton.disabled = true;
        }

        try {
            const result = await apiRequest("/users/me/skills", {
                method: "PUT",
                body: JSON.stringify({
                    skills: updatedSkills.map(skill => ({
                        skill_name: skill.skill_name.trim(),
                        skill_level: skill.skill_level
                    }))
                })
            });

            currentSkills = Array.isArray(result.skills)
                ? result.skills.map(skill => ({
                    skill_name: skill.skill_name,
                    skill_level: skill.skill_level
                }))
                : updatedSkills;

            renderSkills(currentSkills);

            authUser.skills = currentSkills;
            sessionStorage.setItem("authUser", JSON.stringify(authUser));

            showToast("مهارت‌ها با موفقیت ذخیره شدند.");

        } catch (error) {
            console.error("Skills Update Error:", error);
            showToast(error.message || "ذخیره مهارت‌ها ناموفق بود.");
        } finally {
            tags.dataset.saving = "false";

            if (addSkillButton) {
                addSkillButton.disabled = false;
            }
        }
    }

    // در شروع صفحه فقط مهارت‌های واقعی دیتابیس نمایش داده شوند
    renderSkills(currentSkills);

    // افزودن مهارت جدید
    addSkillButton.addEventListener("click", async () => {
        const name = skillNameInput.value.trim();
        const level = skillLevelInput.value;

        if (!name) {
            showToast("ابتدا نام مهارت را وارد کنید.");
            return;
        }

        if (name.length > 100) {
            showToast("نام مهارت نباید بیشتر از ۱۰۰ کاراکتر باشد.");
            return;
        }

        if (!["مبتدی", "متوسط", "پیشرفته"].includes(level)) {
            showToast("سطح مهارت انتخاب‌شده معتبر نیست.");
            return;
        }

        if (
            currentSkills.some(
                skill => skill.skill_name.trim() === name
            )
        ) {
            showToast("این مهارت قبلاً اضافه شده است.");
            return;
        }

        const updatedSkills = [
            ...currentSkills,
            {
                skill_name: name,
                skill_level: level
            }
        ];

        await saveSkills(updatedSkills);

        if (
            currentSkills.some(skill => skill.skill_name === name)
        ) {
            skillNameInput.value = "";
        }
    });

})();
