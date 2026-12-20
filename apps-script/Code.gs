/**
 * МТ 9 цахим хичээл — Google Apps Script сервер (Google Sheets өгөгдлийн сан)
 * Заавар: ../ЗААВАР.md
 *
 * ⚠️ Доорх TEACHER_PIN-ийг өөрийн нууц кодоор солиод "Deploy" хийнэ.
 *    Энэ код зөвхөн сервер талд байх тул сурагчдад харагдахгүй.
 */
const TEACHER_PIN = 'ЭНД_БАГШИЙН_НУУЦ_КОД';

const SHEET = 'Сурагчид';
const HEAD = ['key', 'Сургууль', 'Анги', 'Овог нэр', 'Нууц тоо', 'Хасагдсан', 'Бүртгэсэн', 'Шинэчилсэн', 'Нийт %', 'data'];
const C = { key: 1, school: 2, cls: 3, name: 4, pin: 5, arch: 6, created: 7, upd: 8, pct: 9, data: 10 };

function doGet() { return out({ ok: true, app: 'mt9' }); }

function doPost(e) {
  let b = {};
  try { b = JSON.parse(e.postData.contents || '{}'); } catch (err) { return out({ error: 'bad' }); }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    return out(handle(b));
  } catch (err) {
    return out({ error: 'server', msg: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

function handle(b) {
  const a = b.action;
  if (a === 'config') return { ok: true, schools: getConfig() };

  if (a === 'login') {
    const school = clean(b.school, 60), cls = clean(b.cls, 20), name = clean(b.name, 60), pin = clean(b.pin, 8);
    if (!school || !cls || !name) return { error: 'fields' };
    if (!/^\d{4}$/.test(pin)) return { error: 'pinfmt' };
    const key = keyOf(school, cls, name);
    const sh = sheet(), r = findRow(sh, key);
    if (!r) {
      const now = new Date();
      sh.appendRow([key, school, cls, name, "'" + pin, '', now, now, 0, '{}']);
      return { ok: true, created: true, key: key, data: {} };
    }
    const row = sh.getRange(r, 1, 1, HEAD.length).getValues()[0];
    if (row[C.arch - 1]) return { error: 'archived' };
    if (String(row[C.pin - 1]) !== pin) return { error: 'pin' };
    return { ok: true, key: key, name: String(row[C.name - 1]), school: String(row[C.school - 1]), data: parse(row[C.data - 1]) };
  }

  if (a === 'save') {
    const sh = sheet(), r = findRow(sh, String(b.key || ''));
    if (!r) return { error: 'nouser' };
    const row = sh.getRange(r, 1, 1, HEAD.length).getValues()[0];
    if (row[C.arch - 1]) return { error: 'archived' };
    if (String(row[C.pin - 1]) !== String(b.pin || '')) return { error: 'pin' };
    const data = b.data && typeof b.data === 'object' ? b.data : {};
    const s = JSON.stringify(data);
    if (s.length > 45000) return { error: 'big' };
    sh.getRange(r, C.upd, 1, 3).setValues([[new Date(), Number(b.pct) || 0, s]]);
    return { ok: true };
  }

  // ---- багш ----
  if (String(b.tpin || '') !== TEACHER_PIN || TEACHER_PIN.indexOf('ЭНД_') === 0) return { error: 'tpin' };

  if (a === 'tlogin') return { ok: true };

  if (a === 'tlist') {
    const sh = sheet(), n = sh.getLastRow();
    if (n < 2) return { ok: true, students: [] };
    const rows = sh.getRange(2, 1, n - 1, HEAD.length).getValues();
    return {
      ok: true, students: rows.filter(function (x) { return x[0]; }).map(function (x) {
        return {
          key: x[0], school: x[1], cls: x[2], name: x[3], pin: String(x[4]), archived: !!x[5],
          created: +new Date(x[6]) || 0, updated: +new Date(x[7]) || 0, data: parse(x[9])
        };
      })
    };
  }

  if (a === 'tstudent') {
    const sh = sheet(), r = findRow(sh, String(b.key || ''));
    if (!r) return { error: 'nouser' };
    if (b.op === 'delete') { sh.deleteRow(r); return { ok: true, deleted: true }; }
    if (b.op === 'archive') sh.getRange(r, C.arch).setValue('тийм');
    else if (b.op === 'restore') sh.getRange(r, C.arch).setValue('');
    else if (b.op === 'reset') sh.getRange(r, C.pct, 1, 2).setValues([[0, '{}']]);
    else if (b.op === 'setpin') {
      const p = clean(b.pin, 8);
      if (!/^\d{4}$/.test(p)) return { error: 'pinfmt' };
      sh.getRange(r, C.pin).setValue("'" + p);
    } else return { error: 'op' };
    return { ok: true };
  }

  if (a === 'tconfig') {
    const schools = (Array.isArray(b.schools) ? b.schools : []).slice(0, 30).map(function (s) {
      return { name: clean(s.name, 60), classes: (Array.isArray(s.classes) ? s.classes : []).map(function (c) { return clean(c, 20); }).filter(String).slice(0, 40) };
    }).filter(function (s) { return s.name; });
    PropertiesService.getScriptProperties().setProperty('CONFIG', JSON.stringify(schools));
    return { ok: true, schools: schools };
  }
  return { error: 'action' };
}

function sheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.hideColumns(C.key); sh.hideColumns(C.data);
  }
  return sh;
}
function findRow(sh, key) {
  if (!key) return 0;
  const f = sh.getRange('A:A').createTextFinder(key).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}
function getConfig() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('CONFIG') || '[]'); } catch (e) { return []; } }
function clean(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n); }
function keyOf(s, c, n) { return 'k_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, [s, c, n].map(function (x) { return clean(x, 60).toLowerCase(); }).join('|'), Utilities.Charset.UTF_8)).slice(0, 22); }
function parse(s) { try { return JSON.parse(s || '{}'); } catch (e) { return {}; } }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
