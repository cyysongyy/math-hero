/******************************************************************
 * 數學英雄傳　後台（完整版 Code.gs）
 * 網站：https://cyysongyy.github.io/math-hero/
 *
 * 這一個檔案包含全部後台功能：
 *   學生登入／同一人不能同時登入、交卷寫入成績、學生名單統計、
 *   一鍵清除舊分數（先備份）、老師班級後台（每班密碼）、校長看全校、
 *   「個人進步曲線」分頁。
 *
 * 安裝（取代舊的程式）：
 * 1. 試算表「數學英雄」→「擴充功能」→「Apps Script」。
 * 2. 打開 Code.gs，Ctrl+A 全選刪掉，貼上這整個檔案，Ctrl+S 儲存。
 *    如果左邊還有 teacher.gs，請刪掉（這個檔案已經包含它的功能）。
 * 3. 上方函式選單選「建立班級密碼」→「執行」，第一次會要求授權，按「允許」。
 * 4. 右上「部署」→「管理部署作業」→ 選目前的部署 → 鉛筆（編輯）
 *    → 版本選「新版本」→「部署」。（不要按「新增部署」，網址才不會變）
 * 5. 校長：在下面 MASTER_PW 填萬用密碼，在任何一班的後台網址輸入它就看全校。
 *
 * 密碼規則：
 *   - 每班預設 001，導師第一次登入後台時要設定自己的密碼。
 *   - 忘記密碼：在「班級密碼」分頁把那一班「老師自訂密碼」那格清空 → 恢復 001。
 *   - 學生端「⚙ 設定 → 一鍵清除舊分數紀錄」的密碼 = 萬用密碼。
 ******************************************************************/

// ★ 校長萬用密碼：填在引號裡（例如 'abc888'）。
//   在任何一班的後台網址輸入這組密碼 → 直接看全校；也可以用來「一鍵清除舊分數」。
//   它蓋過所有班級密碼，不受「預設 001／老師自訂」影響。留空 '' 就是不使用。
var MASTER_PW = '';

var SS_ID = '1FopsShn-X1xyGq-3PcimhUVGNHWfbLfWWm0lwhk2G24';
var SH_LOG = 'Log_登入紀錄';          // 每次交卷一列
var SH_ROSTER = '學生名單';           // 每位學生一列（統計＋第1～40次分數）
var SH_PW = '班級密碼';
var SH_ODD = 'Log_異常紀錄';          // 同一人同時登入時，不列入的成績
var SH_CURVE = '個人進步曲線';
var SH_DET = 'Log_作答明細';          // 每題一列（迷思概念分析用）
var DET_HEAD = ['作答時間', '學生姓名', '班級', '座號', '年級分頁', '測驗單元', '題號', '題型', '學生答案', '正確答案', '是否答對', '用時秒數', '概念', '迷思概念', '題目'];
var LOG_HEAD = ['登入時間', '學生姓名', '班級', '座號', 'emoji', '測驗單元', '分數', '考試時間'];
var ROSTER_FIXED = ['班級', '座號', '姓名', '作答次數', '累計總分', '平均分', '最高分', '最近一次', '最近作答時間', '進步曲線'];
var MAX_TRIES = 40;                   // 學生名單保留最近 40 次分數
var SESSION_SEC = 150;                // 心跳 45 秒一次，超過 150 秒沒心跳就視為離線

function ss_() { try { return SpreadsheetApp.openById(SS_ID); } catch (e) { return SpreadsheetApp.getActiveSpreadsheet(); } }
function sheet_(name, head) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); if (head) { sh.appendRow(head); sh.setFrozenRows(1); } }
  return sh;
}
function text_(s) { return ContentService.createTextOutput(String(s)); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ================================================================
//  入口
// ================================================================
function doGet(e) {
  return text_('數學英雄傳後台運作中。請到 https://cyysongyy.github.io/math-hero/ 使用。');
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { return text_('bad'); }
  var a = body.action;
  try {
    if (a === 'login') return text_(login_(body));
    if (a === 'beat') return text_(beat_(body));
    if (a === 'bye') { bye_(body); return text_('ok'); }
    if (a === 'log') return text_(logScore_(body));
    if (a === 'clear') return text_(clearScores_(body));
    if (a === 'report') return json_(teacherReport_(body));
    if (a === 'setpw') return json_(teacherSetPw_(body));
    return text_('unknown');
  } catch (err) {
    if (a === 'report' || a === 'setpw') return json_({ ok: false, err: 'error', msg: String(err) });
    return text_('error: ' + err);
  }
}

// ================================================================
//  學生登入：同一個學生不能同時在兩個視窗／兩台電腦作答
// ================================================================
function sessKey_(b) { return 'sess_' + String(b.cls || '').trim() + '|' + String(b.seat || '').trim(); }
function otherSession_(b) {
  var cur = CacheService.getScriptCache().get(sessKey_(b));
  return cur && cur !== String(b.sid || '');
}
function login_(b) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (otherSession_(b)) return 'busy';
    CacheService.getScriptCache().put(sessKey_(b), String(b.sid || ''), SESSION_SEC);
    return 'ok';
  } finally { lock.releaseLock(); }
}
function beat_(b) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (otherSession_(b)) return 'taken';
    CacheService.getScriptCache().put(sessKey_(b), String(b.sid || ''), SESSION_SEC);
    return 'ok';
  } finally { lock.releaseLock(); }
}
function bye_(b) {
  var c = CacheService.getScriptCache(), k = sessKey_(b);
  if (c.get(k) === String(b.sid || '')) c.remove(k);
}

// ================================================================
//  交卷：寫入 Log_登入紀錄，更新學生名單
// ================================================================
function logScore_(b) {
  var cls = String(b.cls || '').trim(), seat = String(b.seat || '').trim(), name = String(b.name || '').trim();
  var score = Number(b.score), unit = String(b.unit || '').trim();
  if (!cls || !seat || !unit || isNaN(score)) return 'invalid';
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var when = b.t ? new Date(Number(b.t)) : new Date();
    if (otherSession_(b)) {   // 另一個視窗正在用這個名字：不列入成績
      sheet_(SH_ODD, ['時間', '學生姓名', '班級', '座號', '測驗單元', '分數', '原因']).appendRow([when, name, cls, seat, unit, score, '同一個姓名同時在別的視窗登入']);
      return 'invalid';
    }
    CacheService.getScriptCache().put(sessKey_(b), String(b.sid || ''), SESSION_SEC);
    // 同一次交卷重送（網路重試）不要重複寫
    var dupKey = 'log_' + cls + '|' + seat + '|' + (b.t || '') + '|' + unit;
    var cache = CacheService.getScriptCache();
    if (b.t && cache.get(dupKey)) return 'ok';
    sheet_(SH_LOG, LOG_HEAD).appendRow([when, name, cls, seat, '', unit, score, String(b.duration || '')]);
    updateRoster_(cls, seat, name, score, when);
    writeDetails_(b, when, name, cls, seat, unit);
    if (b.t) cache.put(dupKey, '1', 21600);
    return 'ok';
  } finally { lock.releaseLock(); }
}

// 每題作答明細：學生答案、是否答對、概念、迷思概念
function writeDetails_(b, when, name, cls, seat, unit) {
  if (!b.det || !b.det.length) return;
  var sh = sheet_(SH_DET, DET_HEAD);
  if (sh.getLastColumn() < DET_HEAD.length) sh.getRange(1, 1, 1, DET_HEAD.length).setValues([DET_HEAD]);
  var rows = b.det.map(function (d) {
    return [when, name, cls, seat, String(b.grade || ''), unit, d[0], d[1], String(d[3] || ''), String(d[4] || ''), d[2] ? 'O' : 'X', '', String(d[5] || ''), String(d[6] || ''), String(d[7] || '')];
  });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, DET_HEAD.length).setValues(rows);
}

function rosterSheet_() {
  var head = ROSTER_FIXED.slice();
  for (var i = 1; i <= MAX_TRIES; i++) head.push('第' + i + '次');
  return sheet_(SH_ROSTER, head);
}
function findRosterRow_(sh, cls, seat) {
  var n = sh.getLastRow(); if (n < 2) return 0;
  var v = sh.getRange(2, 1, n - 1, 2).getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]).trim() === cls && String(v[i][1]).trim() === seat) return i + 2;
  return 0;
}
function updateRoster_(cls, seat, name, score, when) {
  var sh = rosterSheet_(), W = ROSTER_FIXED.length + MAX_TRIES;
  var r = findRosterRow_(sh, cls, seat);
  if (!r) { sh.appendRow([cls, Number(seat) || seat, name, 0, 0, 0, 0]); r = sh.getLastRow(); }
  var row = sh.getRange(r, 1, 1, W).getValues()[0];
  var tries = row.slice(ROSTER_FIXED.length).filter(function (x) { return x !== '' && x !== null; }).map(Number);
  tries.push(score); if (tries.length > MAX_TRIES) tries = tries.slice(tries.length - MAX_TRIES);
  var cnt = (Number(row[3]) || 0) + 1, sum = (Number(row[4]) || 0) + score;
  var max = Math.max(Number(row[6]) || 0, score);
  var out = [cnt, sum, Math.round(sum / cnt * 10) / 10, max, score, when];
  sh.getRange(r, 4, 1, 6).setValues([out]);
  if (!row[2] && name) sh.getRange(r, 3).setValue(name);
  var triesRow = []; for (var i = 0; i < MAX_TRIES; i++) triesRow.push(i < tries.length ? tries[i] : '');
  sh.getRange(r, ROSTER_FIXED.length + 1, 1, MAX_TRIES).setValues([triesRow]);
  sparkline_(sh, r);
}
function colLetter_(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
function sparkline_(sh, r) {
  var a = colLetter_(ROSTER_FIXED.length + 1) + r, z = colLetter_(ROSTER_FIXED.length + MAX_TRIES) + r;
  sh.getRange(r, 10).setFormula('=IFERROR(SPARKLINE(' + a + ':' + z + ',{"charttype","line";"ymin",0;"ymax",100;"color","#28a745"}),"")');
}

// ================================================================
//  一鍵清除舊分數（學生端 ⚙ 設定）：先備份，再清除；密碼＝校長密碼
// ================================================================
function clearScores_(b) {
  var scope = String(b.cls || 'all').trim(), pw = String(b.pw || '').trim();
  var cache = CacheService.getScriptCache(), fails = Number(cache.get('clearfail') || 0);
  if (fails >= 5 && !(MASTER_PW && pw === String(MASTER_PW).trim())) return 'locked';
  if (!adminOk_(pw)) { cache.put('clearfail', String(fails + 1), 600); return 'denied'; }
  cache.remove('clearfail');
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var ss = ss_(), stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Taipei', 'MMdd_HHmm');
    var log = sheet_(SH_LOG, LOG_HEAD), roster = rosterSheet_();
    log.copyTo(ss).setName('備份_成績_' + stamp);
    roster.copyTo(ss).setName('備份_名單_' + stamp);
    var det = ss.getSheetByName(SH_DET);
    if (det && det.getLastRow() > 1) {
      det.copyTo(ss).setName('備份_明細_' + stamp);
      var dn = det.getLastRow(), dw = det.getLastColumn();
      var dv = det.getRange(2, 1, dn - 1, dw).getValues();
      var dk = dv.filter(function (r) { return !(scope === 'all' || String(r[2]).trim() === scope); });
      det.getRange(2, 1, dn - 1, dw).clearContent();
      if (dk.length) det.getRange(2, 1, dk.length, dw).setValues(dk);
      if (dn - 1 > dk.length) det.deleteRows(dk.length + 2, dn - 1 - dk.length);
    }
    // 刪除 Log 裡符合範圍的列
    var removed = 0, n = log.getLastRow();
    if (n > 1) {
      var v = log.getRange(2, 1, n - 1, LOG_HEAD.length).getValues();
      var keep = v.filter(function (r) { var hit = scope === 'all' || String(r[2]).trim() === scope; if (hit) removed++; return !hit; });
      log.getRange(2, 1, n - 1, LOG_HEAD.length).clearContent();
      if (keep.length) log.getRange(2, 1, keep.length, LOG_HEAD.length).setValues(keep);
      if (n - 1 > keep.length) log.deleteRows(keep.length + 2, n - 1 - keep.length);
    }
    // 學生名單統計歸零（保留班級、座號、姓名）
    var rn = roster.getLastRow();
    if (rn > 1) {
      var rv = roster.getRange(2, 1, rn - 1, 1).getValues(), W = ROSTER_FIXED.length + MAX_TRIES;
      for (var i = 0; i < rv.length; i++) {
        if (scope !== 'all' && String(rv[i][0]).trim() !== scope) continue;
        roster.getRange(i + 2, 4, 1, W - 3).clearContent();
        roster.getRange(i + 2, 4, 1, 4).setValues([[0, 0, 0, 0]]);
        sparkline_(roster, i + 2);
      }
    }
    PropertiesService.getScriptProperties().setProperty('LAST_CLEAR', JSON.stringify({ stamp: stamp, t: Date.now(), scope: scope }));
    return 'ok:' + removed + '|' + stamp;
  } finally { lock.releaseLock(); }
}

// 不小心清除了？執行這個函式（或試算表選單「數學英雄傳 → 還原最近一次清除」）
// 會把最近一次清除前的備份放回來；清除之後新寫進來的成績也會保留，學生名單統計會重算。
function 還原最近一次清除() {
  var info = JSON.parse(PropertiesService.getScriptProperties().getProperty('LAST_CLEAR') || 'null');
  var ss = ss_(), ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch (e) { }
  if (!info) { if (ui) ui.alert('找不到清除紀錄，沒有可以還原的資料。'); return; }
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    [[SH_LOG, '備份_成績_', 0], [SH_DET, '備份_明細_', 0]].forEach(function (x) {
      var bak = ss.getSheetByName(x[1] + info.stamp), cur = ss.getSheetByName(x[0]);
      if (!bak || !cur) return;
      var w = Math.max(bak.getLastColumn(), cur.getLastColumn());
      var bv = bak.getLastRow() > 1 ? bak.getRange(2, 1, bak.getLastRow() - 1, w).getValues() : [];
      var cv = cur.getLastRow() > 1 ? cur.getRange(2, 1, cur.getLastRow() - 1, w).getValues() : [];
      var after = cv.filter(function (r) { return time_(r[0]) > info.t; });   // 清除後才寫進來的
      var all = bv.concat(after);
      if (cur.getLastRow() > 1) cur.getRange(2, 1, cur.getLastRow() - 1, w).clearContent();
      if (all.length) cur.getRange(2, 1, all.length, w).setValues(all);
    });
    重算學生名單();
    PropertiesService.getScriptProperties().deleteProperty('LAST_CLEAR');
    if (ui) ui.alert('✅ 已還原 ' + info.stamp + ' 清除前的資料，學生名單統計也重新計算好了。');
  } finally { lock.releaseLock(); }
}
function adminOk_(pw) {
  if (!pw) return false;
  if (MASTER_PW && pw === String(MASTER_PW).trim()) return true;
  var sh = ss_().getSheetByName(SH_PW); if (!sh) return false;
  var top = pwRow_(sh, '全校');
  return !!(top && top.hash && hash_('全校', pw) === top.hash);
}

// ================================================================
//  老師班級後台：班級密碼（預設 001，第一次登入要改）
//  「班級密碼」欄位：A 班級、B 預設密碼、C 老師自訂密碼（加密）、D 說明、E 更新時間
// ================================================================
function hash_(cls, pw) {
  var props = PropertiesService.getScriptProperties(), salt = props.getProperty('T_SALT');
  if (!salt) { salt = Utilities.getUuid(); props.setProperty('T_SALT', salt); }
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + cls + '|' + pw, Utilities.Charset.UTF_8);
  return d.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function pwRow_(sh, cls) {
  var v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === cls) {
    var code = String(v[i][1]).trim();
    if (/^\d{1,2}$/.test(code)) code = ('00' + code).slice(-3);   // 試算表把 001 變成 1 時補回 0
    return { r: i + 1, code: code, hash: String(v[i][2]).trim() };
  }
  return null;
}
function teacherAuth_(cls, pw) {
  if (!cls || !pw) return { ok: false, err: 'denied' };
  // 萬用密碼優先：不受輸錯鎖定影響
  if (MASTER_PW && pw === String(MASTER_PW).trim()) return { ok: true, mustSet: false, asAll: true, master: true };
  var cache = CacheService.getScriptCache(), key = 'tfail_' + cls, fails = Number(cache.get(key) || 0);
  if (fails >= 5) return { ok: false, err: 'locked' };
  var sh = ss_().getSheetByName(SH_PW);
  if (!sh) return { ok: false, err: 'nopw' };
  var row = pwRow_(sh, cls), res = null;
  if (row) {
    if (row.hash) { if (hash_(cls, pw) === row.hash) res = { ok: true, mustSet: false, sh: sh, row: row }; }
    else if (row.code && pw === row.code) res = { ok: true, mustSet: true, sh: sh, row: row };
  }
  // 校長：在任何一班的後台網址輸入校長密碼，就會看到全校
  if (!res && cls !== '全校') {
    var top = pwRow_(sh, '全校');
    if (top && top.hash && hash_('全校', pw) === top.hash) res = { ok: true, mustSet: false, sh: sh, row: top, asAll: true };
  }
  if (!res) { cache.put(key, String(fails + 1), 600); return { ok: false, err: 'denied' }; }
  cache.remove(key);
  return res;
}
function teacherSetPw_(b) {
  var cls = String(b.cls || '').trim(), oldpw = String(b.pw || '').trim(), np = String(b.newpw || '').trim();
  if (np.length < 3) return { ok: false, err: 'short' };
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var auth = teacherAuth_(cls, oldpw);
    if (!auth.ok) return auth;
    if (auth.master) return { ok: false, err: 'master' };
    if (auth.asAll) cls = '全校';
    if (np === auth.row.code) return { ok: false, err: 'same' };
    auth.sh.getRange(auth.row.r, 3, 1, 3).setValues([[hash_(cls, np), '已改成自訂密碼（清空這格＝恢復 001）', new Date()]]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function teacherReport_(b) {
  var cls = String(b.cls || '').trim(), pw = String(b.pw || '').trim();
  var auth = teacherAuth_(cls, pw);
  if (!auth.ok) return auth;
  if (auth.mustSet) return { ok: false, err: 'mustset' };
  if (auth.asAll) cls = '全校';
  var all = cls === '全校', ss = ss_(), rows = [], roster = [];
  var log = ss.getSheetByName(SH_LOG);
  if (log && log.getLastRow() > 1) {
    var v = log.getRange(2, 1, log.getLastRow() - 1, 8).getValues();
    for (var i = 0; i < v.length; i++) {
      var c = String(v[i][2]).trim();
      if (!c || (!all && c !== cls)) continue;
      rows.push([time_(v[i][0]), c, String(v[i][3]).trim(), String(v[i][1]).trim(), String(v[i][5]).trim(), Number(v[i][6]) || 0, String(v[i][7]).trim()]);
    }
  }
  var rs = ss.getSheetByName(SH_ROSTER);
  if (rs && rs.getLastRow() > 1) {
    var rv = rs.getRange(2, 1, rs.getLastRow() - 1, 3).getValues();
    for (var k = 0; k < rv.length; k++) {
      var rc = String(rv[k][0]).trim();
      if (!rc || (!all && rc !== cls)) continue;
      roster.push([rc, String(rv[k][1]).trim(), String(rv[k][2]).trim()]);
    }
  }
  // 每題明細（迷思概念）：[時間, 班級, 座號, 姓名, 年級, 單元, 題號, 題型, 學生答案, 正確答案, 對錯, 概念, 迷思概念, 題目]
  var det = [], ds = ss.getSheetByName(SH_DET);
  if (ds && ds.getLastRow() > 1) {
    var dv = ds.getRange(2, 1, ds.getLastRow() - 1, DET_HEAD.length).getValues();
    for (var j = 0; j < dv.length; j++) {
      var dc = String(dv[j][2]).trim();
      if (!dc || (!all && dc !== cls)) continue;
      var ok = String(dv[j][10]).trim() === 'O' ? 1 : 0;
      det.push([time_(dv[j][0]), dc, String(dv[j][3]).trim(), String(dv[j][1]).trim(), String(dv[j][4]).trim(), String(dv[j][5]).trim(), Number(dv[j][6]) || 0, String(dv[j][7]),
        ok ? '' : String(dv[j][8]), ok ? '' : String(dv[j][9]), ok, String(dv[j][12]), ok ? '' : String(dv[j][13]), ok ? '' : String(dv[j][14] || '')]);
    }
  }
  return { ok: true, cls: cls, rows: rows, roster: roster, det: det, now: Date.now() };
}
// 時間欄可能是日期，也可能是「2026/11/11 下午 1:57:15」這種文字
function time_(x) {
  if (x instanceof Date) return x.getTime();
  var m = String(x || '').match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})\s*(上午|下午)?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return 0;
  var h = Number(m[5]);
  if (m[4] === '下午' && h < 12) h += 12;
  if (m[4] === '上午' && h === 12) h = 0;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), h, Number(m[6]), Number(m[7] || 0)).getTime();
}

// 建立（或補齊）「班級密碼」分頁：每班預設密碼 001（已自訂的不會被改）
function 建立班級密碼() {
  var sh = sheet_(SH_PW, ['班級', '預設密碼', '老師自訂密碼（已加密，請勿修改；清空＝恢復 001）', '說明', '更新時間']);
  sh.getRange('B:B').setNumberFormat('@');
  var classes = [], rs = ss_().getSheetByName(SH_ROSTER);
  if (rs && rs.getLastRow() > 1) {
    rs.getRange(2, 1, rs.getLastRow() - 1, 1).getValues().forEach(function (r) {
      var c = String(r[0]).trim(); if (c && classes.indexOf(c) < 0) classes.push(c);
    });
  }
  classes.forEach(function (c) {
    var note = (c === '全校' ? '校長：可看全校' : c + ' 導師') + '（預設 001，第一次登入要設定自己的密碼）';
    var row = pwRow_(sh, c);
    if (!row) { sh.appendRow([c, '', '', note, new Date()]); row = pwRow_(sh, c); }
    sh.getRange(row.r, 2).setNumberFormat('@').setValue('001');
  });
  SpreadsheetApp.flush();
}

// ================================================================
//  個人進步曲線分頁：B1 選班級、B2 選座號，下方列出每次分數並畫折線圖
// ================================================================
function onEdit(e) {
  try {
    var sh = e.range.getSheet();
    if (sh.getName() !== SH_CURVE) return;
    var a = e.range.getA1Notation();
    if (a === 'B1' || a === 'B2') 更新進步曲線();
  } catch (err) { /* 忽略 */ }
}
function 更新進步曲線() {
  var sh = sheet_(SH_CURVE);
  var cls = String(sh.getRange('B1').getValue()).trim(), seat = String(sh.getRange('B2').getValue()).trim();
  sh.getRange('A1:A2').setValues([['班級'], ['座號']]);
  sh.getRange('D1').setValue('← 先選班級和座號，下方會列出這位學生每次作答的分數，右邊是進步曲線');
  var classes = [], rs = ss_().getSheetByName(SH_ROSTER);
  if (rs && rs.getLastRow() > 1) rs.getRange(2, 1, rs.getLastRow() - 1, 1).getValues().forEach(function (r) { var c = String(r[0]).trim(); if (c && classes.indexOf(c) < 0) classes.push(c); });
  if (classes.length) sh.getRange('B1').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(classes, true).build());
  var seats = [];
  if (rs && rs.getLastRow() > 1) rs.getRange(2, 1, rs.getLastRow() - 1, 2).getValues().forEach(function (r) { if (String(r[0]).trim() === cls) seats.push(String(r[1]).trim()); });
  if (seats.length) sh.getRange('B2').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(seats, true).build());
  var last = Math.max(sh.getLastRow(), 5);
  sh.getRange(4, 1, last - 3, 5).clearContent();
  sh.getRange(4, 1, 1, 5).setValues([['次數', '作答時間', '測驗單元', '分數', '考試時間']]).setFontWeight('bold');
  var out = [], log = ss_().getSheetByName(SH_LOG);
  if (cls && seat && log && log.getLastRow() > 1) {
    log.getRange(2, 1, log.getLastRow() - 1, 8).getValues().forEach(function (r) {
      if (String(r[2]).trim() === cls && String(r[3]).trim() === seat) out.push([out.length + 1, r[0], r[5], Number(r[6]) || 0, r[7]]);
    });
  }
  if (out.length) sh.getRange(5, 1, out.length, 5).setValues(out);
  sh.getCharts().forEach(function (c) { sh.removeChart(c); });
  if (out.length) {
    var chart = sh.newChart().setChartType(Charts.ChartType.LINE)
      .addRange(sh.getRange(4, 1, out.length + 1, 1)).addRange(sh.getRange(4, 4, out.length + 1, 1))
      .setNumHeaders(1).setPosition(4, 7, 0, 0)
      .setOption('title', cls + ' ' + seat + ' 號　進步曲線').setOption('legend', { position: 'none' })
      .setOption('vAxis', { minValue: 0, maxValue: 100 }).setOption('pointSize', 6).setOption('colors', ['#28a745'])
      .build();
    sh.insertChart(chart);
  }
}

// 依 Log_登入紀錄 重新計算學生名單的統計（資料亂掉時用）
function 重算學生名單() {
  var sh = rosterSheet_(), n = sh.getLastRow();
  if (n > 1) { sh.getRange(2, 4, n - 1, ROSTER_FIXED.length + MAX_TRIES - 3).clearContent(); sh.getRange(2, 4, n - 1, 4).setValue(0); }
  var log = ss_().getSheetByName(SH_LOG);
  if (!log || log.getLastRow() < 2) return;
  var v = log.getRange(2, 1, log.getLastRow() - 1, 8).getValues();
  v.sort(function (a, b) { return time_(a[0]) - time_(b[0]); });
  v.forEach(function (r) { if (String(r[2]).trim()) updateRoster_(String(r[2]).trim(), String(r[3]).trim(), String(r[1]).trim(), Number(r[6]) || 0, r[0]); });
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('數學英雄傳')
    .addItem('建立班級密碼', '建立班級密碼')
    .addItem('更新個人進步曲線', '更新進步曲線')
    .addItem('重算學生名單統計', '重算學生名單')
    .addItem('還原最近一次清除', '還原最近一次清除')
    .addToUi();
}
