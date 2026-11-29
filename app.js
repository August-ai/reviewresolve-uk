'use strict';
const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
function closeMenu() { navigation?.classList.remove('open'); menuButton?.setAttribute('aria-expanded', 'false'); }
menuButton?.addEventListener('click', () => { const open = navigation.classList.toggle('open'); menuButton.setAttribute('aria-expanded', String(open)); });
navigation?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && navigation?.classList.contains('open')) { closeMenu(); menuButton.focus(); } });
document.addEventListener('click', event => { if (!event.target.closest('.navigation')) closeMenu(); });

const priceDock = document.querySelector('.floating-prices');
const main = document.querySelector('main');
if (priceDock && main) {
  const controlSelector = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex="0"]';
  let frame;
  const updateDock = () => {
    frame = undefined;
    if (document.activeElement === priceDock) return;
    const bounds = priceDock.getBoundingClientRect();
    let overlaps = false;
    for (const control of main.querySelectorAll(controlSelector)) {
      const rect = control.getBoundingClientRect();
      if (rect.width && rect.height && rect.right > bounds.left && rect.left < bounds.right &&
          rect.bottom > bounds.top && rect.top < bounds.bottom) {
        overlaps = true;
        break;
      }
    }
    priceDock.classList.toggle('price-dock-overlap', overlaps);
  };
  const scheduleDockUpdate = () => {
    if (frame === undefined) frame = requestAnimationFrame(updateDock);
  };
  const resizeObserver = new ResizeObserver(scheduleDockUpdate);
  resizeObserver.observe(main);
  window.addEventListener('scroll', scheduleDockUpdate, { passive: true });
  window.addEventListener('resize', scheduleDockUpdate);
  main.addEventListener('focusin', scheduleDockUpdate);
  main.addEventListener('input', scheduleDockUpdate);
  priceDock.addEventListener('blur', scheduleDockUpdate);
  scheduleDockUpdate();
}

const countInput = document.querySelector('#review-count');
const formCount = document.querySelector('#form-count');
const removedInput = document.querySelector('#removed-count');
const exactRemovedInput = document.querySelector('#removed-exact');
const reviewSteppers = document.querySelectorAll('[data-review-step]');
const countPresets = document.querySelectorAll('[data-count]');
const outcomePresets = document.querySelectorAll('[data-removal-outcome]');
// The initial estimate also works with a cached or unavailable configuration file.
const fees = window.REVIEWRESOLVE_CONFIG?.fees ?? {
  preparation: Number(document.querySelector('#upfront-total')?.textContent?.replace('£', '')),
  removal: Number(document.querySelector('#success-total')?.textContent?.replace('£', ''))
};
const money = amount => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(amount);
const normaliseCount = value => Math.max(1, Math.min(50, Math.trunc(Number(value) || 1)));
const reviewQuantity = count => `${count} ${count === 1 ? 'review' : 'reviews'}`;
let previousCount = 1;
let selectedOutcome = 'all';
function updateEstimate(value) {
  if (!countInput || !removedInput || !exactRemovedInput) return;
  const count = normaliseCount(value);
  const removed = selectedOutcome === 'all' ? count : Math.min(selectedOutcome, count);
  if (countInput.value !== String(count)) countInput.value = count;
  if (formCount && formCount.value !== String(count)) formCount.value = count;
  removedInput.max = count;
  removedInput.value = removed;
  removedInput.setAttribute('aria-valuetext', `${removed} of ${reviewQuantity(count)}`);
  exactRemovedInput.max = count;
  if (exactRemovedInput.value !== String(removed)) exactRemovedInput.value = removed;
  document.querySelector('#removed-maximum').textContent = count;
  document.querySelector('#upfront-details').textContent = `${money(fees.preparation)} × ${reviewQuantity(count)}`;
  document.querySelector('#success-details').textContent = `${money(fees.removal)} × ${reviewQuantity(removed)}`;
  document.querySelector('#upfront-total').textContent = money(count * fees.preparation);
  document.querySelector('#success-total').textContent = money(removed * fees.removal);
  document.querySelector('#estimate-total').textContent = money(count * fees.preparation + removed * fees.removal);
  reviewSteppers.forEach(button => {
    const nextCount = count + Number(button.dataset.reviewStep);
    button.disabled = nextCount < 1 || nextCount > 50;
  });
  countPresets.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.count) === count)));
  outcomePresets.forEach(button => {
    const active = button.dataset.removalOutcome === 'all' ? selectedOutcome === 'all' : removed === 0;
    button.setAttribute('aria-pressed', String(active));
  });
  previousCount = count;
}
countInput?.addEventListener('input', () => {
  if (Number.isInteger(countInput.valueAsNumber) && countInput.validity.valid) updateEstimate(countInput.value);
});
countInput?.addEventListener('blur', () => updateEstimate(countInput.value || previousCount));
formCount?.addEventListener('input', () => {
  const count = formCount.valueAsNumber;
  if (Number.isInteger(count) && count >= 1 && count <= 50) updateEstimate(count);
});
formCount?.addEventListener('change', () => {
  if (formCount.validity.valid) updateEstimate(formCount.value);
});
removedInput?.addEventListener('input', () => {
  const removed = removedInput.valueAsNumber;
  selectedOutcome = removed === previousCount ? 'all' : removed;
  updateEstimate(previousCount);
});
exactRemovedInput?.addEventListener('input', () => {
  if (Number.isInteger(exactRemovedInput.valueAsNumber) && exactRemovedInput.validity.valid) {
    selectedOutcome = exactRemovedInput.valueAsNumber;
    updateEstimate(previousCount);
  }
});
exactRemovedInput?.addEventListener('blur', () => {
  if (Number.isFinite(exactRemovedInput.valueAsNumber) && !exactRemovedInput.validity.valid) {
    selectedOutcome = Math.max(0, Math.min(previousCount, Math.trunc(exactRemovedInput.valueAsNumber)));
  }
  updateEstimate(previousCount);
});
outcomePresets.forEach(button => {
  button.addEventListener('click', () => {
    selectedOutcome = button.dataset.removalOutcome === 'all' ? 'all' : 0;
    updateEstimate(previousCount);
  });
});
reviewSteppers.forEach(button => {
  button.addEventListener('click', () => updateEstimate(previousCount + Number(button.dataset.reviewStep)));
});
countPresets.forEach(button => button.addEventListener('click', () => updateEstimate(button.dataset.count)));
updateEstimate(countInput?.value);

const form = document.querySelector('#assessment-form');
const message = document.querySelector('#form-message');
const submit = document.querySelector('#submit-request');
const resultPanel = document.querySelector('#request-result');
const deliveryHelp = document.querySelector('#delivery-help');
const assessmentFieldErrors = {
  full_name: 'Enter your name.',
  business_name: 'Enter your business name.',
  email_address: 'Enter an email address we can reply to.',
  review_count: 'Enter a whole number from 1 to 50, or leave it blank for one review.'
};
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
  if (values.get('assessment_website') || values.get('website')) return;
  const count = normaliseCount(values.get('review_count'));
  values.set('review_count', count);
  message.textContent = '';
  if (deliveryHelp) deliveryHelp.hidden = true;
  const detail = name => values.get(name)?.trim() || '';
  const singleLine = name => detail(name).replace(/[\r\n\t]+/g, ' ');
  for (const field of ['full_name', 'business_name', 'email_address', 'review_url']) {
    values.set(field, singleLine(field));
  }
  const prepareDownload = link => {
    const previewDetail = name => detail(name) || 'Not provided';
    const text = [
      'ReviewResolve — assessment request',
      '',
      `Name: ${previewDetail('full_name')}`,
      `Business: ${previewDetail('business_name')}`,
      `Email: ${previewDetail('email_address')}`,
      `Phone: ${previewDetail('phone_number')}`,
      `Number of reviews: ${count}`,
      `Google profile link or business details: ${previewDetail('review_url')}`,
      '',
      `Review concern: ${previewDetail('concern_category')}`,
      `Review links:\n${previewDetail('review_links')}`,
      `Context: ${previewDetail('reason')}`,
      '',
      `Upfront service fees if approved: ${money(count * fees.preparation)}`,
      `Success fees: ${money(fees.removal)} per successful removal`,
      `Total service fees if all removed: ${money(count * (fees.preparation + fees.removal))}`,
      'Any applicable tax and written terms must be confirmed before paid work.',
      '',
      live ? 'The website could not confirm receipt. This file is a local copy of the details you entered.' :
        'This request was prepared locally. It has not been sent to ReviewResolve.'
    ].join('\n');
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    link.href = downloadUrl;
  };
  if (!live) {
    prepareDownload(document.querySelector('#download-request'));
    form.hidden = true; resultPanel.hidden = false; resultPanel.focus();
    return;
  }
  const showDownload = () => {
    const link = document.querySelector('#download-failed-request');
    if (deliveryHelp && link) {
      prepareDownload(link);
      deliveryHelp.hidden = false;
    }
  };
  // Keep optional details with the lead in its existing Additional context column.
  const concern = singleLine('concern_category');
  const phone = singleLine('phone_number');
  const context = [detail('reason'), concern && 'Review concern: ' + concern, phone && 'Phone: ' + phone]
    .filter(Boolean).join('\n');
  const request = new URLSearchParams(values);
  request.set('reason', context);
  request.delete('concern_category');
  request.delete('phone_number');
  submit.disabled = true; submit.textContent = 'Sending your request…';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const details = request.toString();
    if (pendingRequest?.details !== details) {
      pendingRequest = { details, id: crypto.randomUUID() };
    }
    const body = new URLSearchParams(pendingRequest.compatibleDetails ?? details);
    body.set('request_id', pendingRequest.id);
    const send = async () => {
      const response = await fetch(endpoint, { method: 'POST', body, credentials: 'omit', signal: controller.signal });
      if (!response.ok) throw new Error('Request not confirmed');
      return response.json();
    };
    let result = await send();
    const businessDetails = body.get('review_url');
    // Older receivers accept URLs only in Business link. Retry only after they explicitly reject the first payload.
    if (result.result === 'error' && result.code === 'invalid_input' && result.field == null &&
        businessDetails && !/^https?:\/\/\S+$/i.test(businessDetails)) {
      const labelledDetails = 'Business details: ' + businessDetails;
      const contextLimit = 5000 - labelledDetails.length - 1;
      const shortenedContext = context.slice(0, contextLimit).replace(/[\uD800-\uDBFF]$/, '').trimEnd();
      body.set('review_url', '');
      body.set('reason', [shortenedContext, labelledDetails].filter(Boolean).join('\n'));
      pendingRequest.compatibleDetails = body.toString();
      result = await send();
    }
    if (result.result === 'error' && result.code === 'throttled') {
      message.textContent = 'You’ve reached the submission limit. Your details are still here. Please try again later.';
      showDownload();
      return;
    }
    if (result.result === 'error' && result.code === 'invalid_input' && Object.hasOwn(assessmentFieldErrors, result.field)) {
      message.textContent = assessmentFieldErrors[result.field];
      form.elements?.namedItem(result.field)?.focus();
      return;
    }
    if (result.result !== 'success' || result.reference !== pendingRequest.id) throw new Error('Delivery not confirmed');
    pendingRequest = undefined;
    document.querySelector('#result-title').textContent = 'Your request has been received.';
    document.querySelector('#result-copy').textContent = 'We’ll review your details and reply to the email address you provided. No payment has been taken.';
    document.querySelector('#download-request').hidden = true;
    document.querySelector('#edit-request').hidden = true;
    form.hidden = true; resultPanel.hidden = false; resultPanel.focus();
  } catch {
    message.textContent = 'We couldn’t confirm delivery. Your details are still here. Please try again shortly.';
    showDownload();
  }
  finally { clearTimeout(timeout); submit.disabled = false; submit.textContent = 'Request my free assessment'; }
});
document.querySelector('#edit-request')?.addEventListener('click', () => { resultPanel.hidden = true; form.hidden = false; form.querySelector('input').focus(); });
