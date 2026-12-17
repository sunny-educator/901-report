/* ===== common.js — 共用函式庫 ===== */

// ── 班級常數 ──────────────────────────────────────────────
const CLS_NAME = { st: '九聖', ch: '九誠' };
const CLS_COLOR = { st: '#1a5252', ch: '#744210' };
const CLS_BG   = { st: '#ebf5f4', ch: '#fdf6e3' };
const ALL_CLS  = ['st', 'ch'];

// ── API URL 管理 ──────────────────────────────────────────
function getApiUrl() {
  const urlParam = new URLSearchParams(location.search).get('api');
  if (urlParam) return urlParam;
  const stored = localStorage.getItem('fb_api_url');
  if (stored) return stored;
  return window.FEEDBACK_CONFIG?.API_URL || '';
}
function setApiUrl(url) {
  localStorage.setItem('fb_api_url', url);
}

// ── Demo 模式 ──────────────────────────────────────────────
const DEMO = new URLSearchParams(location.search).get('demo') === '1';
const DEMO_PW = 'demo';

function demoKey(k) { return 'demo_' + k; }

function demoGet(k) {
  try { return JSON.parse(localStorage.getItem(demoKey(k)) || 'null'); }
  catch { return null; }
}
function demoSet(k, v) {
  localStorage.setItem(demoKey(k), JSON.stringify(v));
}

function makeDemoDefaults() {
  for (const cls of ALL_CLS) {
    const name = CLS_NAME[cls];
    if (!demoGet('settings_' + cls)) {
      demoSet('settings_' + cls, defaultSettings(cls));
    }
    if (!demoGet('feed_' + cls)) {
      demoSet('feed_' + cls, []);
    }
  }
}

// ── 預設設定 ─────────────────────────────────────────────
function defaultSettings(cls) {
  const name = CLS_NAME[cls];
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
      '第6組 魯伯特・虎克／彈簧秤實驗',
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

// ── API fetch（跳過 Content-Type 以免 CORS 預檢）──────────
async function apiFetch(url, body = null) {
  const opts = body
    ? { method: 'POST', body: JSON.stringify(body) }
    : { method: 'GET' };
  const res = await fetch(url, opts);
  const text = await res.text();
  try { return JSON.parse(text); }
  catch { throw new Error('回傳格式錯誤：' + text.slice(0, 100)); }
}

// ── 取得設定（學生 lite 模式）─────────────────────────────
async function fetchSettings(cls) {
  if (DEMO) {
    makeDemoDefaults();
    return { ok: true, settings: demoGet('settings_' + cls) };
  }
  const api = getApiUrl();
  if (!api) return { ok: false, error: '尚未設定 API 網址' };
  return apiFetch(`${api}?cls=${cls}&lite=1`);
}

// ── 取得全部資料（settings + feed）────────────────────────
async function fetchAll(cls) {
  if (DEMO) {
    makeDemoDefaults();
    return {
      ok: true,
      settings: demoGet('settings_' + cls),
      feed: demoGet('feed_' + cls) || [],
    };
  }
  const api = getApiUrl();
  if (!api) return { ok: false, error: '尚未設定 API 網址' };
  return apiFetch(`${api}?cls=${cls}`);
}

// ── 學生送出回饋 ───────────────────────────────────────────
async function submitFeedback(cls, data) {
  if (DEMO) {
    const feed = demoGet('feed_' + cls) || [];
    feed.unshift({ ...data, id: 'demo_' + Date.now(), ts: Date.now(), hidden: false });
    demoSet('feed_' + cls, feed.slice(0, 200));
    // 更新 settings 的分數統計（demo 不需要）
    return { ok: true };
  }
  const api = getApiUrl();
  if (!api) return { ok: false, error: '尚未設定 API 網址' };
  return apiFetch(api, { action: 'submit', cls, ...data });
}

// ── 管理員操作 ─────────────────────────────────────────────
async function adminOp(password, op, payload = {}) {
  if (DEMO) {
    if (password !== DEMO_PW) return { ok: false, error: '密碼錯誤' };
    return handleDemoAdmin(op, payload);
  }
  const api = getApiUrl();
  if (!api) return { ok: false, error: '尚未設定 API 網址' };
  return apiFetch(api, { action: 'admin', password, op, ...payload });
}

function handleDemoAdmin(op, p) {
  if (op === 'check') return { ok: true };
  if (op === 'list') {
    const result = {};
    for (const cls of ALL_CLS) {
      result['settings_' + cls] = demoGet('settings_' + cls);
      result['feed_' + cls] = demoGet('feed_' + cls) || [];
    }
    return { ok: true, ...result };
  }
  if (op === 'save') {
    demoSet('settings_' + p.cls, p.settings);
    return { ok: true };
  }
  if (op === 'hide') {
    const feed = demoGet('feed_' + p.cls) || [];
    const idx = feed.findIndex(f => f.id === p.id);
    if (idx >= 0) { feed[idx].hidden = p.hidden; demoSet('feed_' + p.cls, feed); }
    return { ok: true };
  }
  if (op === 'comment') {
    demoSet('comment_' + p.cls + '_' + p.group, p.text);
    return { ok: true };
  }
  if (op === 'getComment') {
    return { ok: true, text: demoGet('comment_' + p.cls + '_' + p.group) || '' };
  }
  if (op === 'clear') {
    demoSet('feed_' + p.cls, []);
    return { ok: true };
  }
  return { ok: false, error: '未知操作' };
}

// ── 連線測試 ───────────────────────────────────────────────
async function testApiConnection(url) {
  try {
    const res = await apiFetch(`${url}?cls=st&lite=1`);
    if (res.ok && res.settings) return { ok: true };
    return { ok: false, error: res.error || '回傳格式不符' };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ── QR Code 生成（inline SVG）────────────────────────────
function makeQrSvg(text, size = 160) {
  if (typeof qrcode === 'undefined') return `<div style="font-size:11px;word-break:break-all;max-width:${size}px">${esc(text)}</div>`;
  try {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: Math.floor(size / qr.getModuleCount()), margin: 2 });
  } catch (e) {
    return `<div style="font-size:11px;word-break:break-all;max-width:${size}px">${esc(text)}</div>`;
  }
}

// ── 時間格式 ───────────────────────────────────────────────
// 相容查找分數：早期資料用 c.text 當 key，新資料用 c.id
function getScore(f, c) {
  const s = f.scores || {};
  return s[c.id] || s[c.text] || 0;
}

function timeAgo(ts) {
  if (!ts) return '';
  const d = Date.now() - ts;
  if (d < 60000) return '剛剛';
  if (d < 3600000) return Math.floor(d / 60000) + ' 分鐘前';
  if (d < 86400000) return Math.floor(d / 3600000) + ' 小時前';
  return new Date(ts).toLocaleDateString('zh-TW');
}

// ── HTML 跳脫 ──────────────────────────────────────────────
function esc(s) {
  return String(s || '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// ── Toast ─────────────────────────────────────────────────
function toast(msg, dur = 3200) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), dur);
}

// ── 複製到剪貼板 ───────────────────────────────────────────
function copyText(text) {
  navigator.clipboard.writeText(text).then(() => toast('已複製 ✓')).catch(() => {
    // fallback
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    toast('已複製 ✓');
  });
}

// ── 取得 URL 中的班級參數 ────────────────────────────────
function getClsParam() {
  const p = new URLSearchParams(location.search).get('cls');
  return (p === 'st' || p === 'ch') ? p : null;
}

// ── 建立加了 api 和 cls 參數的連結 ──────────────────────────
function buildUrl(page, cls, extraApi) {
  const api = extraApi || getApiUrl();
  const params = new URLSearchParams();
  if (cls) params.set('cls', cls);
  if (api) params.set('api', api);
  if (DEMO) params.set('demo', '1');
  const qs = params.toString();
  return page + (qs ? '?' + qs : '');
}

// ── 瀏覽次數（失敗不影響功能）─────────────────────────────
function hitCounter(namespace) {
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return;
  const ns = encodeURIComponent(namespace || location.hostname);
  fetch(`https://abacus.jasoncameron.dev/hit/${ns}/visits`)
    .catch(() => fetch(`https://api.counterapi.dev/v1/${ns}/visits/up`))
    .catch(() => {});
}
