(()=>{
 // تم و منوی کشویی در assets/js/layout.js مدیریت می‌شوند.
 const toast=document.getElementById('toast');let toastTimer;
 function showToast(message){toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2600)}
 document.getElementById('profileForm').addEventListener('submit',e=>{
  e.preventDefault();const name=document.getElementById('fullName').value.trim(),email=document.getElementById('email').value.trim(),phone=document.getElementById('phone').value.trim();
  if(name.length<3){showToast('نام و نام خانوادگی را کامل وارد کنید.');return}
  if(!/^\S+@\S+\.\S+$/.test(email)){showToast('لطفاً ایمیل معتبر وارد کنید.');return}
  if(!/^09\d{9}$/.test(phone.replaceAll(' ',''))){showToast('شماره تلفن باید ۱۱ رقم و با ۰۹ شروع شود.');return}
  document.getElementById('profileDisplayName').textContent=name;document.getElementById('profileDisplayEmail').textContent=email;
  document.getElementById('profileDisplayCity').textContent=document.getElementById('city').value.trim()||'—';
  const initial=[...name][0]||'؟';document.getElementById('profileInitial').textContent=initial;document.getElementById('headerUserName').textContent=name;document.getElementById('sidebarUserName').textContent=name;
  showToast('تغییرات در پیش‌نمایش اعمال شد؛ ذخیره دائمی به بک‌اند نیاز دارد.');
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
