// ===================================================
// 課堂同儕互評系統 — Google Apps Script 後端
// ===================================================
// 部署步驟：
//   1. 在 Google 試算表 → 擴充功能 → Apps Script → 貼上此程式碼
//   2. 把下方 ADMIN_PASSWORD 改成你的密碼（不改就無法使用管理功能）
//   3. 部署 → 新增部署作業 → 網頁應用程式
//      執行身分：我    存取權：所有人
//   4. 複製 .../exec 網址 → 貼到老師頁「連線設定」
//   5. 之後更新程式：管理部署作業 → 編輯 → 新版本 → 儲存（網址不變）
// ===================================================

const ADMIN_PASSWORD = '請改成你的密碼'; // ← 必須修改，否則所有管理功能被擋

// 試算表工作表名稱
const SHEET = { st: '九聖_回饋', ch: '九誠_回饋' };
// Script Properties 設定鍵名前置
const SETTINGS_KEY = { st: 'settings_st', ch: 'settings_ch' };
const COMMENT_PREFIX = { st: 'cm_st_', ch: 'cm_ch_' };

// ── 預設設定 ────────────────────────────────────────────
function defaultSettings(cls) {
  if (cls === 'ch') {
    return {
      open: false,
      title: '九誠 第三次上課 口頭報告',
      groups: [
        '第1組 牛頓／質量對速度的影響',
        '第2組 牛頓／氣球動力車',
        '第3組 焦耳／上課時公布',
        '第4組 牛頓／慣性實驗',
        '第5組 伽利略／自由落體',
        '第6組 瑪麗・居禮／抽氣裝置',
      ],
      criteria: [
        { id: 'c1', text: '科學家介紹' },
        { id: 'c2', text: '實驗設計' },
        { id: 'c3', text: '口頭表達' },
        { id: 'c4', text: '創意可行性' },
      ],
      currentGroup: '第1組 牛頓／質量對速度的影響',
      prompt: '',
    };
  }
  return {
    open: false,
    title: '九聖 第三次上課 口頭報告',
    groups: [
      '第1組 阿基米德／排水法測量體積',
      '第2組 貝托萬／氯酸鉀加熱製氧',
      '第3組 白努利／迴力鏢飛行實驗',
      '第4組 待確認／上課時公布',
      '第5組 阿基米德／浮力與排開液體',
      '第6組 魯伯特・虎克／魯伯特之淚',
      '第7組 約瑟夫・布拉克／冰浴吸熱製冰淇淋',
    ],
    criteria: [
      { id: 'c1', text: '科學家介紹' },
      { id: 'c2', text: '實驗設計' },
      { id: 'c3', text: '口頭表達' },
      { id: 'c4', text: '創意可行性' },
    ],
    currentGroup: '第1組 阿基米德／排水法測量體積',
    prompt: '',
  };
}

// ── 取得設定 ─────────────────────────────────────────────
function getSettings(cls) {
  const raw = PropertiesService.getScriptProperties().getProperty(SETTINGS_KEY[cls]);
  if (!raw) return defaultSettings(cls);
  try { return JSON.parse(raw); }
  catch { return defaultSettings(cls); }
}

// ── 儲存設定 ─────────────────────────────────────────────
function saveSettings(cls, settings) {
  PropertiesService.getScriptProperties().setProperty(SETTINGS_KEY[cls], JSON.stringify(settings));
  CacheService.getScriptCache().remove('feed_' + cls);
}

// ── 取得工作表（自動建立）────────────────────────────────
function getSheet(cls) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const name = SHEET[cls];
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(['時間', '組別', '平均分', '評分詳情', '值得學習', '我想問', '姓名', '編號', '隱藏']);
    sh.getRange('A1:I1').setFontWeight('bold');
  }
  return sh;
}

// ── 取得所有回饋 ──────────────────────────────────────────
function getFeed(cls, includeHidden) {
  const cache = CacheService.getScriptCache();
  const cacheKey = 'feed_' + cls + (includeHidden ? '_all' : '');
  const cached = cache.get(cacheKey);
  if (cached) {
    try { return JSON.parse(cached); }
    catch {}
  }
  const sh = getSheet(cls);
  const rows = sh.getDataRange().getValues();
  if (rows.length <= 1) return [];

  const data = rows.slice(1).map((r, i) => ({
    id: String(r[7] || (i + 1)),
    ts: r[0] ? new Date(r[0]).getTime() : 0,
    group: String(r[1] || ''),
    avg: Number(r[2] || 0),
    scores: parseScores(String(r[3] || '')),
    good: String(r[4] || ''),
    ask: String(r[5] || ''),
    name: String(r[6] || '匿名'),
    hidden: r[8] === true || r[8] === 'TRUE',
  })).reverse();

  const result = includeHidden ? data : data.filter(d => !d.hidden);
  try { cache.put(cacheKey, JSON.stringify(result), 3); }
  catch {}
  return result;
}

// 把 "口頭表達清晰度:4|實驗設計邏輯性:5" 解析成 {c1:4, ...}
function parseScores(str) {
  const obj = {};
  str.split('|').forEach(pair => {
    const [k, v] = pair.split(':');
    if (k && v) obj[k.trim()] = parseInt(v) || 0;
  });
  return obj;
}

// 把 scores 物件序列化成字串（用項目文字，改項目也不壞）
function serializeScores(scores, criteria) {
  return criteria.map(c => `${c.text}:${scores[c.id] || 0}`).join('|');
}

// 清掉快取
function clearCache(cls) {
  const cache = CacheService.getScriptCache();
  cache.remove('feed_' + cls);
  cache.remove('feed_' + cls + '_all');
}

// ── doGet ─────────────────────────────────────────────────
function doGet(e) {
  try {
    const cls = (e.parameter.cls === 'ch') ? 'ch' : 'st';
    const lite = e.parameter.lite === '1';
    const settings = getSettings(cls);

    if (lite) {
      return jsonResp({ ok: true, settings });
    }
    const feed = getFeed(cls, false);
    return jsonResp({ ok: true, settings, feed });
  } catch (err) {
    return jsonResp({ ok: false, error: err.message });
  }
}

// ── doPost ────────────────────────────────────────────────
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action;

    if (action === 'submit') {
      return handleSubmit(body);
    }
    if (action === 'admin') {
      return handleAdmin(body);
    }
    return jsonResp({ ok: false, error: '未知 action' });
  } catch (err) {
    return jsonResp({ ok: false, error: err.message });
  }
}

// ── 學生送出回饋 ───────────────────────────────────────────
function handleSubmit(body) {
  const cls = (body.cls === 'ch') ? 'ch' : 'st';
  const settings = getSettings(cls);

  if (!settings.open) return jsonResp({ ok: false, error: '老師尚未開放填寫' });

  const group = sanitize(body.group || '');
  if (!settings.groups.includes(group)) return jsonResp({ ok: false, error: '組別不存在，請重新載入頁面' });

  const scores = body.scores || {};
  for (const c of settings.criteria) {
    const v = parseInt(scores[c.id]);
    if (isNaN(v) || v < 1 || v > 5) return jsonResp({ ok: false, error: `「${c.text}」分數不正確` });
  }

  const vals = settings.criteria.map(c => parseInt(scores[c.id]) || 0);
  const avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 100) / 100 : 0;
  const id = Date.now() + '_' + Math.random().toString(36).slice(2, 6);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = getSheet(cls);
    sh.appendRow([
      new Date(),
      group,
      avg,
      serializeScores(scores, settings.criteria),
      sanitize(body.good || ''),
      sanitize(body.ask || ''),
      sanitize(body.name || '匿名'),
      id,
      false,
    ]);
    clearCache(cls);
  } finally {
    lock.releaseLock();
  }
  return jsonResp({ ok: true, id });
}

// ── 管理員操作 ─────────────────────────────────────────────
function handleAdmin(body) {
  if (ADMIN_PASSWORD === '請改成你的密碼') {
    return jsonResp({ ok: false, error: '請先在 Apps Script 程式碼中修改 ADMIN_PASSWORD，再重新部署（新版本）。' });
  }
  if (body.password !== ADMIN_PASSWORD) {
    Utilities.sleep(800);
    return jsonResp({ ok: false, error: '密碼錯誤' });
  }

  const op = body.op;
  const cls = (body.cls === 'ch') ? 'ch' : 'st';

  if (op === 'check') return jsonResp({ ok: true });

  if (op === 'list') {
    const result = { ok: true };
    for (const c of ['st', 'ch']) {
      result['settings_' + c] = getSettings(c);
      result['feed_' + c] = getFeed(c, true);
    }
    return jsonResp(result);
  }

  if (op === 'save') {
    const s = body.settings;
    if (!s || typeof s !== 'object') return jsonResp({ ok: false, error: '資料格式錯誤' });
    saveSettings(cls, s);
    return jsonResp({ ok: true });
  }

  if (op === 'hide') {
    const sh = getSheet(cls);
    const rows = sh.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][7]) === String(body.id)) {
        sh.getRange(i + 1, 9).setValue(body.hidden ? true : false);
        clearCache(cls);
        return jsonResp({ ok: true });
      }
    }
    return jsonResp({ ok: false, error: '找不到該筆資料' });
  }

  if (op === 'comment') {
    const key = COMMENT_PREFIX[cls] + sanitize(body.group || '');
    PropertiesService.getScriptProperties().setProperty(key, sanitize(body.text || ''));
    return jsonResp({ ok: true });
  }

  if (op === 'getComment') {
    const key = COMMENT_PREFIX[cls] + sanitize(body.group || '');
    const text = PropertiesService.getScriptProperties().getProperty(key) || '';
    return jsonResp({ ok: true, text });
  }

  if (op === 'clear') {
    const sh = getSheet(cls);
    // 備份 → 清空
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const stamp = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMdd_HHmm');
    sh.copyTo(ss).setName(`備份_${SHEET[cls]}_${stamp}`);
    // 清空資料行（保留標題）
    const lastRow = sh.getLastRow();
    if (lastRow > 1) sh.deleteRows(2, lastRow - 1);
    clearCache(cls);
    return jsonResp({ ok: true });
  }

  return jsonResp({ ok: false, error: '未知操作' });
}

// ── 工具函式 ────────────────────────────────────────────
function sanitize(str) {
  return String(str).replace(/[\r\n]/g, ' ').replace(/^[=+\-@]/, ' ');
}

function jsonResp(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
