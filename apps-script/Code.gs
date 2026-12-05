const LEADS_TAB = 'Leads';
const SHEET_PROPERTY = 'REVIEWRESOLVE_SPREADSHEET_ID';
const LEADS_TIME_ZONE = 'America/Toronto';
const RECEIVED_TIME_FORMAT = 'yyyy-mm-dd hh:mm:ss';
const FORM_VERSION = '2026-12-04-direct-crm';
const PENDING_EMAIL = 'email:pending';
const LEAD_HEADERS = [
  'Received time',
  'Service + number of reviews',
  'Name',
  'Business name',
  'Email',
  'Business link',
  'Review link',
  'Additional context'
];
const TEXT_LIMITS = {
  full_name: 120,
  business_name: 180,
  email_address: 254,
  review_url: 2000,
  review_links: 4000,
  reason: 5000
};
const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_ADDRESS = /^[^\s@<>]+@[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)*$/i;

// Run from the Apps Script editor opened from the dedicated lead spreadsheet.
function setupReviewResolve() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error('Open Apps Script from the ReviewResolve spreadsheet first.');

  const properties = PropertiesService.getScriptProperties();
  notificationInbox_();
  MailApp.getRemainingDailyQuota(); // Request the send-mail permission during owner setup.
  const existingId = properties.getProperty(SHEET_PROPERTY);
  if (existingId && existingId !== spreadsheet.getId()) {
    throw new Error('This project already points to a different spreadsheet.');
  }

  const sheet = spreadsheet.getSheetByName(LEADS_TAB) || spreadsheet.insertSheet(LEADS_TAB);
  if (sheet.getLastRow() === 0) {
    if (sheet.getMaxColumns() < LEAD_HEADERS.length) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), LEAD_HEADERS.length - sheet.getMaxColumns());
    }
    sheet.getRange(1, 1, 1, LEAD_HEADERS.length).setValues([LEAD_HEADERS]);
    sheet.setFrozenRows(1);
  }
  if (!hasLeadHeaders_(sheet)) throw new Error('The Leads tab has a different header row. No data was overwritten.');
  spreadsheet.setSpreadsheetTimeZone(LEADS_TIME_ZONE);
  SpreadsheetApp.flush();
  properties.setProperty(SHEET_PROPERTY, spreadsheet.getId());
}

function doGet(event) {
  if (!event || !event.parameter || event.parameter.health !== '1') {
    return json_({ result: 'error', code: 'post_required' });
  }
  let ready = false;
  try {
    const spreadsheetId = PropertiesService.getScriptProperties().getProperty(SHEET_PROPERTY);
    ready = Boolean(spreadsheetId && leadSheet_(spreadsheetId));
  } catch (error) {
    // Publish readiness without revealing spreadsheet details or error data.
  }
  return json_({ result: 'success', version: FORM_VERSION, ready });
}

function doPost(event) {
  const { lead, field } = validateLead_(event);
  if (!lead) return json_({ result: 'error', code: 'invalid_input', field });

  let lock;
  let locked = false;
  let sheet;
  let row;
  try {
    const spreadsheetId = PropertiesService.getScriptProperties().getProperty(SHEET_PROPERTY);
    if (!spreadsheetId) return json_({ result: 'error', code: 'unavailable' });

    lock = LockService.getScriptLock();
    locked = lock.tryLock(5000);
    if (!locked) return json_({ result: 'error', code: 'unavailable' });

    sheet = leadSheet_(spreadsheetId);
    if (!sheet) return json_({ result: 'error', code: 'unavailable' });

    const lastRow = sheet.getLastRow();
    if (hasSavedLead_(sheet, lastRow, lead.request_id)) {
      return json_({ result: 'success', reference: lead.request_id });
    }

    if (!rateLimit_(CacheService.getScriptCache(), lead.email_address)) {
      return json_({ result: 'error', code: 'throttled' });
    }

    row = lastRow + 1;
    if (row > sheet.getMaxRows()) sheet.insertRowsAfter(lastRow, 1);
    // Record the reference first so a lost response cannot duplicate a saved lead.
    const receivedTime = sheet.getRange(row, 1, 1, 1);
    receivedTime.setNote(lead.request_id);
    receivedTime.setNumberFormat(RECEIVED_TIME_FORMAT);
    sheet.getRange(row, 2, 1, 1).setNote(PENDING_EMAIL);
    SpreadsheetApp.flush();
    sheet.getRange(row, 1, 1, LEAD_HEADERS.length).setValues([[
      new Date(),
      'Google review removal · ' + lead.review_count + (lead.review_count === 1 ? ' review' : ' reviews'),
      textCell_(lead.full_name),
      textCell_(lead.business_name),
      textCell_(lead.email_address),
      textCell_(lead.review_url),
      textCell_(lead.review_links),
      textCell_(lead.reason)
    ]]);
    SpreadsheetApp.flush();
    if (typeof queueCrmLead_ === 'function') {
      try {
        queueCrmLead_(sheet, row, 'reviewresolve', {
          requestRef: lead.request_id,
          name: lead.full_name,
          businessName: lead.business_name,
          email: lead.email_address,
          pricingPlan: 'Google review removal',
          businessProfile: lead.review_url,
          reviewCount: lead.review_count,
          reviewLinks: lead.review_links,
          context: lead.reason,
          source: 'ReviewResolve UK website'
        });
      } catch (_) {
        console.error('ReviewResolve lead saved; CRM delivery could not be queued.');
      }
    }
    // A saved enquiry succeeds even if its email must be delivered later.
    try {
      deliverLeadEmail_(sheet, row, lead);
    } catch (error) {
      console.error('ReviewResolve owner notification needs attention on Leads row ' + row + '.');
    }
  } catch (error) {
    // Do not send storage details or log visitor data.
    console.error('ReviewResolve could not save an enquiry.');
    return json_({ result: 'error', code: 'unavailable' });
  } finally {
    if (locked) lock.releaseLock();
  }

  if (typeof forwardQueuedCrmLead_ === 'function') {
    try {
      forwardQueuedCrmLead_(sheet, row, 'reviewresolve', lead.request_id);
    } catch (_) {
      console.error('ReviewResolve lead saved; CRM delivery will use the retry queue.');
    }
  }
  return json_({ result: 'success', reference: lead.request_id });
}

// Install an owner-run time-driven trigger for this function after webhook setup.
function retryCrmLeadForwarding() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty(SHEET_PROPERTY);
  const sheet = spreadsheetId && leadSheet_(spreadsheetId);
  if (!sheet) throw new Error('Run setupReviewResolve first.');
  return drainCrmLeads_(sheet, 'reviewresolve');
}

function notificationInbox_() {
  const inbox = (PropertiesService.getScriptProperties().getProperty('NOTIFICATION_EMAIL') || '').trim();
  if (!EMAIL_ADDRESS.test(inbox) || /[,;:]/.test(inbox)) {
    throw new Error('Set NOTIFICATION_EMAIL to one monitored owner inbox in Script Properties.');
  }
  return inbox;
}

function ownerMessage_(lead) {
  const links = new Set();
  const isLink = value => /^(?:https?:\/\/[^\s<>"]+|(?:[\da-z-]+\.)+[a-z]{2,63}(?:[/?#][^\s<>"]*)?)$/i.test(value);
  const isReviewLink = /^(?:https?:\/\/)?(?:(?:share\.google|maps\.app\.goo\.gl|g\.page)\/|g\.co\/kgs\/|(?:www\.)?google\.(?:com|ca|co\.uk)\/maps(?:[/?#]|$)|maps\.google\.(?:com|ca|co\.uk)\/|search\.google\.com\/local\/(?:reviews|writereview)(?:[/?#]|$))/i;
  const linkWords = line => line.trim().split(/\s+/).map(word => word
    .replace(/[.!,;]+$/, '')
    .replace(/^[<("'“‘\[](.+)[)"'”’>\]]$/, '$1'));
  for (const word of linkWords(lead.review_url + '\n' + lead.review_links)) {
    if (isLink(word)) links.add(word);
  }
  // Include standalone links and Google review links embedded in a comment.
  for (const line of lead.reason.split('\n')) {
    const words = linkWords(line);
    const candidates = words.every(isLink) ? words : words.filter(word => isReviewLink.test(word));
    candidates.forEach(link => links.add(link));
  }
  return [
    'Website: ReviewResolve.co.uk',
    'Name: ' + lead.full_name,
    'Business: ' + lead.business_name,
    'Email: ' + lead.email_address,
    'Links: ' + ([...links].join('\n') || 'Not provided'),
    'Reviews requested: ' + (lead.review_count || 'N/A'),
    // This site does not collect a paid or organic traffic signal.
    'Paid: Unknown'
  ].join('\n');
}

// The caller holds the script lock. Keep a distinct state while sending so a
// failure clearing the note after MailApp accepts a message cannot send it twice.
function deliverLeadEmail_(sheet, row, lead) {
  const message = {
    to: notificationInbox_(),
    subject: 'ReviewResolve UK enquiry – ' + lead.business_name,
    body: ownerMessage_(lead)
  };
  if (EMAIL_ADDRESS.test(lead.email_address) && !/[,;:]/.test(lead.email_address)) message.replyTo = lead.email_address;
  const status = sheet.getRange(row, 2, 1, 1);
  status.setNote('email:sending');
  SpreadsheetApp.flush();
  try {
    MailApp.sendEmail(message);
  } catch (error) {
    status.setNote(PENDING_EMAIL);
    SpreadsheetApp.flush();
    throw error;
  }
  status.clearNote();
  SpreadsheetApp.flush();
}

// Run in the editor, or with an hourly time-driven trigger. Only new leads
// explicitly marked pending are eligible. Historic rows have no delivery note.
function retryReviewResolveEmails() {
  const sheet = leadSheet_(PropertiesService.getScriptProperties().getProperty(SHEET_PROPERTY));
  if (!sheet) throw new Error('Run setupReviewResolve first.');
  const count = sheet.getLastRow() - 1;
  if (count < 1) return;
  const pending = sheet.getRange(2, 2, count, 1).getNotes();
  let sent = 0;
  for (let index = 0; index < count && sent < 10; index++) {
    if (pending[index][0] !== PENDING_EMAIL) continue;
    const row = index + 2;
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) return;
    try {
      if (sheet.getRange(row, 2, 1, 1).getNote() !== PENDING_EMAIL) continue;
      const [values] = sheet.getRange(row, 1, 1, LEAD_HEADERS.length).getDisplayValues();
      if (!values[0]) continue; // Ignore a marker left by an unsuccessful sheet write.
      const [, service, full_name, business_name, email_address, review_url, review_links, reason] = values;
      const count = /· (\d+) reviews?$/.exec(service);
      deliverLeadEmail_(sheet, row, {
        full_name, business_name, email_address, review_url, review_links, reason, review_count: count ? count[1] : ''
      });
      sent++;
    } finally {
      lock.releaseLock();
    }
  }
}

// Owner-operated delivery test. It creates no lead or sheet row.
function sendReviewResolveTestEmail() {
  MailApp.sendEmail({
    to: notificationInbox_(),
    subject: 'ReviewResolve UK – notification test',
    body: 'This is the inbox configured for UK lead notifications. No customer enquiry was submitted.'
  });
}

function hasSavedLead_(sheet, lastRow, requestId) {
  if (lastRow < 2) return false;
  const notes = sheet.getRange(2, 1, lastRow - 1, 1).getNotes();
  // A note on its own can remain after a failed write. Confirm the timestamp exists.
  return notes.some(([note], index) => note === requestId && sheet.getRange(index + 2, 1, 1, 1).getValue() !== '');
}

function validateLead_(event) {
  const post = event && event.postData;
  if (!post || !/^application\/x-www-form-urlencoded(?:;|$)/i.test(post.type || '')) return {};
  if (Number(post.length) > 131072) return {};
  const params = event.parameter;
  if (!params || params.website || params.assessment_website || typeof params.request_id !== 'string' || !REQUEST_ID.test(params.request_id)) {
    return {};
  }
  const lead = { request_id: params.request_id.toLowerCase() };
  for (const field of ['full_name', 'business_name', 'email_address']) {
    const value = cleanText_(params[field], false);
    if (!value || value.length > TEXT_LIMITS[field]) return { field };
    lead[field] = value;
  }
  if (!EMAIL_ADDRESS.test(lead.email_address)) return { field: 'email_address' };

  const count = params.review_count === undefined ? '' : String(params.review_count).trim();
  lead.review_count = count === '' ? 1 : Number(count);
  if ((count && !/^\d+$/.test(count)) || lead.review_count < 1 || lead.review_count > 50) {
    return { field: 'review_count' };
  }

  for (const field of ['review_url', 'review_links', 'reason']) {
    lead[field] = cleanText_(params[field], field !== 'review_url')
      .slice(0, TEXT_LIMITS[field])
      .replace(/[\ud800-\udbff]$/, '')
      .trimEnd();
  }
  return { lead };
}

function cleanText_(value, multiline) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/[\u0000-\u0008\u000e-\u001f\u007f]/g, '');
  return (multiline ? text.replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(/[\v\f]/g, ' ') : text.replace(/\s+/g, ' ')).trim();
}

function leadSheet_(spreadsheetId) {
  const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(LEADS_TAB);
  return sheet && hasLeadHeaders_(sheet) ? sheet : null;
}

function hasLeadHeaders_(sheet) {
  if (sheet.getMaxColumns() < LEAD_HEADERS.length) return false;
  const [headers] = sheet.getRange(1, 1, 1, LEAD_HEADERS.length).getValues();
  return LEAD_HEADERS.every((header, index) => headers[index] === header);
}

// These ceilings limit anonymous write bursts without storing raw addresses in the cache.
// The script lock keeps the counter updates and the row append in the same write sequence.
function rateLimit_(cache, emailAddress) {
  const now = Date.now();
  const globalKey = 'leads:minute:' + Math.floor(now / 60000);
  const addressHash = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, emailAddress.toLowerCase(), Utilities.Charset.UTF_8)
  );
  const emailKey = 'leads:address:' + Math.floor(now / 600000) + ':' + addressHash;
  const total = Number(cache.get(globalKey)) || 0;
  const contactTotal = Number(cache.get(emailKey)) || 0;
  if (total >= 30 || contactTotal >= 5) return false;

  cache.put(globalKey, String(total + 1), 60);
  cache.put(emailKey, String(contactTotal + 1), 600);
  return true;
}

function textCell_(value) {
  // In Sheets a leading apostrophe makes text literal, including formula-like input and +44 numbers.
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}
