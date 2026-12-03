/**
 * Relay -> Google Sheet ("Lead Tracker")
 *
 * Relay ke "Send events to other apps (webhooks)" se aane wale events yahan aate hain:
 *   New chat, Customer message, Chat resolved, Rating received
 * Har chat ki ek row (phone/conversation id se). Raw tab me poora event bhi save hota hai,
 * taaki field naam badle to bhi data na khoye.
 *
 * Security: Apps Script request headers nahi padh sakta, isliye X-Relay-Signature check
 * yahan nahi hota. Uski jagah URL me secret key (?key=...) lagti hai.
 * Key Script Properties me: RELAY_HOOK_KEY (koi bhi lamba random text).
 */

const TRACKER_TAB = 'Leads';
const RAW_TAB = 'Raw';
const HEADERS = ['Conversation ID', 'Name', 'Phone', 'Email', 'Channel', 'First seen',
  'Last event', 'Last event at', 'Last customer message', 'Chat status', 'Rating',
  'Relay Stage', 'Relay Tag', 'Qualified?', 'Notes'];

function doPost(e) {
  const key = PropertiesService.getScriptProperties().getProperty('RELAY_HOOK_KEY');
  if (!key || !e || !e.parameter || e.parameter.key !== key) {
    return out_({ ok: false, error: 'unauthorized' });
  }
  let body = {};
  try { body = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (err) {
    body = { _unparsed: e.postData && e.postData.contents };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    saveRaw_(body);
    upsert_(body);
  } finally {
    lock.releaseLock();
  }
  return out_({ ok: true });
}

/** Browser me URL kholne pe sirf "chal raha hai" dikhata hai. */
function doGet() { return out_({ ok: true, msg: 'Relay webhook receiver chal raha hai' }); }

// ---------- helpers ----------

function upsert_(b) {
  const sh = tab_(TRACKER_TAB, HEADERS);
  const conv = b.conversation || b.chat || b.data || {};
  const contact = b.contact || conv.contact || b.customer || {};
  const id = String(pick_(b.conversation_id, conv.conversation_id, conv.id, b.chat_id) || '');
  const phone = String(pick_(contact.phone, conv.phone, b.phone) || '').replace(/\D/g, '');
  const event = String(pick_(b.event, b.type, b.event_type) || 'unknown');
  const now = new Date();

  // Row dhoondo: pehle conversation id, phir phone
  const data = sh.getDataRange().getValues();
  let row = -1;
  for (let i = 1; i < data.length; i++) {
    if ((id && String(data[i][0]) === id) || (phone && String(data[i][2]).replace(/\D/g, '') === phone)) {
      row = i + 1; break;
    }
  }
  if (row < 0) {
    sh.appendRow([id, '', phone ? "'" + phone : '', '', '', now]);
    row = sh.getLastRow();
  }

  const set = function (col, val) {
    if (val !== undefined && val !== null && val !== '') sh.getRange(row, HEADERS.indexOf(col) + 1).setValue(val);
  };
  set('Conversation ID', id);
  set('Name', pick_(contact.name, conv.name, b.name));
  set('Email', pick_(contact.email, conv.email, b.email));
  set('Channel', pick_(conv.channel, b.channel));
  set('Last event', event);
  set('Last event at', now);
  if (/message/i.test(event)) set('Last customer message', String(pick_(b.message && b.message.text, b.text, b.message) || '').slice(0, 500));
  if (/resolv/i.test(event)) set('Chat status', 'resolved');
  if (/rating/i.test(event)) set('Rating', pick_(b.rating, b.score));

  const stage = pick_(conv.stage, b.stage);
  const tag = pick_(conv.tag, b.tag);
  set('Relay Stage', stage);
  set('Relay Tag', tag);
  set('Qualified?', qualified_(stage, tag));
}

/** Qualified = interested/demo/negotiation/won ya tag Hot. Not qualified = lost ya tag Not interested. */
function qualified_(stage, tag) {
  const s = String(stage || '').toLowerCase(), t = String(tag || '').toLowerCase();
  if (s === 'lost' || t === 'not interested') return 'Not qualified';
  if (['interested', 'demo', 'negotiation', 'won'].indexOf(s) >= 0 || t === 'hot') return 'Qualified';
  return '';
}

function saveRaw_(b) {
  const sh = tab_(RAW_TAB, ['Received at', 'Event', 'Payload']);
  sh.appendRow([new Date(), pick_(b.event, b.type, b.event_type) || '', JSON.stringify(b).slice(0, 45000)]);
}

function tab_(name, headers) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  return sh;
}

function pick_() {
  for (let i = 0; i < arguments.length; i++) {
    const v = arguments[i];
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return '';
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Apps Script editor se ek baar chala ke test karo (fake event). */
function testFakeEvent() {
  const key = PropertiesService.getScriptProperties().getProperty('RELAY_HOOK_KEY');
  doPost({ parameter: { key: key }, postData: { contents: JSON.stringify({
    event: 'new_chat', conversation_id: 999, contact: { name: 'Test Lead', phone: '919999999999' },
    conversation: { channel: 'whatsapp', stage: 'interested', tag: 'Hot' } }) } });
}
