const LEADS_TAB = 'Leads';
const SHEET_PROPERTY = 'REVIEWRESOLVE_SPREADSHEET_ID';
const LEADS_TIME_ZONE = 'America/Toronto';
const RECEIVED_TIME_FORMAT = 'yyyy-mm-dd hh:mm:ss';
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
  phone_number: 50,
  review_url: 2000,
  concern_category: 100,
  review_links: 4000,
  reason: 5000
};
const REVIEW_CONCERNS = [
  'No genuine experience',
  'Conflict of interest',
  'Harassment or threats',
  'Personal information',
  'Spam or advertising',
  'Off-topic content',
  'Unsure — please assess'
];
const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Run from the Apps Script editor opened from the dedicated lead spreadsheet.
function setupReviewResolve() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error('Open Apps Script from the ReviewResolve spreadsheet first.');

  const properties = PropertiesService.getScriptProperties();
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

function doGet() {
  return json_({ result: 'error', code: 'post_required' });
}

function doPost(event) {
  const lead = validateLead_(event);
  if (!lead) return json_({ result: 'error', code: 'invalid_input' });

  let lock;
  let locked = false;
  try {
    const spreadsheetId = PropertiesService.getScriptProperties().getProperty(SHEET_PROPERTY);
    if (!spreadsheetId) return json_({ result: 'error', code: 'unavailable' });

    lock = LockService.getScriptLock();
    locked = lock.tryLock(5000);
    if (!locked) return json_({ result: 'error', code: 'unavailable' });

    const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(LEADS_TAB);
    if (!sheet || !hasLeadHeaders_(sheet)) return json_({ result: 'error', code: 'unavailable' });

    const lastRow = sheet.getLastRow();
    if (hasSavedLead_(sheet, lastRow, lead.request_id)) {
      return json_({ result: 'success', reference: lead.request_id });
    }

    if (!rateLimit_(CacheService.getScriptCache(), lead.email_address)) {
      return json_({ result: 'error', code: 'throttled' });
    }

    const row = lastRow + 1;
    if (row > sheet.getMaxRows()) sheet.insertRowsAfter(lastRow, 1);
    // Record the reference first so a lost response cannot duplicate a saved lead.
    const receivedTime = sheet.getRange(row, 1, 1, 1);
    receivedTime.setNote(lead.request_id);
    receivedTime.setNumberFormat(RECEIVED_TIME_FORMAT);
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
    return json_({ result: 'success', reference: lead.request_id });
  } catch (error) {
    // Do not send storage details or log visitor data.
    console.error('ReviewResolve could not save an enquiry.');
    return json_({ result: 'error', code: 'unavailable' });
  } finally {
    if (locked) lock.releaseLock();
  }
}

function hasSavedLead_(sheet, lastRow, requestId) {
  if (lastRow < 2) return false;
  const notes = sheet.getRange(2, 1, lastRow - 1, 1).getNotes();
  // A note on its own can remain after a failed write. Confirm the timestamp exists.
  return notes.some(([note], index) => note === requestId && sheet.getRange(index + 2, 1, 1, 1).getValue() !== '');
}

function validateLead_(event) {
  const post = event && event.postData;
  if (!post || !/^application\/x-www-form-urlencoded(?:;|$)/i.test(post.type || '')) return null;
  if (Number(post.length) > 131072) return null;
  const params = event.parameter;
  if (!params || params.website || !REQUEST_ID.test(params.request_id || '')) return null;
  if (!/^(?:[1-9]|[1-4][0-9]|50)$/.test(params.review_count || '')) return null;

  const lead = { request_id: params.request_id.toLowerCase(), review_count: Number(params.review_count) };
  for (const [name, maximum] of Object.entries(TEXT_LIMITS)) {
    const value = params[name];
    if (value === undefined) {
      lead[name] = '';
      continue;
    }
    if (typeof value !== 'string' || value.length > maximum || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) return null;
    lead[name] = value.trim();
    if (name !== 'reason' && name !== 'review_links' && /[\r\n\t]/.test(lead[name])) return null;
  }
  if (!lead.full_name || !lead.business_name || !/^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(lead.email_address)) return null;
  if (lead.concern_category && !REVIEW_CONCERNS.includes(lead.concern_category)) return null;
  return lead;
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
