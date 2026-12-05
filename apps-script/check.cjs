const assert = require('node:assert/strict');
const { createHash, webcrypto } = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { isDate } = require('node:util').types;
const vm = require('node:vm');

const source = readFileSync(path.join(__dirname, 'Code.gs'), 'utf8');
const properties = new Map();
const cache = new Map();
const rows = [];
const timestampNotes = new Map();
const notificationNotes = new Map();
const timestampFormats = new Map();
const owner = 'uk-enquiries@example.invalid';
const emails = [];
let failMail = false;
let quota = 100;
let quotaChecks = 0;
let sheetExists = false;
let sheetTimeZone = 'Europe/London';
let canLock = true;
let locked = false;
let failWrite = false;
let failMailStatusClear = false;
let flushed = false;
let maxRows = 2;
const sheet = {
  getMaxColumns: () => 26,
  getMaxRows: () => maxRows,
  getLastRow: () => rows.length,
  insertRowsAfter(after, count) {
    assert.ok(locked);
    assert.equal(after, maxRows);
    maxRows += count;
  },
  setFrozenRows: count => assert.equal(count, 1),
  getRange(row, column, length = 1, columns = 1) {
    const start = row - 1;
    const offset = column - 1;
    assert.ok(start + length <= maxRows, 'The range must fit within the sheet grid');
    const notes = column === 1 ? timestampNotes : notificationNotes;
    return {
      getValues: () => rows.slice(start, start + length).map(r => r.slice(offset, offset + columns)),
      getDisplayValues() {
        return this.getValues().map(values => values.map(value => String(value).replace(/^'(?=[=+@-])/, '')));
      },
      getValue: () => rows[start]?.[offset] ?? '',
      getNotes() {
        assert.ok(column === 1 || column === 2);
        assert.equal(columns, 1);
        return Array.from({ length }, (_, index) => [notes.get(row + index) ?? '']);
      },
      getNote() { return notes.get(row) ?? ''; },
      setNote(note) {
        assert.ok(locked);
        assert.ok(column === 1 || column === 2);
        assert.equal(length, 1);
        assert.equal(columns, 1);
        if (note) notes.set(row, note);
        else notes.delete(row);
        flushed = false;
      },
      clearNote() {
        if (column === 2 && failMailStatusClear) throw new Error('Simulated failure after email acceptance');
        this.setNote(null);
      },
      setNumberFormat(format) {
        assert.equal(column, 1);
        assert.equal(length, 1);
        assert.equal(columns, 1);
        timestampFormats.set(row, format);
        flushed = false;
      },
      setValues(values) {
        assert.equal(column, 1);
        assert.equal(length, 1);
        assert.equal(columns, 8);
        assert.equal(row, rows.length + 1);
        assert.equal(values.length, 1);
        assert.equal(values[0].length, columns);
        if (row > 1) {
          assert.ok(locked);
          assert.ok(timestampNotes.has(row) && flushed, 'Persist the request note before writing lead values');
          if (failWrite) throw new Error('Simulated unavailable storage');
        }
        rows.push(Array.from(values[0]));
        flushed = false;
      }
    };
  }
};
const spreadsheet = {
  getId: () => 'mock-spreadsheet',
  setSpreadsheetTimeZone: timeZone => { sheetTimeZone = timeZone; },
  getSheetByName: name => name === 'Leads' && sheetExists ? sheet : null,
  insertSheet(name) {
    assert.equal(name, 'Leads');
    sheetExists = true;
    return sheet;
  }
};
const context = vm.createContext({
  MailApp: {
    getRemainingDailyQuota() { quotaChecks++; return quota; },
    sendEmail(message) {
      assert.equal(message.to, owner);
      if (message.replyTo) {
        assert.ok(flushed, 'A lead must be saved before its owner email');
        assert.ok(rows.some(row => row[4] === message.replyTo), 'The email should refer to the saved lead');
      }
      if (failMail || quota === 0) throw new Error('Simulated mail failure');
      emails.push(message);
    }
  },
  SpreadsheetApp: {
    getActiveSpreadsheet: () => spreadsheet,
    openById(id) {
      assert.equal(id, 'mock-spreadsheet');
      return spreadsheet;
    },
    flush: () => { flushed = true; }
  },
  PropertiesService: {
    getScriptProperties: () => ({
      getProperty: key => properties.get(key),
      setProperty: (key, value) => properties.set(key, value)
    })
  },
  LockService: {
    getScriptLock: () => ({
      tryLock: () => {
        assert.equal(locked, false);
        locked = canLock;
        return locked;
      },
      releaseLock: () => {
        assert.ok(locked);
        locked = false;
      }
    })
  },
  CacheService: {
    getScriptCache: () => ({
      get: key => cache.get(key),
      put: (key, value) => cache.set(key, value)
    })
  },
  Utilities: {
    DigestAlgorithm: { SHA_256: 'sha256' },
    Charset: { UTF_8: 'utf8' },
    computeDigest: (algorithm, value, charset) => createHash(algorithm).update(value, charset).digest(),
    base64EncodeWebSafe: bytes => bytes.toString('base64url')
  },
  ContentService: {
    MimeType: { JSON: 'json' },
    createTextOutput: value => ({
      setMimeType(type) {
        assert.equal(type, 'json');
        return value;
      }
    })
  },
  console: { error: () => {}, warn: () => {}, info: () => {}, log: () => {} }
});
vm.runInContext(source, context);

const payload = {
  request_id: '1e286afe-8ec3-44a4-9228-149fefd145b7',
  full_name: 'Jamie Example',
  business_name: '=Example Store',
  email_address: 'jamie@example.invalid',
  phone_number: '+44 7700 900123',
  review_count: '2',
  review_url: 'Example Store, 10 High Street, Brighton',
  concern_category: 'Off-topic content',
  review_links: 'https://maps.app.goo.gl/example-one\nhttps://maps.app.goo.gl/example-two',
  reason: 'First line\nSecond line',
  source: 'untrusted input',
  status: 'untrusted input',
  spreadsheetId: 'untrusted input'
};
const headers = [
  'Received time', 'Service + number of reviews', 'Name', 'Business name',
  'Email', 'Business link', 'Review link', 'Additional context'
];
const post = (fields, type = 'application/x-www-form-urlencoded;charset=UTF-8') =>
  JSON.parse(context.doPost({ postData: { length: 600, type }, parameter: fields }));

assert.deepEqual(JSON.parse(context.doGet()), { result: 'error', code: 'post_required' });
const health = () => JSON.parse(context.doGet({ parameter: { health: '1' } }));
assert.deepEqual(health(), { result: 'success', version: '2026-12-04-direct-crm', ready: false });
assert.deepEqual(post(payload), { result: 'error', code: 'unavailable' });
assert.throws(() => context.setupReviewResolve(), /email|inbox|recipient/i);
properties.set('NOTIFICATION_EMAIL', owner + ', second@example.invalid');
assert.throws(() => context.setupReviewResolve(), /email|inbox|recipient/i);
properties.set('NOTIFICATION_EMAIL', owner);
quota = 0;
context.setupReviewResolve();
assert.ok(quotaChecks > 0);
quota = 100;
context.setupReviewResolve();
assert.equal(properties.get('REVIEWRESOLVE_SPREADSHEET_ID'), 'mock-spreadsheet');
assert.deepEqual(rows[0], headers);
assert.equal(rows.length, 1);
assert.deepEqual(health(), { result: 'success', version: '2026-12-04-direct-crm', ready: true });
assert.equal(sheetTimeZone, 'America/Toronto');
assert.equal(JSON.parse(readFileSync(path.join(__dirname, 'appsscript.json'), 'utf8')).timeZone, sheetTimeZone);
assert.ok(JSON.parse(readFileSync(path.join(__dirname, 'appsscript.json'), 'utf8')).oauthScopes.includes('https://www.googleapis.com/auth/script.send_mail'));
const torontoTime = new Intl.DateTimeFormat('en-GB', { timeZone: sheetTimeZone, timeStyle: 'medium', hourCycle: 'h23' });
assert.equal(torontoTime.format(new Date('2026-01-15T12:00:00Z')), '07:00:00');
assert.equal(torontoTime.format(new Date('2026-07-15T12:00:00Z')), '08:00:00');

for (const [field, value] of [
  ['full_name', ' '], ['business_name', ' '], ['email_address', 'not-an-address'],
  ['review_count', '51'], ['review_count', '1.5'], ['review_count', '0']
]) assert.deepEqual(post({ ...payload, [field]: value }), { result: 'error', code: 'invalid_input', field });
for (const invalid of [{ request_id: 'not-a-uuid' }, { website: 'spam' }, { assessment_website: 'spam' }]) {
  assert.deepEqual(post({ ...payload, ...invalid }), { result: 'error', code: 'invalid_input' });
}
assert.deepEqual(post(payload, 'application/json'), { result: 'error', code: 'invalid_input' });
assert.equal(rows.length, 1);
assert.equal(emails.length, 0);

const success = { result: 'success', reference: payload.request_id };
assert.deepEqual(post({ ...payload, to: 'other@example.invalid', NOTIFICATION_EMAIL: 'other@example.invalid' }), success);
assert.equal(emails.length, 1);
assert.equal(emails[0].replyTo, payload.email_address);
const expectedBody = [
  'Website: ReviewResolve.co.uk', 'Name: Jamie Example', 'Business: =Example Store',
  'Email: jamie@example.invalid', 'Links: https://maps.app.goo.gl/example-one',
  'https://maps.app.goo.gl/example-two', 'Reviews requested: 2', 'Paid: Unknown'
].join('\n');
assert.equal(emails[0].body, expectedBody);
assert.ok(flushed && !locked);
assert.equal(timestampNotes.get(2), payload.request_id);
assert.ok(isDate(rows[1][0]) && Number.isFinite(rows[1][0].getTime()));
assert.equal(timestampFormats.get(2), 'yyyy-mm-dd hh:mm:ss');
assert.deepEqual(rows[1].slice(1), [
  'Google review removal · 2 reviews', payload.full_name, "'=Example Store", payload.email_address,
  payload.review_url, payload.review_links, payload.reason
]);
assert.deepEqual(post(payload), success);
assert.equal(rows.length, 2);
assert.equal(emails.length, 1);

const other = { ...payload, request_id: '1e286afe-8ec3-44a4-9228-149fefd145b8' };
canLock = false;
assert.deepEqual(post(other), { result: 'error', code: 'unavailable' });
canLock = true;
failWrite = true;
assert.deepEqual(post(other), { result: 'error', code: 'unavailable' });
assert.equal(locked, false);
assert.equal(rows.length, 2);
assert.equal(maxRows, 3);
assert.equal(timestampNotes.get(3), other.request_id);
assert.equal(emails.length, 1);
failWrite = false;
assert.deepEqual(post({ ...other, review_count: '1', review_url: '=1+1' }), { result: 'success', reference: other.request_id });
assert.equal(rows.length, 3);
assert.equal(rows[2][1], 'Google review removal · 1 review');
assert.equal(rows[2][5], "'=1+1");
assert.deepEqual(post(other), { result: 'success', reference: other.request_id });
assert.equal(rows.length, 3);
cache.clear();
for (let suffix = 1; suffix <= 5; suffix++) {
  const reference = '1e286afe-8ec3-44a4-9228-149fefd145c' + suffix;
  assert.deepEqual(post({ ...payload, request_id: reference }), { result: 'success', reference });
}
const unrecorded = { ...other, request_id: '1e286afe-8ec3-44a4-9228-149fefd145b9' };
assert.deepEqual(post(unrecorded), { result: 'error', code: 'throttled' });
assert.equal(emails.length, 7);
assert.equal(rows.length, 8);
assert.deepEqual(post(payload), success);
assert.equal(rows.length, 8);

rows[0][0] = 'Different schema';
assert.throws(() => context.setupReviewResolve(), /header/i);
assert.equal(rows[0][0], 'Different schema');
assert.deepEqual(post(other), { result: 'error', code: 'unavailable' });
assert.equal(health().ready, false);
rows[0][0] = headers[0];

const minimum = {
  request_id: '1e286afe-8ec3-44a4-9228-149fefd145d1',
  full_name: '  Jo Example ',
  business_name: ' A & B Café ',
  email_address: ' jo+reviews@example.invalid '
};
assert.deepEqual(post(minimum), { result: 'success', reference: minimum.request_id });
assert.equal(emails.at(-1).body, [
  'Website: ReviewResolve.co.uk', 'Name: Jo Example', 'Business: A & B Café',
  'Email: jo+reviews@example.invalid', 'Links: Not provided', 'Reviews requested: 1', 'Paid: Unknown'
].join('\n'));
assert.deepEqual(rows.at(-1).slice(1), ['Google review removal · 1 review', 'Jo Example', 'A & B Café', 'jo+reviews@example.invalid', '', '', '']);
const optional = {
  ...minimum,
  request_id: '1e286afe-8ec3-44a4-9228-149fefd145d2',
  review_count: ' ',
  review_url: 'Brighton\tBN1\nA & B Café',
  review_links: 'Example review 1\r\nExample review 2',
  reason: 'a'.repeat(4999) + '🙂',
  concern_category: 'Unrecognised category from an old client'
};
assert.deepEqual(post(optional), { result: 'success', reference: optional.request_id });
assert.equal(rows.at(-1)[1], 'Google review removal · 1 review');
assert.equal(rows.at(-1)[5], 'Brighton BN1 A & B Café');
assert.equal(rows.at(-1)[6], 'Example review 1\nExample review 2');
assert.equal(rows.at(-1)[7], 'a'.repeat(4999));
const beforeTestMail = { emails: emails.length, rows: rows.length };
context.sendReviewResolveTestEmail();
assert.equal(emails.length, beforeTestMail.emails + 1);
assert.equal(rows.length, beforeTestMail.rows);
assert.match(emails.at(-1).subject, /test/i);

const pending = {
  ...payload, request_id: '1e286afe-8ec3-44a4-9228-149fefd145e1',
  email_address: 'brighton@example.invalid',
  review_url: 'maps.app.goo.gl/profile',
  reason: 'This is about Brighton.\nhttps://maps.app.goo.gl/example-one\nhttps://share.google/extra\nReview concern: Off-topic content\nPhone: +44 7700 900123'
};
const pendingSuccess = { result: 'success', reference: pending.request_id };
const sentBeforeFailure = emails.length;
failMail = true;
assert.deepEqual(post(pending), pendingSuccess, 'Saving a lead still succeeds when mail fails');
const pendingRow = rows.length;
assert.equal(notificationNotes.get(pendingRow), 'email:pending');
assert.equal(emails.length, sentBeforeFailure);
assert.deepEqual(post({ ...pending, email_address: 'someone-else@example.invalid', reason: 'Changed on retry' }), pendingSuccess);
assert.equal(rows.length, pendingRow);
failMail = false;
assert.deepEqual(post(pending), pendingSuccess);
assert.equal(emails.length, sentBeforeFailure, 'A public retry cannot trigger mail, even for a pending lead');
context.retryReviewResolveEmails();
assert.equal(emails.length, sentBeforeFailure + 1);
assert.equal(emails.at(-1).replyTo, pending.email_address);
const retryBody = [
  'Website: ReviewResolve.co.uk', 'Name: Jamie Example', 'Business: =Example Store',
  'Email: brighton@example.invalid', 'Links: maps.app.goo.gl/profile', 'https://maps.app.goo.gl/example-one',
  'https://maps.app.goo.gl/example-two', 'https://share.google/extra', 'Reviews requested: 2', 'Paid: Unknown'
].join('\n');
assert.equal(emails.at(-1).body, retryBody);
assert.equal(context.ownerMessage_(pending), retryBody, 'Fresh and retried notifications have the same summary');
assert.equal(rows[pendingRow - 1][7], pending.reason, 'UK phone and concern still reach the full sheet');
assert.ok(!notificationNotes.get(pendingRow));
context.retryReviewResolveEmails();
assert.deepEqual(post(pending), pendingSuccess);
assert.equal(emails.length, sentBeforeFailure + 1, 'Exclude sent and historical rows');

properties.delete('NOTIFICATION_EMAIL');
const missingInbox = { ...pending, request_id: '1e286afe-8ec3-44a4-9228-149fefd145e2' };
assert.deepEqual(post(missingInbox), { result: 'success', reference: missingInbox.request_id });
assert.equal(emails.length, sentBeforeFailure + 1);
assert.equal(notificationNotes.get(rows.length), 'email:pending');
properties.set('NOTIFICATION_EMAIL', owner);
context.retryReviewResolveEmails();
assert.equal(emails.length, sentBeforeFailure + 2);
failMailStatusClear = true;
const uncertain = {
  ...pending, request_id: '1e286afe-8ec3-44a4-9228-149fefd145e3',
  reason: 'Phone: the caller threatened us.'
};
assert.deepEqual(post(uncertain), { result: 'success', reference: uncertain.request_id });
assert.ok(!emails.at(-1).body.includes(uncertain.reason), 'Customer comments live in the sheet');
assert.equal(rows.at(-1)[7], uncertain.reason);
assert.equal(notificationNotes.get(rows.length), 'email:sending');
failMailStatusClear = false;
assert.equal(emails.length, sentBeforeFailure + 3);
context.retryReviewResolveEmails();
assert.equal(emails.length, sentBeforeFailure + 3, 'An interrupted status update must not duplicate an accepted notification');
console.log('Passed: setup, lead validation, fixed sheet, duplicate retries, rate limits, owner email and pending notification recovery.');

const crmLead = { ...payload, request_id: '1e286afe-8ec3-44a4-9228-149fefd145f1', email_address: 'crm-check@example.invalid' };
const crmDeliveries = new Map();
const crmAttempts = [];
let crmAvailable = true;
context.queueCrmLead_ = (savedSheet, row, brand, data) => {
  assert.equal(savedSheet, sheet);
  assert.ok(locked && flushed, 'The CRM queue requires a committed sheet row');
  assert.equal(brand, 'reviewresolve');
  assert.equal(timestampNotes.get(row), data.requestRef);
  assert.equal(rows[row - 1][4], data.email);
  crmDeliveries.set(row, data.requestRef);
};
context.forwardQueuedCrmLead_ = (savedSheet, row, brand, reference) => {
  assert.equal(savedSheet, sheet);
  assert.ok(!locked, 'The sheet lock must be released before the CRM fetch');
  assert.equal(brand, 'reviewresolve');
  assert.equal(crmDeliveries.get(row), reference);
  crmAttempts.push(reference);
  if (!crmAvailable) throw new Error('Simulated CRM outage');
  crmDeliveries.delete(row);
};
context.drainCrmLeads_ = (savedSheet, brand) => {
  const queued = [...crmDeliveries];
  for (const [row, reference] of queued) context.forwardQueuedCrmLead_(savedSheet, row, brand, reference);
  return { delivered: queued.length };
};
assert.deepEqual(post(crmLead), { result: 'success', reference: crmLead.request_id });
assert.deepEqual(post(crmLead), { result: 'success', reference: crmLead.request_id });
assert.deepEqual(crmAttempts, [crmLead.request_id]);
assert.equal(crmDeliveries.size, 0);

const crmRetry = { ...crmLead, request_id: '1e286afe-8ec3-44a4-9228-149fefd145f2' };
crmAvailable = false;
assert.deepEqual(post(crmRetry), { result: 'success', reference: crmRetry.request_id });
assert.equal(crmDeliveries.get(rows.length), crmRetry.request_id);
crmAvailable = true;
assert.deepEqual(context.retryCrmLeadForwarding(), { delivered: 1 });
assert.deepEqual(crmAttempts, [crmLead.request_id, crmRetry.request_id, crmRetry.request_id]);
assert.equal(crmDeliveries.size, 0);
delete context.queueCrmLead_;
delete context.forwardQueuedCrmLead_;
delete context.drainCrmLeads_;
console.log('Passed: immediate CRM delivery, duplicate submissions and CRM outage recovery.');

async function checkFormRetry() {
  rows[0][0] = headers[0];
  cache.clear();
  const startingRows = rows.length;
  const startingEmails = emails.length;
  const selector = id => elements.get(id);
  const elements = new Map([
    '#assessment-form', '#form-message', '#submit-request', '#request-result',
    '#preview-notice', '#result-title', '#result-copy', '#download-request', '#edit-request', '#delivery-help',
    '#download-failed-request'
  ].map(id => [id, { addEventListener() {}, hidden: false, textContent: '' }]));
  const form = selector('#assessment-form');
  const result = selector('#request-result');
  let submit;
  form.reportValidity = () => true;
  form.addEventListener = (event, listener) => { if (event === 'submit') submit = listener; };
  result.hidden = true;
  result.focus = () => { result.focused = true; };
  const formFields = { ...payload, email_address: 'retry@example.invalid' };
  delete formFields.request_id;
  const requests = [];
  let saveCount = 0;
  vm.runInNewContext(readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8'), {
    document: { querySelector: selector, querySelectorAll: () => [], addEventListener() {} },
    window: { REVIEWRESOLVE_CONFIG: { enquiryEndpoint: 'https://script.google.com/macros/s/mock-deployment/exec' } },
    FormData: class { constructor() { return new Map(Object.entries(formFields)); } },
    crypto: webcrypto, URL, Blob, URLSearchParams, AbortController, setTimeout, clearTimeout,
    async fetch(url, options) {
      assert.equal(url, 'https://script.google.com/macros/s/mock-deployment/exec');
      assert.equal(options.method, 'POST');
      assert.equal(options.credentials, 'omit');
      const parameters = Object.fromEntries(options.body);
      requests.push(parameters);
      if (parameters.review_url && !/^https?:\/\/\S+$/i.test(parameters.review_url)) {
        return { ok: true, json: async () => ({ result: 'error', code: 'invalid_input' }) };
      }
      const response = post(parameters);
      assert.equal(response.result, 'success');
      if (++saveCount === 1) throw new TypeError('Simulated lost connection after save');
      return { ok: true, json: async () => response };
    }
  });
  const event = { preventDefault() {} };
  await submit(event);
  assert.equal(rows.length, startingRows + 1);
  assert.match(selector('#form-message').textContent, /try again/);
  assert.equal(selector('#delivery-help').hidden, false);
  const errorCopy = await (await fetch(selector('#download-failed-request').href)).text();
  assert.ok(errorCopy.includes(payload.review_url), 'The fallback copy keeps the original business details');
  assert.ok(errorCopy.includes(payload.reason), 'The fallback copy keeps the original context');
  assert.match(errorCopy, /could not confirm receipt/);
  assert.equal(form.hidden, false);
  assert.equal(result.hidden, true);
  await submit(event);
  assert.equal(requests.length, 3);
  assert.equal(requests[0].review_url, payload.review_url);
  assert.equal(requests[1].review_url, '');
  assert.equal(requests[1].request_id, requests[0].request_id);
  assert.deepEqual(requests[2], requests[1]);
  assert.equal(rows.length, startingRows + 1);
  assert.equal(rows[startingRows][7], [
    payload.reason, 'Review concern: ' + payload.concern_category,
    'Phone: ' + payload.phone_number, 'Business details: ' + payload.review_url
  ].join('\n'));
  assert.equal(emails.length, startingEmails + 1);
  assert.equal(emails.at(-1).replyTo, formFields.email_address);
  assert.equal(emails.at(-1).body, expectedBody.replace(payload.email_address, formFields.email_address));
  assert.equal(form.hidden, true);
  assert.equal(result.hidden, false);
  assert.equal(result.focused, true);
  assert.match(selector('#result-title').textContent, /has been received/);
  formFields.review_url = '';
  formFields.review_links = '';
  for (const link of ['https://share.google/example', 'maps.app.goo.gl/Example']) {
    form.hidden = false;
    formFields.reason = 'I meant this review: ' + link + '. This is the same one (' + link + '). A separate site is https://example.invalid/omit.';
    const before = emails.length;
    await submit(event);
    assert.equal(emails.length, before + 1);
    assert.equal(emails.at(-1).body, [
      'Website: ReviewResolve.co.uk', 'Name: Jamie Example', 'Business: =Example Store',
      'Email: ' + formFields.email_address, 'Links: ' + link, 'Reviews requested: 2', 'Paid: Unknown'
    ].join('\n'));
    assert.ok(rows.at(-1)[7].includes(formFields.reason));
  }
  console.log('Passed: legacy form recovery, duplicate retries and review links supplied only in a comment.');
}

checkFormRetry().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
