
(async () => {
    const token = sessionStorage.getItem("accessToken");

    if (!token) {
        window.location.replace("../auth/login.html");
        return;
    }

    let authUser;

    try {
        const response = await fetch(
            "http://127.0.0.1:8000/api/users/me",
            {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        if (response.status === 401) {
            sessionStorage.removeItem("accessToken");
            sessionStorage.removeItem("authUser");
            window.location.replace("../auth/login.html");
            return;
        }

        if (!response.ok) {
            throw new Error("دریافت اطلاعات پروفایل ناموفق بود.");
        }

        authUser = await response.json();

        // به‌روزرسانی اطلاعات ذخیره‌شده در مرورگر
        sessionStorage.setItem(
            "authUser",
            JSON.stringify(authUser)
        );

    } catch (error) {
        console.error("Profile API Error:", error);
        alert("دریافت اطلاعات پروفایل با مشکل مواجه شد.");
        return;
    }

    // نقش واقعی کاربر از پاسخ بک‌اند
    const CURRENT_ROLE = authUser.role === "crisis_manager"
        ? "crisis_manager"
        : "volunteer";

    const ROLES = {
        crisis_manager: "مدیر بحران",
        volunteer: "داوطلب"
    };

    const roleLabel = ROLES[CURRENT_ROLE];

    // اطلاعات واقعی کاربر
    document.getElementById('profileDisplayName').textContent = authUser.name;
    document.getElementById('profileDisplayEmail').textContent = authUser.email;
    document.getElementById('sidebarUserName').textContent = authUser.name;
    document.getElementById('headerUserName').textContent = authUser.name;

    document.getElementById('profileInitial').textContent =
        [...authUser.name][0] || '؟';

    document.getElementById('fullName').value = authUser.name;
    document.getElementById('email').value = authUser.email;
    document.getElementById('phone').value = authUser.phone;

    // نمایش نقش
    document.getElementById('profileRole').textContent = 'نقش: ' + roleLabel;
    document.getElementById('roleBadge').textContent = 'حساب ' + roleLabel;
    document.getElementById('sidebarUserRole').textContent = roleLabel;

    document.querySelectorAll('[data-roles]').forEach(el => {
        el.hidden = !el.dataset.roles.split(' ').includes(CURRENT_ROLE);
    });

    if (CURRENT_ROLE !== 'volunteer') {
        document.getElementById('pageDescription').textContent =
            'اطلاعات شخصی و تنظیمات حساب خود را مشاهده و ویرایش کنید.';
    }

    // تم و منوی کشویی در assets/js/layout.js مدیریت می‌شوند.
    const toast = document.getElementById('toast');
    let toastTimer;

    function showToast(message) {
        toast.textContent = message;
        toast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
    }


    // ویرایش و ذخیره اطلاعات شخصی در بک‌اند
    document.getElementById('profileForm').addEventListener('submit', async e => {
        e.preventDefault();

        const name = document.getElementById('fullName').value.trim();
        const phone = document.getElementById('phone').value.trim();

        if (name.length < 3) {
            showToast('نام و نام خانوادگی را کامل وارد کنید.');
            return;
        }

        if (!/^09\d{9}$/.test(phone)) {
            showToast('شماره تلفن باید ۱۱ رقم و با ۰۹ شروع شود.');
            return;
        }

        const submitButton = e.currentTarget.querySelector('[type="submit"]');
        const originalText = submitButton.textContent;

        submitButton.disabled = true;
        submitButton.textContent = 'در حال ذخیره...';

        try {
            const response = await fetch(
                'http://127.0.0.1:8000/api/users/me',
                {
                    method: 'PUT',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        name: name,
                        phone: phone
                    })
                }
            );

            if (response.status === 401) {
                sessionStorage.removeItem('accessToken');
                sessionStorage.removeItem('authUser');
                window.location.replace('../auth/login.html');
                return;
            }

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(
                    Array.isArray(errorData.detail)
                        ? 'اطلاعات واردشده معتبر نیست.'
                        : errorData.detail || 'ذخیره اطلاعات ناموفق بود.'
                );
            }

            // دریافت اطلاعات به‌روزشده از بک‌اند
            authUser = await response.json();

            // به‌روزرسانی اطلاعات ذخیره‌شده در مرورگر
            sessionStorage.setItem(
                'authUser',
                JSON.stringify(authUser)
            );

            // به‌روزرسانی نمایش پروفایل
            document.getElementById('profileDisplayName').textContent = authUser.name;
            document.getElementById('profileDisplayEmail').textContent = authUser.email;
            document.getElementById('sidebarUserName').textContent = authUser.name;
            document.getElementById('headerUserName').textContent = authUser.name;

            document.getElementById('profileInitial').textContent =
                [...authUser.name][0] || '؟';

            document.getElementById('fullName').value = authUser.name;
            document.getElementById('email').value = authUser.email;
            document.getElementById('phone').value = authUser.phone;

            showToast('اطلاعات پروفایل با موفقیت ذخیره شد.');

        } catch (error) {
            console.error('Profile Update Error:', error);
            showToast(error.message || 'ارتباط با سرور ناموفق بود.');
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = originalText;
        }
    });


    // تنظیمات حساب و تغییر رمز عبور
    const passwordForm = document.getElementById('passwordForm');
    const changePasswordBtn = document.getElementById('changePasswordBtn');

    changePasswordBtn.addEventListener('click', () => {
        const open = passwordForm.hidden;
        passwordForm.hidden = !open;
        changePasswordBtn.setAttribute('aria-expanded', String(open));

        if (open) {
            document.getElementById('currentPassword').focus();
        }
    });

    passwordForm.addEventListener('submit', e => {
        e.preventDefault();

        const current = document.getElementById('currentPassword').value;
        const next = document.getElementById('newPassword').value;
        const confirm = document.getElementById('confirmPassword').value;

        if (!current) {
            showToast('رمز عبور فعلی را وارد کنید.');
            return;
        }

        if (next.length < 8) {
            showToast('رمز عبور جدید باید حداقل ۸ کاراکتر باشد.');
            return;
        }

        if (next === current) {
            showToast('رمز عبور جدید باید با رمز فعلی متفاوت باشد.');
            return;
        }

        if (next !== confirm) {
            showToast('تکرار رمز عبور با رمز جدید یکسان نیست.');
            return;
        }

        passwordForm.reset();
        passwordForm.hidden = true;
        changePasswordBtn.setAttribute('aria-expanded', 'false');

        showToast('رمز عبور در پیش‌نمایش تغییر کرد؛ ذخیره دائمی به بک‌اند نیاز دارد.');
    });

    // دکمه ویرایش اطلاعات
    document.getElementById('editInfoBtn').addEventListener('click', () => {
        document.getElementById('personalInfo').scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });

        document.getElementById('fullName').focus({
            preventScroll: true
        });
    });

    // مدیریت مهارت‌ها
    const tags = document.getElementById('skillTags');

    function bindRemove(button) {
        button.addEventListener('click', () => {
            button.closest('.skill-tag').remove();
        });
    }

    tags.querySelectorAll('.skill-tag button').forEach(bindRemove);

    document.getElementById('addSkill').addEventListener('click', () => {
        const name = document.getElementById('skillName').value;
        const level = document.getElementById('skillLevel').value;

        if (!name) {
            showToast('ابتدا یک مهارت انتخاب کنید.');
            return;
        }

        if ([...tags.querySelectorAll('.skill-tag')]
            .some(tag => tag.dataset.skill === name)) {
            showToast('این مهارت قبلاً اضافه شده است.');
            return;
        }

        const tag = document.createElement('span');
        tag.className = 'skill-tag';
        tag.dataset.skill = name;

        const title = document.createElement('span');
        title.textContent = name;

        const badge = document.createElement('b');
        badge.textContent = level;

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.innerHTML = '<i data-lucide="x"></i>';
        remove.setAttribute('aria-label', 'حذف مهارت ' + name);

        bindRemove(remove);

        tag.append(title, badge, remove);
        tags.appendChild(tag);

        window.CrisisUI?.refreshIcons();

        document.getElementById('skillName').value = '';

        showToast('مهارت به پیش‌نمایش پروفایل اضافه شد.');
    });
})();
