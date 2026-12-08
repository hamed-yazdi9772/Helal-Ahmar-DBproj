(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const fa = value => new Intl.NumberFormat("fa-IR").format(value);

  /* ==========================================================
     لایه داده (Mock) — جدا از رابط کاربری
     در نسخه واقعی، هر تابع باید به API متصل شود. نام فیلدها با ERD (موجودیت Person:
     نام، تلفن، ایمیل) هماهنگ است؛ کد دعوت اختیاری است و منطق آن سمت سرور تعریف می‌شود.
     ========================================================== */
  const API_BASE = "http://127.0.0.1:8000/api";

  async function sendRequest(endpoint, data) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      const detail = result.detail;

      const message = Array.isArray(detail)
        ? detail.map(item => item.msg).join("، ")
        : detail || "ارتباط با سرور ناموفق بود.";

      throw new Error(message);
    }

    return { ...result, ok: true };
  }

  const api = {
    login: data =>
      sendRequest("/auth/login", data),

    signup: ({ name, email, phone, password, inviteCode }) =>
      sendRequest("/auth/register", {
        name,
        email,
        phone,
        password,
        invite_code: inviteCode
      }),

    requestResetCode: data =>
      sendRequest("/auth/forgot-password", data),

    verifyResetCode: data =>
      sendRequest("/auth/verify-reset-code", data),

    resetPassword: data =>
      sendRequest("/auth/reset-password", data)
  };

  /* ---------- ابزارهای مشترک ---------- */
  const toLatinDigits = value => String(value)
    .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const MIN_PASSWORD = 8;

  function showToast(message) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("show"), 3800);
  }

  // نمایش خطا کنار فرم و علامت‌گذاری فیلد نامعتبر (فقط به رنگ متکی نیست: آیکون هشدار و متن خطا)
  function setError(errorEl, message, input) {
    errorEl.textContent = message || "";
    $$(".field[data-invalid]", errorEl.closest("form")).forEach(f => f.removeAttribute("data-invalid"));
    $$("input[aria-invalid]", errorEl.closest("form")).forEach(i => i.removeAttribute("aria-invalid"));
    if (message && input) {
      input.setAttribute("aria-invalid", "true");
      input.closest(".field")?.setAttribute("data-invalid", "true");
      input.focus();
    }
  }
  const fail = (errorEl, message, input) => { setError(errorEl, message, input); return false; };

  function setLoading(form, loading, loadingLabel) {
    const button = $('button[type="submit"]', form);
    if (!button) return;
    const label = $(".btn-label", button);
    if (loading) {
      button.dataset.label = label.textContent;
      label.textContent = loadingLabel || "در حال انجام…";
    } else if (button.dataset.label) {
      label.textContent = button.dataset.label;
    }
    button.disabled = loading;
    button.classList.toggle("is-loading", loading);
    button.setAttribute("aria-busy", String(loading));
  }

  // اجرای عملیات ناهمگام با حالت Loading و مدیریت خطای غیرمنتظره
  async function submitWith(form, errorEl, loadingLabel, action) {
    setLoading(form, true, loadingLabel);
    try { return await action(); }
    catch (error) { setError(errorEl, error.message || "خطایی رخ داد. لطفاً دوباره تلاش کنید"); return null; }
    finally { setLoading(form, false); }
  }

  /* تم و آیکون‌ها در assets/js/layout.js مدیریت می‌شوند. */

  /* ---------- نمایش/مخفی‌کردن رمز عبور ---------- */
  $$("[data-toggle-password]").forEach(button => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.togglePassword);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.innerHTML = `<i data-lucide="${show ? "eye-off" : "eye"}"></i>`;
      window.CrisisUI?.refreshIcons();
      button.setAttribute("aria-pressed", String(show));
      button.setAttribute("aria-label", show ? "مخفی‌کردن رمز عبور" : "نمایش رمز عبور");
    });
  });

  // پاک‌شدن خطا هنگام ویرایش فیلد
  $$("form input").forEach(input => input.addEventListener("input", () => {
    if (input.getAttribute("aria-invalid")) {
      input.removeAttribute("aria-invalid");
      input.closest(".field")?.removeAttribute("data-invalid");
    }
  }));

  /* ==========================================================
     صفحه ۱: ورود و ثبت‌نام
     ========================================================== */
  const loginForm = $("#loginForm");
  const signupForm = $("#signupForm");

  if (loginForm && signupForm) {
    const tabs = { login: $("#loginTab"), signup: $("#signupTab") };
    const forms = { login: loginForm, signup: signupForm };
    const copy = {
      login: ["ورود به حساب کاربری", "برای ادامه، اطلاعات حساب خود را وارد کنید."],
      signup: ["ایجاد حساب کاربری", "برای پیوستن به شبکه داوطلبان، فرم زیر را تکمیل کنید."]
    };

    function switchAuth(mode, { focus = false, updateHash = true } = {}) {
      Object.keys(forms).forEach(key => {
        const active = key === mode;
        forms[key].hidden = !active;
        tabs[key].setAttribute("aria-selected", String(active));
        tabs[key].tabIndex = active ? 0 : -1;
      });
      $("#formTitle").textContent = copy[mode][0];
      $("#formSubtitle").textContent = copy[mode][1];
      document.title = `${mode === "login" ? "ورود" : "ثبت‌نام"} | سامانه مدیریت بحران`;
      if (updateHash) history.replaceState(null, "", mode === "signup" ? "#signup" : location.pathname + location.search);
      if (focus) $("input", forms[mode]).focus();
    }

    Object.entries(tabs).forEach(([mode, tab]) => {
      tab.addEventListener("click", () => switchAuth(mode, { focus: true }));
      // جابه‌جایی با کلیدهای جهت‌دار طبق الگوی تب
      tab.addEventListener("keydown", event => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next = mode === "login" ? "signup" : "login";
        switchAuth(next);
        tabs[next].focus();
      });
    });
    $$("[data-switch]").forEach(button => button.addEventListener("click", () => switchAuth(button.dataset.switch, { focus: true })));

    // امکان لینک مستقیم به تب ثبت‌نام: login.html#signup
    const syncFromHash = () => switchAuth(location.hash === "#signup" ? "signup" : "login", { updateHash: false });
    window.addEventListener("hashchange", syncFromHash);
    syncFromHash();

    // ورودی‌های عددی: تبدیل ارقام فارسی/عربی به لاتین
    $("#signupPhone").addEventListener("input", event => {
      event.target.value = toLatinDigits(event.target.value).replace(/\D/g, "");
    });

    loginForm.addEventListener("submit", async event => {
      event.preventDefault();
      const email = $("#loginEmail");
      const password = $("#loginPassword");
      const error = $("#loginError");
      setError(error, "");
      if (!emailPattern.test(email.value.trim())) return fail(error, "لطفاً یک نشانی ایمیل معتبر وارد کنید.", email);
      if (!password.value) return fail(error, "رمز عبور را وارد کنید.", password);
      if (password.value.length < MIN_PASSWORD) return fail(error, `رمز عبور باید حداقل ${fa(MIN_PASSWORD)} کاراکتر باشد.`, password);

      const result = await submitWith(loginForm, error, "در حال ورود…", () =>
        api.login({ email: email.value.trim(), password: password.value }));

      if (result?.ok) {
        sessionStorage.setItem("accessToken", result.access_token);
        sessionStorage.setItem("authUser", JSON.stringify(result.user));

        showToast("ورود با موفقیت انجام شد.");
        window.location.href = "../profile/profile.html";
      }
    });

    signupForm.addEventListener("submit", async event => {
      event.preventDefault();
      const name = $("#signupName");
      const email = $("#signupEmail");
      const phone = $("#signupPhone");
      const password = $("#signupPassword");
      const invite = $("#inviteCode");
      const error = $("#signupError");
      setError(error, "");
      if (name.value.trim().length < 3) return fail(error, "نام و نام خانوادگی را کامل وارد کنید.", name);
      if (!emailPattern.test(email.value.trim())) return fail(error, "لطفاً یک نشانی ایمیل معتبر وارد کنید.", email);
      if (!/^09\d{9}$/.test(toLatinDigits(phone.value.trim()))) return fail(error, "شماره تلفن باید با ۰۹ شروع شود و ۱۱ رقم داشته باشد.", phone);
      if (password.value.length < MIN_PASSWORD) return fail(error, `رمز عبور باید حداقل ${fa(MIN_PASSWORD)} کاراکتر باشد.`, password);

      const result = await submitWith(signupForm, error, "در حال ایجاد حساب…", () =>
        api.signup({
          name: name.value.trim(),
          email: email.value.trim(),
          phone: toLatinDigits(phone.value.trim()),
          password: password.value,
          inviteCode: invite.value.trim() || null
        }));
      if (result?.ok) {
        signupForm.reset();
        switchAuth("login", { focus: true });
        showToast("ثبت‌نام نمایشی انجام شد؛ ذخیره حساب پس از اتصال به بک‌اند انجام می‌شود.");
      }
    });
  }

  /* ==========================================================
     صفحه ۲: فراموشی رمز عبور (۳ مرحله)
     ========================================================== */
  const emailStep = $("#emailStep");
  const codeStep = $("#codeStep");
  const passwordStep = $("#passwordStep");

  if (emailStep && codeStep && passwordStep) {
    const successPanel = $("#recoverySuccess");
    const stepForms = [emailStep, codeStep, passwordStep];
    const subtitles = [
      "ایمیل حساب خود را وارد کنید تا کد تأیید برایتان ارسال شود.",
      "کد ۶ رقمی ارسال‌شده به ایمیل را وارد کنید.",
      "رمز عبور جدید خود را تعیین کنید."
    ];
    const RESEND_SECONDS = 60;
    let recoveryEmail = "";
    let recoveryCode = "";
    let resendTimer = null;

    function goToStep(number) {
      stepForms.forEach((form, index) => { form.hidden = index + 1 !== number; });
      successPanel.hidden = true;
      $$("[data-step-indicator]").forEach(item => {
        const step = Number(item.dataset.stepIndicator);
        const done = step < number;
        item.classList.toggle("active", step === number);
        item.classList.toggle("done", done);
        if (done) item.firstElementChild.innerHTML = '<i data-lucide="check"></i>'; else item.firstElementChild.textContent = fa(step);
        if (step === number) item.setAttribute("aria-current", "step"); else item.removeAttribute("aria-current");
      });
      window.CrisisUI?.refreshIcons();
      $("#stepSubtitle").textContent = subtitles[number - 1];
      $("input", stepForms[number - 1]).focus();
    }

    // شمارنده ارسال مجدد کد
    function startResendCountdown() {
      const button = $("#resendCode");
      let left = RESEND_SECONDS;
      clearInterval(resendTimer);
      button.disabled = true;
      const tick = () => {
        if (left <= 0) {
          clearInterval(resendTimer);
          button.disabled = false;
          button.textContent = "ارسال مجدد کد";
          return;
        }
        const m = Math.floor(left / 60), s = String(left % 60).padStart(2, "0");
        button.textContent = `ارسال مجدد کد تا ${fa(m)}:${fa(s)} دیگر`;
        left -= 1;
      };
      tick();
      resendTimer = setInterval(tick, 1000);
    }

    $("#verificationCode").addEventListener("input", event => {
      event.target.value = toLatinDigits(event.target.value).replace(/\D/g, "").slice(0, 6);
    });

    emailStep.addEventListener("submit", async event => {
      event.preventDefault();
      const input = $("#recoveryEmail");
      const error = $("#emailError");
      setError(error, "");
      if (!emailPattern.test(input.value.trim())) return fail(error, "لطفاً ایمیل معتبر حساب کاربری را وارد کنید.", input);

      const result = await submitWith(emailStep, error, "در حال ارسال…", () =>
        api.requestResetCode({ email: input.value.trim() }));
      if (!result?.ok) return;
      recoveryEmail = input.value.trim();
      $("#emailPreview").textContent = recoveryEmail;
      $("#verificationCode").value = "";
      setError($("#codeError"), "");
      goToStep(2);
      startResendCountdown();
      showToast("این یک پیش‌نمایش است؛ ایمیلی واقعاً ارسال نشده است.");
    });

    $("#resendCode").addEventListener("click", async () => {
      const error = $("#codeError");
      setError(error, "");
      try {
        await api.requestResetCode({ email: recoveryEmail });
        startResendCountdown();
        showToast("درخواست ارسال مجدد کد ثبت شد (نمایشی).");
      } catch (e) { setError(error, "ارسال مجدد کد انجام نشد. لطفاً دوباره تلاش کنید."); }
    });

    codeStep.addEventListener("submit", async event => {
      event.preventDefault();
      const input = $("#verificationCode");
      const error = $("#codeError");
      setError(error, "");
      if (!/^\d{6}$/.test(input.value.trim())) return fail(error, "کد باید دقیقاً شامل ۶ رقم باشد.", input);

      const result = await submitWith(codeStep, error, "در حال بررسی…", () =>
        api.verifyResetCode({ email: recoveryEmail, code: input.value.trim() }));
      if (!result?.ok) return;
      recoveryCode = input.value.trim();
      clearInterval(resendTimer);
      goToStep(3);
    });

    $("#changeEmail").addEventListener("click", () => {
      clearInterval(resendTimer);
      goToStep(1);
    });

    passwordStep.addEventListener("submit", async event => {
      event.preventDefault();
      const password = $("#newPassword");
      const confirm = $("#confirmPassword");
      const error = $("#passwordError");
      setError(error, "");
      if (password.value.length < MIN_PASSWORD) return fail(error, `رمز عبور جدید باید حداقل ${fa(MIN_PASSWORD)} کاراکتر باشد.`, password);
      if (password.value !== confirm.value) return fail(error, "تکرار رمز عبور با رمز جدید یکسان نیست.", confirm);

      const result = await submitWith(passwordStep, error, "در حال ذخیره…", () =>
        api.resetPassword({ email: recoveryEmail, code: recoveryCode, password: password.value }));
      if (!result?.ok) return;
      stepForms.forEach(form => { form.hidden = true; });
      $$("[data-step-indicator]").forEach(item => {
        item.classList.remove("active");
        item.classList.add("done");
        item.firstElementChild.innerHTML = '<i data-lucide="check"></i>';
        item.removeAttribute("aria-current");
      });
      window.CrisisUI?.refreshIcons();
      $("#stepSubtitle").textContent = "بازیابی رمز عبور کامل شد.";
      successPanel.hidden = false;
      $("#successTitle").focus();
    });
  }
})();
