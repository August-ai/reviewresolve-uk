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
const reviewSteppers = document.querySelectorAll('[data-review-step]');
// The initial estimate also works with a cached or unavailable configuration file.
const fees = window.REVIEWRESOLVE_CONFIG?.fees ?? {
  preparation: Number(document.querySelector('#upfront-total')?.textContent?.replace('£', '')),
  removal: Number(document.querySelector('#success-total')?.textContent?.replace('£', ''))
};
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
  document.querySelector('#upfront-total').textContent = money(count * fees.preparation);
  document.querySelector('#success-total').textContent = money(removed * fees.removal);
  document.querySelector('#estimate-total').textContent = money(count * fees.preparation + removed * fees.removal);
  reviewSteppers.forEach(button => {
    const nextCount = count + Number(button.dataset.reviewStep);
    button.disabled = nextCount < 1 || nextCount > 50;
  });
  document.querySelectorAll('[data-count]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.count) === count)));
  previousCount = count;
}
countInput?.addEventListener('input', () => { if (countInput.value !== '') updateEstimate(countInput.value); });
countInput?.addEventListener('blur', () => updateEstimate(countInput.value));
formCount?.addEventListener('input', () => {
  const count = formCount.valueAsNumber;
  if (Number.isInteger(count) && count >= 1 && count <= 50) updateEstimate(count);
});
formCount?.addEventListener('change', () => updateEstimate(formCount.value));
removedInput?.addEventListener('input', () => updateEstimate(countInput.value, true));
reviewSteppers.forEach(button => {
  button.addEventListener('click', () => updateEstimate(previousCount + Number(button.dataset.reviewStep)));
});
document.querySelectorAll('[data-count]').forEach(button => button.addEventListener('click', () => updateEstimate(button.dataset.count)));
updateEstimate(1);

const form = document.querySelector('#assessment-form');
const message = document.querySelector('#form-message');
const submit = document.querySelector('#submit-request');
const resultPanel = document.querySelector('#request-result');
const endpoint = window.REVIEWRESOLVE_CONFIG?.enquiryEndpoint || '';
const live = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint);
let downloadUrl;
let pendingRequest;
if (form) {
  submit.disabled = false;
  if (!live) {
    const notice = document.querySelector('#preview-notice');
    notice.hidden = false;
    notice.textContent = 'Download a copy of your request in this preview.';
    submit.textContent = 'Prepare my assessment request';
  }
}
form?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity() || submit.disabled) return;
  const values = new FormData(form);
  if (values.get('website')) return;
  const count = normaliseCount(values.get('review_count'));
  values.set('review_count', count);
  message.textContent = '';
  if (!live) {
    const detail = name => values.get(name)?.trim() || 'Not provided';
    const text = [
      'ReviewResolve — assessment request (not submitted)',
      '',
      `Name: ${detail('full_name')}`,
      `Business: ${detail('business_name')}`,
      `Email: ${detail('email_address')}`,
      `Phone: ${detail('phone_number')}`,
      `Number of reviews: ${count}`,
      `Google profile link or business details: ${detail('review_url')}`,
      '',
      `Review concern: ${detail('concern_category')}`,
      `Review links:\n${detail('review_links')}`,
      `Context: ${detail('reason')}`,
      '',
      `Upfront service fees if approved: ${money(count * fees.preparation)}`,
      `Success fees: ${money(fees.removal)} per successful removal`,
      `Total service fees if all removed: ${money(count * (fees.preparation + fees.removal))}`,
      'Any applicable tax and written terms must be confirmed before paid work.',
      '',
      'This request was prepared locally. It has not been sent to ReviewResolve.'
    ].join('\n');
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
    const body = new URLSearchParams(values);
    const details = body.toString();
    if (pendingRequest?.details !== details) {
      pendingRequest = { details, id: crypto.randomUUID() };
    }
    body.set('request_id', pendingRequest.id);
    const response = await fetch(endpoint, { method: 'POST', body, credentials: 'omit', signal: controller.signal });
    if (!response.ok) throw new Error('Request not confirmed');
    const result = await response.json();
    if (result.result !== 'success' || result.reference !== pendingRequest.id) throw new Error('Delivery not confirmed');
    pendingRequest = undefined;
    document.querySelector('#result-title').textContent = 'Your request has been received.';
    document.querySelector('#result-copy').textContent = 'We’ll review your details and reply to the email address you provided. No payment has been taken.';
    document.querySelector('#download-request').hidden = true;
    document.querySelector('#edit-request').hidden = true;
    form.hidden = true; resultPanel.hidden = false; resultPanel.focus();
  } catch { message.textContent = 'We couldn’t confirm delivery. Your details are still here. Please try again shortly.'; }
  finally { clearTimeout(timeout); submit.disabled = false; submit.textContent = 'Request my free assessment'; }
});
document.querySelector('#edit-request')?.addEventListener('click', () => { resultPanel.hidden = true; form.hidden = false; form.querySelector('input').focus(); });
