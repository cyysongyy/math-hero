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
 *    試算表會多一個「班級密碼」分頁，每班一組 6 位數「開通碼」，「全校」那組給校長。
 *    把開通碼交給導師：導師第一次登入後台時用開通碼，系統會請他設定自己的密碼，
 *    設定好之後開通碼就作廢，之後都用自己的密碼登入（教務處也看不到老師的密碼）。
 *    老師忘記密碼：把那一班「老師密碼」那格清空，再執行一次「建立班級密碼」，
 *    會產生新的開通碼。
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


// 欄位：A 班級、B 開通碼、C 老師密碼（加密後）、D 說明、E 更新時間
function teacherHash_(cls, pw) {
  var props = PropertiesService.getScriptProperties(), salt = props.getProperty('T_SALT');
  if (!salt) { salt = Utilities.getUuid(); props.setProperty('T_SALT', salt); }
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + cls + '|' + pw, Utilities.Charset.UTF_8);
  return d.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function teacherRow_(sh, cls) {
  var v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === cls) return { r: i + 1, code: String(v[i][1]).trim(), hash: String(v[i][2]).trim() };
  return null;
}
// 驗證：已設定老師密碼 → 比對密碼；還沒設定 → 比對開通碼（mustSet）
function teacherAuth_(cls, pw) {
  if (!cls || !pw) return { ok: false, err: 'denied' };
  var cache = CacheService.getScriptCache(), key = 'tfail_' + cls, fails = Number(cache.get(key) || 0);
  if (fails >= 5) return { ok: false, err: 'locked' };
  var sh = teacherSS_().getSheetByName(TEACHER_PW_SHEET);
  if (!sh) return { ok: false, err: 'nopw' };
  var row = teacherRow_(sh, cls), res = null;
  if (row) {
    if (row.hash) { if (teacherHash_(cls, pw) === row.hash) res = { ok: true, mustSet: false, sh: sh, row: row }; }
    else if (row.code && row.code.length >= 6 && pw === row.code) res = { ok: true, mustSet: true, sh: sh, row: row };
  }
  if (!res) { cache.put(key, String(fails + 1), 600); return { ok: false, err: 'denied' }; }
  cache.remove(key);
  return res;
}
// 老師設定或修改自己的密碼：用開通碼（第一次）或舊密碼驗證
function teacherSetPw_(body) {
  var cls = String(body.cls || '').trim(), oldpw = String(body.pw || '').trim(), np = String(body.newpw || '').trim();
  if (np.length < 6) return { ok: false, err: 'short' };
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var auth = teacherAuth_(cls, oldpw);
    if (!auth.ok) return auth;
    if (np === auth.row.code) return { ok: false, err: 'same' };
    auth.sh.getRange(auth.row.r, 2, 1, 4).setValues([['', teacherHash_(cls, np), '已由老師設定密碼', new Date()]]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function teacherReport_(body) {
  var cls = String(body.cls || '').trim(), pw = String(body.pw || '').trim();
  var auth = teacherAuth_(cls, pw);
  if (!auth.ok) return auth;
  if (auth.mustSet) return { ok: false, err: 'mustset' };
  var ss = teacherSS_();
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
  if (!sh) { sh = ss.insertSheet(TEACHER_PW_SHEET); sh.appendRow(['班級', '開通碼', '老師密碼（已加密，請勿修改；清空＝重設）', '說明', '更新時間']); sh.setFrozenRows(1); }
  sh.getRange('B:B').setNumberFormat('@');
  var classes = [], rs = ss.getSheetByName(TEACHER_ROSTER_SHEET);
  if (rs && rs.getLastRow() > 1) {
    rs.getRange(2, 1, rs.getLastRow() - 1, 1).getValues().forEach(function (r) {
      var c = String(r[0]).trim(); if (c && classes.indexOf(c) < 0) classes.push(c);
    });
  }
  classes.push('全校');
  classes.forEach(function (c) {
    var row = teacherRow_(sh, c), code = String(Math.floor(100000 + Math.random() * 900000));
    var note = c === '全校' ? '校長／教務處：可看全校' : '給 ' + c + ' 導師';
    if (!row) sh.appendRow([c, code, '', note + '（請用開通碼登入後設定自己的密碼）', new Date()]);
    else if (!row.hash && !row.code) sh.getRange(row.r, 2, 1, 4).setValues([[code, '', note + '（已重設，請用新的開通碼登入）', new Date()]]);
  });
  SpreadsheetApp.flush();
}
