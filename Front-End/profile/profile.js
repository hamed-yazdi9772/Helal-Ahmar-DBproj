(()=>{
 // تم و منوی کشویی در assets/js/layout.js مدیریت می‌شوند.
 // نقش کاربر واردشده (در نسخه متصل از حساب کاربری خوانده می‌شود): manager | reporter | volunteer
 const CURRENT_ROLE='volunteer';
 const ROLES={manager:'مدیر بحران',reporter:'گزارش‌دهنده',volunteer:'داوطلب'};
 const roleLabel=ROLES[CURRENT_ROLE]||ROLES.volunteer;
 document.getElementById('profileRole').textContent='نقش: '+roleLabel;
 document.getElementById('roleBadge').textContent='حساب '+roleLabel;
 document.getElementById('sidebarUserRole').textContent=roleLabel;
 document.querySelectorAll('[data-roles]').forEach(el=>{el.hidden=!el.dataset.roles.split(' ').includes(CURRENT_ROLE)});
 if(CURRENT_ROLE!=='volunteer')document.getElementById('pageDescription').textContent='اطلاعات شخصی و تنظیمات حساب خود را مشاهده و ویرایش کنید.';
 const toast=document.getElementById('toast');let toastTimer;
 function showToast(message){toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2600)}
 document.getElementById('profileForm').addEventListener('submit',e=>{
  e.preventDefault();const name=document.getElementById('fullName').value.trim(),email=document.getElementById('email').value.trim(),phone=document.getElementById('phone').value.trim(),username=document.getElementById('username').value.trim();
  if(name.length<3){showToast('نام و نام خانوادگی را کامل وارد کنید.');return}
  if(!/^\S+@\S+\.\S+$/.test(email)){showToast('لطفاً ایمیل معتبر وارد کنید.');return}
  if(!/^[A-Za-z0-9_]{3,30}$/.test(username)){showToast('نام کاربری باید ۳ تا ۳۰ کاراکتر (حروف انگلیسی، عدد یا _) باشد.');return}
  if(!/^09\d{9}$/.test(phone.replaceAll(' ',''))){showToast('شماره تلفن باید ۱۱ رقم و با ۰۹ شروع شود.');return}
  document.getElementById('profileDisplayName').textContent=name;document.getElementById('profileDisplayEmail').textContent=email;document.getElementById('profileDisplayUsername').textContent=username;
  document.getElementById('profileDisplayCity').textContent=document.getElementById('city').value.trim()||'—';
  const initial=[...name][0]||'؟';document.getElementById('profileInitial').textContent=initial;document.getElementById('headerUserName').textContent=name;document.getElementById('sidebarUserName').textContent=name;
  showToast('تغییرات در پیش‌نمایش اعمال شد؛ ذخیره دائمی به بک‌اند نیاز دارد.');
 });
 // تنظیمات حساب
 const passwordForm=document.getElementById('passwordForm'),changePasswordBtn=document.getElementById('changePasswordBtn');
 changePasswordBtn.addEventListener('click',()=>{
  const open=passwordForm.hidden;passwordForm.hidden=!open;changePasswordBtn.setAttribute('aria-expanded',String(open));
  if(open)document.getElementById('currentPassword').focus();
 });
 passwordForm.addEventListener('submit',e=>{
  e.preventDefault();const current=document.getElementById('currentPassword').value,next=document.getElementById('newPassword').value,confirm=document.getElementById('confirmPassword').value;
  if(!current){showToast('رمز عبور فعلی را وارد کنید.');return}
  if(next.length<8){showToast('رمز عبور جدید باید حداقل ۸ کاراکتر باشد.');return}
  if(next===current){showToast('رمز عبور جدید باید با رمز فعلی متفاوت باشد.');return}
  if(next!==confirm){showToast('تکرار رمز عبور با رمز جدید یکسان نیست.');return}
  passwordForm.reset();passwordForm.hidden=true;changePasswordBtn.setAttribute('aria-expanded','false');
  showToast('رمز عبور در پیش‌نمایش تغییر کرد؛ ذخیره دائمی به بک‌اند نیاز دارد.');
 });
 document.getElementById('editInfoBtn').addEventListener('click',()=>{
  document.getElementById('personalInfo').scrollIntoView({behavior:'smooth',block:'start'});
  document.getElementById('fullName').focus({preventScroll:true});
 });
 const tags=document.getElementById('skillTags');
 function bindRemove(button){button.addEventListener('click',()=>button.closest('.skill-tag').remove())}
 tags.querySelectorAll('.skill-tag button').forEach(bindRemove);
 document.getElementById('addSkill').addEventListener('click',()=>{
  const name=document.getElementById('skillName').value,level=document.getElementById('skillLevel').value;
  if(!name){showToast('ابتدا یک مهارت انتخاب کنید.');return}
  if([...tags.querySelectorAll('.skill-tag')].some(tag=>tag.dataset.skill===name)){showToast('این مهارت قبلاً اضافه شده است.');return}
  const tag=document.createElement('span');tag.className='skill-tag';tag.dataset.skill=name;
  const title=document.createElement('span');title.textContent=name;const badge=document.createElement('b');badge.textContent=level;
  const remove=document.createElement('button');remove.type='button';remove.innerHTML='<i data-lucide="x"></i>';remove.setAttribute('aria-label','حذف مهارت '+name);bindRemove(remove);
  tag.append(title,badge,remove);tags.appendChild(tag);window.CrisisUI?.refreshIcons();document.getElementById('skillName').value='';showToast('مهارت به پیش‌نمایش پروفایل اضافه شد.');
 });
})();
