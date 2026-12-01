/******************************************************************
 * 數學英雄傳：老師班級後台（加到原本的 Apps Script 專案裡）
 *
 * 安裝步驟（只要做一次）：
 * 1. 打開「數學英雄」試算表 →「擴充功能」→「Apps Script」。
 * 2. 左邊「檔案」旁的「＋」→「指令碼」，命名為 teacher，
 *    把這整個檔案的內容貼上，按儲存。
 * 3. 打開原本有 doPost 的檔案（通常是 Code.gs），在
 *        function doPost(e) {
 *    的下一行加上這一行：
 *        var _t = teacherRoute_(e); if (_t) return _t;
 *    按儲存。
 * 4. 上方函式選單選「建立班級密碼」→ 按「執行」（第一次會要求授權，按允許）。
 *    試算表會多一個「班級密碼」分頁，每班（含「全校」）預設密碼都是 001。
 *    老師第一次用 001 登入時，系統會要求設定自己的密碼，之後就用自己的密碼。
 *    老師忘記密碼：把那一班「老師自訂密碼」那格清空，就恢復成 001，重新設定。
 *    校長：網頁上不會出現「全校」。請先打開 teacher.html?c=all，用 001 登入設定校長密碼；
 *    之後在任何一班的後台網址輸入校長密碼，就會看到全校。
 * 5. 右上「部署」→「管理部署作業」→ 鉛筆圖示 → 版本選「新版本」→「部署」。
 *    （網址不會變，學生端不用改。）
 ******************************************************************/

var TEACHER_SS_ID = '1FopsShn-X1xyGq-3PcimhUVGNHWfbLfWWm0lwhk2G24';
var TEACHER_PW_SHEET = '班級密碼';
var TEACHER_LOG_SHEET = 'Log_登入紀錄';
var TEACHER_ROSTER_SHEET = '學生名單';

function teacherSS_() {
  try { return SpreadsheetApp.openById(TEACHER_SS_ID); } catch (e) { return SpreadsheetApp.getActiveSpreadsheet(); }
}

// 在 doPost 最前面呼叫：不是老師後台的請求就回傳 null，原本的程式照常執行
function teacherRoute_(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return null; }
  if (!body || (body.action !== 'report' && body.action !== 'setpw')) return null;
  var out;
  try { out = body.action === 'setpw' ? teacherSetPw_(body) : teacherReport_(body); } catch (err) { out = { ok: false, err: 'error', msg: String(err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}


// 欄位：A 班級、B 預設密碼、C 老師自訂密碼（加密後）、D 說明、E 更新時間
function teacherHash_(cls, pw) {
  var props = PropertiesService.getScriptProperties(), salt = props.getProperty('T_SALT');
  if (!salt) { salt = Utilities.getUuid(); props.setProperty('T_SALT', salt); }
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + cls + '|' + pw, Utilities.Charset.UTF_8);
  return d.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function teacherRow_(sh, cls) {
  var v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === cls) {
    var code = String(v[i][1]).trim();
    if (/^\d{1,2}$/.test(code)) code = ('00' + code).slice(-3);   // 試算表把 001 變成 1 時補回 0
    return { r: i + 1, code: code, hash: String(v[i][2]).trim() };
  }
  return null;
}
// 驗證：老師自訂過密碼 → 比對自訂密碼；還沒自訂 → 比對預設密碼 001，並要求先設定自己的密碼
function teacherAuth_(cls, pw) {
  if (!cls || !pw) return { ok: false, err: 'denied' };
  var cache = CacheService.getScriptCache(), key = 'tfail_' + cls, fails = Number(cache.get(key) || 0);
  if (fails >= 5) return { ok: false, err: 'locked' };
  var sh = teacherSS_().getSheetByName(TEACHER_PW_SHEET);
  if (!sh) return { ok: false, err: 'nopw' };
  var row = teacherRow_(sh, cls), res = null;
  if (row) {
    if (row.hash) { if (teacherHash_(cls, pw) === row.hash) res = { ok: true, mustSet: false, sh: sh, row: row }; }
    else if (row.code && pw === row.code) res = { ok: true, mustSet: true, sh: sh, row: row };
  }
  // 校長：在任何一班的頁面輸入「全校」的自訂密碼，就能看全校（不需要另外的網頁）
  if (!res && cls !== '全校') {
    var top = teacherRow_(sh, '全校');
    if (top && top.hash && teacherHash_('全校', pw) === top.hash) res = { ok: true, mustSet: false, sh: sh, row: top, asAll: true };
  }
  if (!res) { cache.put(key, String(fails + 1), 600); return { ok: false, err: 'denied' }; }
  cache.remove(key);
  return res;
}
// 老師修改自己的密碼：用目前的密碼（預設或自訂）驗證
function teacherSetPw_(body) {
  var cls = String(body.cls || '').trim(), oldpw = String(body.pw || '').trim(), np = String(body.newpw || '').trim();
  if (np.length < 3) return { ok: false, err: 'short' };
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var auth = teacherAuth_(cls, oldpw);
    if (!auth.ok) return auth;
    if (auth.asAll) { cls = '全校'; }
    if (np === auth.row.code) return { ok: false, err: 'same' };
    auth.sh.getRange(auth.row.r, 3, 1, 3).setValues([[teacherHash_(cls, np), '老師已改成自訂密碼（清空這格＝恢復預設密碼）', new Date()]]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function teacherReport_(body) {
  var cls = String(body.cls || '').trim(), pw = String(body.pw || '').trim();
  var auth = teacherAuth_(cls, pw);
  if (!auth.ok) return auth;
  if (auth.mustSet) return { ok: false, err: 'mustset' };
  var ss = teacherSS_();
  if (auth.asAll) cls = '全校';
  var all = (cls === '全校');

  var rows = [];
  var log = ss.getSheetByName(TEACHER_LOG_SHEET);
  if (log && log.getLastRow() > 1) {
    var v = log.getRange(2, 1, log.getLastRow() - 1, 8).getValues();
    for (var r = 0; r < v.length; r++) {
      var c = String(v[r][2]).trim();
      if (!c || (!all && c !== cls)) continue;
      var t = teacherTime_(v[r][0]);
      rows.push([t, c, String(v[r][3]).trim(), String(v[r][1]).trim(), String(v[r][5]).trim(), Number(v[r][6]) || 0, String(v[r][7]).trim()]);
    }
  }
  var roster = [];
  var rs = ss.getSheetByName(TEACHER_ROSTER_SHEET);
  if (rs && rs.getLastRow() > 1) {
    var rv = rs.getRange(2, 1, rs.getLastRow() - 1, 3).getValues();
    for (var k = 0; k < rv.length; k++) {
      var rc = String(rv[k][0]).trim();
      if (!rc || (!all && rc !== cls)) continue;
      roster.push([rc, String(rv[k][1]).trim(), String(rv[k][2]).trim()]);
    }
  }
  return { ok: true, cls: cls, rows: rows, roster: roster, now: Date.now() };
}

// 時間欄可能是日期，也可能是「2026/11/11 下午 1:57:15」這種文字
function teacherTime_(x) {
  if (x instanceof Date) return x.getTime();
  var s = String(x || '');
  var m = s.match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})\s*(上午|下午)?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return 0;
  var h = Number(m[5]);
  if (m[4] === '下午' && h < 12) h += 12;
  if (m[4] === '上午' && h === 12) h = 0;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), h, Number(m[6]), Number(m[7] || 0)).getTime();
}

// 建立（或補齊）「班級密碼」分頁：每班一組 6 位數密碼，外加「全校」
function 建立班級密碼() {
  var ss = teacherSS_(), sh = ss.getSheetByName(TEACHER_PW_SHEET);
  if (!sh) { sh = ss.insertSheet(TEACHER_PW_SHEET); sh.appendRow(['班級', '預設密碼', '老師自訂密碼（已加密，請勿修改；清空＝恢復預設）', '說明', '更新時間']); sh.setFrozenRows(1); }
  sh.getRange('B:B').setNumberFormat('@');
  var classes = [], rs = ss.getSheetByName(TEACHER_ROSTER_SHEET);
  if (rs && rs.getLastRow() > 1) {
    rs.getRange(2, 1, rs.getLastRow() - 1, 1).getValues().forEach(function (r) {
      var c = String(r[0]).trim(); if (c && classes.indexOf(c) < 0) classes.push(c);
    });
  }
  classes.push('全校');
  classes.forEach(function (c) {
    var code = '001';
    var note = (c === '全校' ? '校長／教務處：可看全校' : c + ' 導師') + '（預設 001，第一次登入要設定自己的密碼）';
    var row = teacherRow_(sh, c);
    if (!row) { sh.appendRow([c, '', '', note, new Date()]); row = teacherRow_(sh, c); }
    sh.getRange(row.r, 2).setNumberFormat('@').setValue(code);
  });
  SpreadsheetApp.flush();
}
