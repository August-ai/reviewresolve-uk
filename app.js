'use strict';
const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
function closeMenu() { navigation?.classList.remove('open'); menuButton?.setAttribute('aria-expanded', 'false'); }
menuButton?.addEventListener('click', () => { const open = navigation.classList.toggle('open'); menuButton.setAttribute('aria-expanded', String(open)); });
navigation?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && navigation?.classList.contains('open')) { closeMenu(); menuButton.focus(); } });
document.addEventListener('click', event => { if (!event.target.closest('.navigation')) closeMenu(); });

const countInput = document.querySelector('#review-count');
const formCount = document.querySelector('#form-count');
const removedInput = document.querySelector('#removed-count');
const money = amount => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(amount);
const normaliseCount = value => Math.max(1, Math.min(50, Math.trunc(Number(value) || 1)));
let previousCount = 1;
function updateEstimate(value, fromRange = false) {
  if (!countInput) return;
  const count = normaliseCount(value);
  const wasAll = Number(removedInput.value) === previousCount;
  const removed = fromRange ? Number(removedInput.value) : wasAll ? count : Math.min(Number(removedInput.value), count);
  countInput.value = count; formCount.value = count; removedInput.max = count; removedInput.value = removed;
  document.querySelector('#removed-label').textContent = `${removed} ${removed === 1 ? 'review is' : 'reviews are'}`;
  document.querySelector('#upfront-total').textContent = money(count * 29);
  document.querySelector('#success-total').textContent = money(removed * 99);
  document.querySelector('#estimate-total').textContent = money(count * 29 + removed * 99);
  document.querySelector('#decrease').disabled = count === 1;
  document.querySelector('#increase').disabled = count === 50;
  document.querySelectorAll('[data-count]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.count) === count)));
  previousCount = count;
}
countInput?.addEventListener('input', () => { if (countInput.value !== '') updateEstimate(countInput.value); });
countInput?.addEventListener('blur', () => updateEstimate(countInput.value));
formCount?.addEventListener('change', () => updateEstimate(formCount.value));
removedInput?.addEventListener('input', () => updateEstimate(countInput.value, true));
document.querySelector('#decrease')?.addEventListener('click', () => updateEstimate(Number(countInput.value) - 1));
document.querySelector('#increase')?.addEventListener('click', () => updateEstimate(Number(countInput.value) + 1));
document.querySelectorAll('[data-count]').forEach(button => button.addEventListener('click', () => updateEstimate(button.dataset.count)));
updateEstimate(1);

const form = document.querySelector('#assessment-form');
const message = document.querySelector('#form-message');
const submit = document.querySelector('#submit-request');
const resultPanel = document.querySelector('#request-result');
const endpoint = window.REVIEWRESOLVE_CONFIG?.enquiryEndpoint || '';
const live = /^https:\/\//.test(endpoint);
let downloadUrl;
if (live && form) { document.querySelector('#preview-notice').hidden = true; submit.textContent = 'Request my free assessment'; }
form?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity() || submit.disabled) return;
  const values = new FormData(form);
  if (values.get('website')) return;
  const count = normaliseCount(values.get('review_count'));
  values.set('review_count', count);
  values.set('source', 'ReviewResolve.co.uk');
  values.set('currency', 'GBP');
  values.set('plan', `ReviewResolve UK: ${count} reviews; GBP ${count * 29} upfront + GBP 99 per successful removal`);
  values.set('contact_detail', values.get('email_address'));
  message.textContent = '';
  if (!live) {
    const text = ['ReviewResolve — assessment request (not submitted)', '', `Name: ${values.get('full_name')}`, `Business: ${values.get('business_name')}`, `Email: ${values.get('email_address')}`, `UK location: ${values.get('country')}`, `Number of reviews: ${count}`, `Public link: ${values.get('review_url') || 'Not provided'}`, '', `Context: ${values.get('reason') || 'Not provided'}`, '', `Upfront service fees if approved: ${money(count * 29)}`, `Success fees: £99 per successful removal`, `Total service fees if all removed: ${money(count * 128)}`, 'Any applicable tax and written terms must be confirmed before paid work.', '', 'This request was prepared locally. It has not been sent to ReviewResolve.'].join('\n');
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    document.querySelector('#download-request').href = downloadUrl;
    form.hidden = true; resultPanel.hidden = false; resultPanel.focus();
    return;
  }
  submit.disabled = true; submit.textContent = 'Sending your request…';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(endpoint, { method: 'POST', body: new URLSearchParams(values), credentials: 'omit', signal: controller.signal });
    if (!response.ok) throw new Error('Request not confirmed');
    const result = await response.json();
    if (result.result !== 'success' || result.notification_sent === false) throw new Error('Delivery not confirmed');
    document.querySelector('#result-title').textContent = 'Your request has been received.';
    document.querySelector('#result-copy').textContent = 'We’ll review your details and reply to the email address you provided. No payment has been taken.';
    document.querySelector('#download-request').hidden = true;
    document.querySelector('#edit-request').hidden = true;
    form.hidden = true; resultPanel.hidden = false; resultPanel.focus();
  } catch { message.textContent = 'We couldn’t confirm delivery. Your details are still here. Please try again shortly.'; }
  finally { clearTimeout(timeout); submit.disabled = false; submit.textContent = 'Request my free assessment'; }
});
document.querySelector('#edit-request')?.addEventListener('click', () => { resultPanel.hidden = true; form.hidden = false; form.querySelector('input').focus(); });
