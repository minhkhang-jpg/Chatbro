// TRÒ CHUYỆN - SERVER
// MinhKhang-ChatBot: chatbot lệnh cố định, không cần AI/API Key.
// Giữ đăng nhập, chat cá nhân/nhóm, ảnh, video, avatar,
// biệt danh, ghi chú 24h, trả lời, hình nền, WebRTC,
// thu hồi tin nhắn, Web Push và dữ liệu cũ.

const express = require('express');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const webpush = require('web-push');

const PORT = process.env.PORT || 3000;
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const REMOTE = !!process.env.TURSO_DATABASE_URL;

const BANK_NAME = 'Nhà Cái Mika';
const CURRENCY = 'Mikacoin';
const INITIAL_BALANCE = 1000000;
const LOCK_BEFORE_MS = 15 * 60 * 1000;
const LOAN_LIMIT = 100000000;
const LOAN_RATE = 0.10;
const LOAN_TERM_MS = 7 * 86400000;

const FINISHED_OR_STARTED_STATUSES = new Set([
  'FT', 'AET', 'PEN', 'LIVE', '1H', '2H', 'HT',
  'ET', 'BT', 'P', 'INT', 'SUSP', 'AWD', 'WO', 'ABD'
]);

let db;

if (REMOTE) {
  const { createClient } = require('@libsql/client/web');
  db = createClient({
    url: process.env.TURSO_DATABASE_URL.replace(/^libsql:/, 'https:'),
    authToken: process.env.TURSO_AUTH_TOKEN
  });
} else {
  fs.mkdirSync(DATA, { recursive: true });
  const { createClient } = require('@libsql/client');
  db = createClient({ url: 'file:' + path.join(DATA, 'chat.db') });
}

const plain = r => r.rows.map(row =>
  Object.fromEntries(r.columns.map((c, i) => [c, row[i]]))
);

const q = async (sql, ...args) => plain(await db.execute({ sql, args }));
const q1 = async (sql, ...args) => (await q(sql, ...args))[0];
const run = async (sql, ...args) => db.execute({ sql, args });
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const rnd = n => crypto.randomBytes(n).toString('hex');

const scrypt = (password, salt) =>
  new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 32, (err, key) =>
      err ? reject(err) : resolve(key)
    );
  });

async function hashPw(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt);
  return salt.toString('hex') + ':' + key.toString('hex');
}

async function checkPw(password, stored) {
  try {
    const [salt, hash] = stored.split(':');
    const key = await scrypt(password, Buffer.from(salt, 'hex'));
    return crypto.timingSafeEqual(key, Buffer.from(hash, 'hex'));
  } catch {
    return false;
  }
}

function normPhone(phone) {
  let p = String(phone || '').replace(/[^\d+]/g, '');
  if (p.startsWith('+')) p = p.slice(1);
  else if (p.startsWith('0')) p = '84' + p.slice(1);
  return /^\d{9,15}$/.test(p) ? p : null;
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const clients = new Map();

let BOT_ID = null;
let BANK_ID = null;

const LOBBIES = {
  taixiu: ['Tài Xỉu', 'Bot Xúc Xắc', 'Gõ /tiuxai để mở ván, rồi /t số_xu hoặc /x số_xu. Cần người chơi ở cả hai cửa.'],
  baucua: ['Bầu Cua Tôm Cá', 'Bot Bầu Cua', 'Gõ /baucua con số_xu. Ví dụ: /baucua cua 10000'],
  bongda: ['Bóng Đá', 'Bot Bình Luận', 'Gõ /bongda để xem trận, rồi /cuoc mã_trận đội số_xu']
};
const lobbyBots = new Map();

async function kvId(key, create) {
  const row = await q1('SELECT v FROM kv WHERE k=?', key);
  if (row) return Number(row.v);
  const id = Number((await create()).lastInsertRowid);
  await run('INSERT OR REPLACE INTO kv(k,v) VALUES(?,?)', key, String(id));
  return id;
}

async function initLobbies() {
  for (const [key, [title, botName, help]] of Object.entries(LOBBIES)) {
    const bot = await kvId(`lobby_bot_${key}`, () => run(
      'INSERT INTO users(phone,name,created,pass,email) VALUES(NULL,?,?,NULL,NULL)', botName, Date.now()));
    let isNew = false;
    const conv = await kvId(`lobby_conv_${key}`, () => {
      isNew = true;
      return run("INSERT INTO convs(type,title,created_by,created) VALUES('group',?,?,?)", title, bot, Date.now());
    });
    for (const uid of [bot, BOT_ID, BANK_ID]) {
      await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', conv, uid);
    }
    lobbyBots.set(conv, bot);
    if (isNew) await botSend(conv, help, bot);
  }
}

const rounds = new Map();
const yappingJobs = new Map();
const BOT_NAME = 'MinhKhang-ChatBot';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, phone TEXT UNIQUE, name TEXT, created INTEGER, pass TEXT, email TEXT)`,
  `CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id INTEGER, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS convs(id INTEGER PRIMARY KEY, type TEXT, title TEXT, dm_key TEXT UNIQUE, created_by INTEGER, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS members(conv_id INTEGER, user_id INTEGER, last_read INTEGER DEFAULT 0, PRIMARY KEY(conv_id,user_id))`,
  `CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, conv_id INTEGER, sender_id INTEGER, text TEXT, image TEXT, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS push(endpoint TEXT PRIMARY KEY, user_id INTEGER, sub TEXT)`,
  `CREATE TABLE IF NOT EXISTS uploads(name TEXT PRIMARY KEY, type TEXT, data BLOB, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT)`,
  `CREATE TABLE IF NOT EXISTS resets(phone TEXT PRIMARY KEY, hash TEXT, exp INTEGER, tries INTEGER DEFAULT 0, sent INTEGER)`,
  `CREATE TABLE IF NOT EXISTS conv_nicknames(conv_id INTEGER, owner_id INTEGER, setter_id INTEGER, nickname TEXT, PRIMARY KEY(conv_id,owner_id,setter_id))`,
  `CREATE TABLE IF NOT EXISTS user_notes(user_id INTEGER PRIMARY KEY, note TEXT, updated INTEGER, expires INTEGER)`,
  `CREATE TABLE IF NOT EXISTS conv_settings(conv_id INTEGER, user_id INTEGER, bg_color TEXT, bg_image TEXT, PRIMARY KEY(conv_id,user_id))`,
  `CREATE TABLE IF NOT EXISTS bot_rules(conv_id INTEGER PRIMARY KEY, rules TEXT)`,
  `CREATE TABLE IF NOT EXISTS bot_bad_words(conv_id INTEGER, word TEXT, PRIMARY KEY(conv_id,word))`,
  `CREATE TABLE IF NOT EXISTS bot_violations(conv_id INTEGER, user_id INTEGER, count INTEGER DEFAULT 0, PRIMARY KEY(conv_id,user_id))`,
  `CREATE TABLE IF NOT EXISTS bot_reminders(id INTEGER PRIMARY KEY, conv_id INTEGER, user_id INTEGER, due INTEGER, content TEXT, done INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS bot_polls(id INTEGER PRIMARY KEY, conv_id INTEGER, creator_id INTEGER, question TEXT, options TEXT, created INTEGER, expires INTEGER)`,
  `CREATE TABLE IF NOT EXISTS bot_votes(poll_id INTEGER, user_id INTEGER, option_index INTEGER, PRIMARY KEY(poll_id,user_id))`,
  `CREATE TABLE IF NOT EXISTS football_bets(id INTEGER PRIMARY KEY AUTOINCREMENT, conv_id INTEGER, user_id INTEGER, match_id TEXT, match_label TEXT, home_team TEXT, away_team TEXT, kickoff INTEGER, team TEXT, amount INTEGER, status TEXT DEFAULT 'pending', payout INTEGER DEFAULT 0, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS loans(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, principal INTEGER, remaining INTEGER, due_at INTEGER, created INTEGER, status TEXT DEFAULT 'active')`
];

async function isMember(conv, user) {
  return !!(await q1('SELECT 1 FROM members WHERE conv_id=? AND user_id=?', conv, user));
}

function sendUser(uid, payload) {
  (clients.get(uid) || []).forEach(ws => {
    if (ws.readyState === 1) ws.send(JSON.stringify(payload));
  });
}

function publicUser(user) {
  if (!user) return null;
  return { id: user.id, name: user.name, phone: user.phone, avatar: user.avatar || null };
}

function auth(req, res, next) {
  const token = (req.get('Authorization') || '').replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Chưa đăng nhập' });
  q1('SELECT user_id FROM sessions WHERE hash=?', sha(token)).then(session => {
    if (!session) return res.status(401).json({ error: 'Phiên đăng nhập hết hạn' });
    req.uid = session.user_id;
    next();
  }).catch(err => {
    console.error(err);
    res.status(500).json({ error: 'Lỗi máy chủ' });
  });
}

const asyncRoute = fn => (req, res) => {
  Promise.resolve(fn(req, res)).catch(err => {
    console.error(err);
    if (!res.headersSent) res.status(500).json({ error: 'Lỗi máy chủ' });
  });
};

async function ensureBotDM(userId) {
  if (!BOT_ID || Number(userId) === Number(BOT_ID)) return;
  const key = [Number(userId), Number(BOT_ID)].sort((a, b) => a - b).join('-');
  let conv = await q1('SELECT id FROM convs WHERE dm_key=?', key);
  if (!conv) {
    await run(`INSERT OR IGNORE INTO convs(type,dm_key,created_by,created) VALUES('dm',?,?,?)`, key, BOT_ID, Date.now());
    conv = await q1('SELECT id FROM convs WHERE dm_key=?', key);
  }
  if (!conv) return;
  await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', conv.id, userId);
  await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', conv.id, BOT_ID);
}

async function setupBot() {
  const saved = await q1("SELECT v FROM kv WHERE k='bot_user_id'");
  if (saved) {
    const existing = await q1('SELECT id FROM users WHERE id=?', Number(saved.v));
    if (existing) BOT_ID = Number(existing.id);
  }
  if (!BOT_ID) {
    const existing = await q1(
      `SELECT id FROM users WHERE phone IS NULL AND name IN ('Trợ lý AI','MinhKhang-ChatBot') ORDER BY id LIMIT 1`
    );
    if (existing) BOT_ID = Number(existing.id);
    else {
      const result = await run(`INSERT INTO users(phone,name,created,pass,email) VALUES(NULL,?,?,NULL,NULL)`, BOT_NAME, Date.now());
      BOT_ID = Number(result.lastInsertRowid);
    }
    await run("INSERT OR REPLACE INTO kv(k,v) VALUES('bot_user_id',?)", String(BOT_ID));
  }

  await run('UPDATE users SET name=? WHERE id=?', BOT_NAME, BOT_ID);
  await run(`CREATE TABLE IF NOT EXISTS wallets(user_id INTEGER PRIMARY KEY, balance INTEGER NOT NULL)`);
  await run('UPDATE wallets SET balance=? WHERE balance=10000', INITIAL_BALANCE);

  const bank = await q1("SELECT v FROM kv WHERE k='bank_user_id'");
  if (bank) BANK_ID = Number(bank.v);
  else {
    const made = await run(`INSERT INTO users(phone,name,created,pass,email) VALUES(NULL,?,?,NULL,NULL)`, BANK_NAME, Date.now());
    BANK_ID = Number(made.lastInsertRowid);
    await run("INSERT OR REPLACE INTO kv(k,v) VALUES('bank_user_id',?)", String(BANK_ID));
  }

  await run('UPDATE users SET name=? WHERE id=?', BANK_NAME, BANK_ID);

  const groups = await q("SELECT id FROM convs WHERE type='group'");
  for (const g of groups) {
    await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', g.id, BANK_ID);
    await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', g.id, BOT_ID);
  }

  const users = await q('SELECT id FROM users WHERE id!=?', BOT_ID);
  for (const user of users) await ensureBotDM(user.id);

  await initLobbies();
  console.log(`[BOT] Đã khởi tạo ${BOT_NAME}, ID: ${BOT_ID}`);
}

const BAD_WORDS = [
  'đồ ngu','thằng ngu','con ngu','óc chó','đồ chó','con chó','chó chết','đồ khốn',
  'đồ mất dạy','đồ vô học','đm','đmm','đcm','vcl','vl','địt','lồn','cặc','đĩ'
];

function normalizeText(value) {
  return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
}
function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function matchesWord(text, word) {
  const nw = normalizeText(word);
  if (!nw) return false;
  return new RegExp(`(^|[^a-z0-9])${escapeRegex(nw).replace(/\s+/g, '\\s+')}($|[^a-z0-9])`, 'i').test(normalizeText(text));
}
async function findBadWord(cid, text) {
  for (const w of BAD_WORDS) if (matchesWord(text, w)) return w;
  const custom = await q('SELECT word FROM bot_bad_words WHERE conv_id=?', cid);
  for (const item of custom) if (matchesWord(text, item.word)) return item.word;
  return null;
}

function formatTime(ts) { return new Date(ts).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }); }
function formatKickoffVN(ts) {
  return new Date(ts).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
}
function isUpcomingMatch(m, now = Date.now()) {
  if (FINISHED_OR_STARTED_STATUSES.has(String(m?.status || '').toUpperCase())) return false;
  return Number.isFinite(m?.kickoff) && m.kickoff > now;
}

const QUOTES = [
  'Thành công bắt đầu từ những việc nhỏ được làm đều đặn.',
  'Không cần hoàn hảo, chỉ cần tiến bộ hơn hôm qua.',
  'Tôn trọng người khác cũng là tôn trọng chính mình.',
  'Kiên trì là cách biến mục tiêu thành kết quả.',
  'Một lời nói tử tế có thể làm ngày của ai đó tốt hơn.'
];
const randomItem = items => items[Math.floor(Math.random() * items.length)];

async function isGroupAdmin(cid, uid) {
  const conv = await q1('SELECT created_by FROM convs WHERE id=? AND type=?', cid, 'group');
  if (!conv) return false;
  if (Number(conv.created_by) === Number(uid)) return true;
  return !!(await q1('SELECT 1 AS x FROM conv_admins WHERE conv_id=? AND user_id=?', cid, uid));
}
async function getGroupRules(cid) {
  return (await q1('SELECT rules FROM bot_rules WHERE conv_id=?', cid))?.rules || 'Chưa thiết lập nội quy cho nhóm.';
}

async function getPollText(pollId) {
  const poll = await q1('SELECT * FROM bot_polls WHERE id=?', pollId);
  if (!poll) return 'Không tìm thấy bình chọn.';
  const options = JSON.parse(poll.options);
  const votes = await q('SELECT option_index,COUNT(*) AS total FROM bot_votes WHERE poll_id=? GROUP BY option_index', pollId);
  const totals = {}; let sum = 0;
  for (const v of votes) { totals[v.option_index] = Number(v.total); sum += Number(v.total); }
  let out = `📊 ${poll.question}\nMã bình chọn: ${poll.id}\n\n`;
  options.forEach((opt, i) => { out += `${i + 1}. ${opt} — ${totals[i] || 0} phiếu\n`; });
  out += `\nTổng số lượt bình chọn: ${sum}\nDùng /vote ${poll.id} số_thứ_tự để bình chọn.`;
  if (poll.expires && poll.expires <= Date.now()) out += '\nBình chọn đã kết thúc.';
  return out;
}

let matchCache = null, matchRetryAt = 0, matchLoading = null;
const STATUS_MAP = {
  SCHEDULED: 'NS', TIMED: 'NS', IN_PLAY: 'LIVE', PAUSED: 'HT', FINISHED: 'FT',
  AWARDED: 'FT', SUSPENDED: 'SUSP', POSTPONED: 'ABD', CANCELLED: 'ABD'
};

async function fetchMatches() {
  const day = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const res = await fetch(`https://api.football-data.org/v4/matches?dateFrom=${day(-3)}&dateTo=${day(7)}`, {
    headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY },
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return (data.matches || [])
    .filter(m => m.homeTeam?.name && m.awayTeam?.name)
    .map(m => ({
      id: String(m.id),
      country: m.area?.name || 'Quốc tế',
      league: m.competition?.name || 'Giải đấu',
      home: m.homeTeam.shortName || m.homeTeam.name,
      away: m.awayTeam.shortName || m.awayTeam.name,
      kickoff: Date.parse(m.utcDate),
      status: STATUS_MAP[m.status] || m.status,
      homeGoals: m.score?.fullTime?.home ?? null,
      awayGoals: m.score?.fullTime?.away ?? null
    }))
    .sort((a, b) => a.kickoff - b.kickoff);
}

async function getUpcomingFootballMatches() {
  if (!matchCache) {
    const row = await q1("SELECT v FROM kv WHERE k='football_cache'");
    matchCache = row ? JSON.parse(row.v) : { fetchedAt: 0, list: [] };
  }
  const now = Date.now();
  const live = matchCache.list.some(m => m.status !== 'FT' && m.status !== 'ABD' && m.kickoff < now && now - m.kickoff < 4 * 3600000);
  const ttl = live ? 120000 : 600000;
  if (!process.env.FOOTBALL_DATA_API_KEY || now - matchCache.fetchedAt < ttl || now < matchRetryAt) return matchCache.list;
  if (!matchLoading) {
    matchLoading = (async () => {
      try {
        matchCache = { fetchedAt: Date.now(), list: await fetchMatches() };
        await run("INSERT OR REPLACE INTO kv(k,v) VALUES('football_cache',?)", JSON.stringify(matchCache));
      } catch (err) {
        matchRetryAt = Date.now() + 60000;
        console.error('[FOOTBALL API]', err.message);
      } finally { matchLoading = null; }
    })();
  }
  await matchLoading;
  return matchCache.list;
}

async function refundDeadBets(byId) {
  const bets = await q("SELECT * FROM football_bets WHERE status='pending'");
  for (const bet of bets) {
    const match = byId.get(String(bet.match_id));
    const fake = /^M\d{1,2}$/.test(bet.match_id);
    const stale = Date.now() - Number(bet.kickoff) > 3 * 86400000 && match?.status !== 'FT';
    if (!fake && !stale) continue;
    await addCoins(bet.user_id, Number(bet.amount));
    await run("UPDATE football_bets SET status='refund', payout=? WHERE id=?", Number(bet.amount), bet.id);
    await botSend(bet.conv_id, `↩️ Hoàn ${Number(bet.amount).toLocaleString('vi-VN')} ${CURRENCY}: vé "${bet.match_label}" không có kết quả thật.`, BANK_ID);
  }
}

const messageSelect = `
  SELECT m.*,
    p.text AS reply_text, p.sender_id AS reply_sender,
    p.image AS reply_image, p.video AS reply_video, p.recalled AS reply_recalled
  FROM messages m LEFT JOIN messages p ON p.id=m.reply_to
`;

function messageView(m) {
  if (!m) return null;
  const recalled = !!m.recalled, replyRecalled = !!m.reply_recalled;
  return {
    id: m.id, conv: m.conv_id, sender: m.sender_id,
    text: recalled ? '' : (m.text || ''), image: recalled ? null : (m.image || null), video: recalled ? null : (m.video || null),
    recalled, replyTo: m.reply_to || null,
    reply: m.reply_to ? {
      id: m.reply_to, text: replyRecalled ? '' : (m.reply_text || ''), sender: replyRecalled ? null : m.reply_sender,
      image: replyRecalled ? null : (m.reply_image || null), video: replyRecalled ? null : (m.reply_video || null), recalled: replyRecalled
    } : null,
    created: m.created
  };
}

async function botSend(cid, text, from = BOT_ID, image = null) {
  let content = String(text || '').trim().slice(0, 4000);
  if (!content || !BOT_ID) return;
  if (from === BANK_ID && lobbyBots.has(Number(cid))) from = lobbyBots.get(Number(cid));
  const target = await q1('SELECT type FROM convs WHERE id=?', cid);
  if (target?.type === 'dm' && !(await isMember(cid, BOT_ID))) {
    content = (from === BANK_ID ? `🏦 ${BANK_NAME}: ` : '🤖 ') + content;
  }
  const result = await run(
    `INSERT INTO messages(conv_id,sender_id,text,image,created,video,reply_to,recalled) VALUES(?,?,?,?,?,NULL,NULL,0)`,
    cid, from, content, image, Date.now()
  );
  const message = messageView(await q1(`${messageSelect} WHERE m.id=?`, Number(result.lastInsertRowid)));
  const conv = await q1('SELECT * FROM convs WHERE id=?', cid);
  if (!conv) return;
  const members = await q('SELECT user_id FROM members WHERE conv_id=?', cid);
  for (const member of members) {
    sendUser(member.user_id, { type: 'message', msg: message });
    if (!lobbyBots.has(Number(cid)) && Number(member.user_id) !== Number(BOT_ID)) {
      globalThis.pushTo?.(member.user_id, { title: from === BANK_ID ? BANK_NAME : BOT_NAME, body: content.slice(0, 120), conv: cid }).catch(() => {});
    }
  }
}

function sendBill(cid, { title, amount, sign, from, to, note }) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cut = s => { const a = Array.from(String(s)); return a.length > 26 ? a.slice(0, 25).join('') + '…' : a.join(''); };
  const color = sign === '-' ? '#ff1f45' : '#0a9d58';
  const money = `${sign}${amount.toLocaleString('vi-VN')} ${CURRENCY}`;
  const rows = [
    ['Người gửi', from], ['Người nhận', to], ['Nội dung', note],
    ['Thời gian', new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })],
    ['Mã giao dịch', 'MK' + crypto.randomBytes(4).toString('hex').toUpperCase()]
  ].map(([k, v], i) =>
    `<text x="28" y="${250 + i * 46}" fill="#7a8090" font-size="14">${k}</text>` +
    `<text x="332" y="${250 + i * 46}" text-anchor="end" font-size="14" font-weight="600">${esc(cut(v))}</text>`
  ).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="520" viewBox="0 0 360 520" font-family="-apple-system,Arial,sans-serif" fill="#141824">` +
    `<rect width="360" height="520" rx="22" fill="#fff"/><path d="M0 22Q0 0 22 0H338Q360 0 360 22V76H0Z" fill="#0a0c18"/>` +
    `<text x="180" y="47" text-anchor="middle" fill="#fff" font-size="22" font-weight="800">${esc(BANK_NAME)}</text>` +
    `<circle cx="180" cy="112" r="22" fill="${color}"/><path d="M169 112l8 8 15-16" stroke="#fff" stroke-width="5" fill="none"/>` +
    `<text x="180" y="161" text-anchor="middle" font-size="16" font-weight="600">${esc(title)}</text>` +
    `<text x="180" y="201" text-anchor="middle" fill="${color}" font-size="30" font-weight="800">${esc(money)}</text>` +
    `<path d="M24 220H336" stroke="#d8dbe4" stroke-dasharray="5 5"/>${rows}` +
    `<text x="180" y="496" text-anchor="middle" fill="#7a8090" font-size="12">Xu ảo trong MikaChat, không có giá trị tiền thật</text></svg>`;
  return botSend(cid, `🧾 ${title}: ${money}`, BANK_ID, 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'));
}

async function userDmConv(uidA, uidB) {
  const key = [Number(uidA), Number(uidB)].sort((a, b) => a - b).join('-');
  await run(`INSERT OR IGNORE INTO convs(type,dm_key,created_by,created) VALUES('dm',?,?,?)`, key, Number(uidA), Date.now());
  const conv = await q1('SELECT id FROM convs WHERE dm_key=?', key);
  for (const u of [uidA, uidB]) await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', conv.id, Number(u));
  return Number(conv.id);
}

async function sendTransferBill(fromId, toId, amount) {
  try {
    const from = await q1('SELECT name FROM users WHERE id=?', fromId);
    const to = await q1('SELECT name FROM users WHERE id=?', toId);
    const dm = await userDmConv(fromId, toId);
    await sendBill(dm, { title: 'Nhận xu', amount, sign: '+', from: from?.name || 'Người dùng', to: to?.name || 'Người dùng', note: `${from?.name || 'Người dùng'} chuyển xu` });
  } catch (err) { console.error('[TRANSFER BILL]', err); }
}

async function balanceOf(uid) {
  await run('INSERT OR IGNORE INTO wallets(user_id,balance) VALUES(?,?)', uid, INITIAL_BALANCE);
  const row = await q1('SELECT balance FROM wallets WHERE user_id=?', uid);
  return Number(row.balance);
}

async function takeCoins(uid, amount) {
  const r = await run('UPDATE wallets SET balance=balance-? WHERE user_id=? AND balance>=?', amount, uid, amount);
  return Number(r.rowsAffected) === 1;
}
const addCoins = (uid, amount) => run('UPDATE wallets SET balance=balance+? WHERE user_id=?', amount, uid);

// Chuyển tiền nguyên tử có rollback nếu lỗi
async function transferCoinsAtomic(fromId, toId, amount) {
  await balanceOf(fromId);
  await balanceOf(toId);
  const ok = await takeCoins(fromId, amount);
  if (!ok) return { ok: false, error: 'Số dư không đủ' };
  try {
    await addCoins(toId, amount);
    return { ok: true, balance: await balanceOf(fromId) };
  } catch (err) {
    await addCoins(fromId, amount);
    throw err;
  }
}

let settling = false;
async function settleFootballBets() {
  if (settling) return;
  settling = true;
  try { await settlePendingBets(); } finally { settling = false; }
}

async function settlePendingBets() {
  const pendingBets = await q("SELECT * FROM football_bets WHERE status='pending'");
  if (!pendingBets.length) return;
  const matches = await getUpcomingFootballMatches();
  const byId = new Map(matches.map(m => [String(m.id), m]));
  await refundDeadBets(byId);

  const grouped = new Map();
  for (const bet of pendingBets) {
    if (/^M\d{1,2}$/.test(bet.match_id)) continue;
    const match = byId.get(String(bet.match_id));
    if (!match || !['FT', 'AET', 'PEN'].includes(match.status) || match.homeGoals === null || match.awayGoals === null) continue;
    if (!grouped.has(bet.match_id)) grouped.set(bet.match_id, { match, bets: [] });
    grouped.get(bet.match_id).bets.push(bet);
  }

  for (const [, { match, bets }] of grouped) {
    const homeNorm = normalizeText(match.home), awayNorm = normalizeText(match.away);
    const isDraw = match.homeGoals === match.awayGoals;
    const winnerNorm = match.homeGoals > match.awayGoals ? homeNorm : awayNorm;
    const linesByConv = new Map();

    for (const bet of bets) {
      const pickNorm = normalizeText(bet.team);
      let status = 'lost', payout = 0, note = `Thua -${Number(bet.amount).toLocaleString('vi-VN')} ${CURRENCY}`;
      if (isDraw && (pickNorm === 'hoa' || pickNorm === 'draw')) {
        status = 'refund'; payout = Number(bet.amount); note = `Hòa — hoàn ${payout.toLocaleString('vi-VN')} ${CURRENCY}`;
      } else if (!isDraw && (pickNorm === winnerNorm || winnerNorm.includes(pickNorm) || pickNorm.includes(winnerNorm))) {
        status = 'won'; payout = Math.round(Number(bet.amount) * 1.9); note = `Thắng +${payout.toLocaleString('vi-VN')} ${CURRENCY}`;
      } else if (isDraw) {
        status = 'refund'; payout = Number(bet.amount); note = `Tỉ số hòa — hoàn ${payout.toLocaleString('vi-VN')} ${CURRENCY}`;
      }
      if (payout > 0) {
        await addCoins(bet.user_id, payout);
        const who = await q1('SELECT name FROM users WHERE id=?', bet.user_id);
        await sendBill(bet.conv_id, { title: status === 'won' ? 'Cộng xu thắng cược' : 'Hoàn xu', amount: payout, sign: '+', from: BANK_NAME, to: who?.name || 'Người chơi', note: `Trận ${match.id}` });
      }
      await run('UPDATE football_bets SET status=?, payout=? WHERE id=?', status, payout, bet.id);
      const u = await q1('SELECT name FROM users WHERE id=?', bet.user_id);
      const bal = await balanceOf(bet.user_id);
      const line = `• ${u?.name || `ID ${bet.user_id}`} (chọn ${bet.team}): ${note} | Số dư: ${bal.toLocaleString('vi-VN')} ${CURRENCY}`;
      if (!linesByConv.has(bet.conv_id)) linesByConv.set(bet.conv_id, []);
      linesByConv.get(bet.conv_id).push(line);
    }
    for (const [cid, lines] of linesByConv) {
      await botSend(cid, `🏁 ${BANK_NAME} — Kết quả trận [${match.id}] ${match.home} ${match.homeGoals} - ${match.awayGoals} ${match.away} (${match.status})\n` + lines.join('\n'), BANK_ID);
    }
  }
}

async function bankCommand(cid, uid, name, command, args) {
  const say = text => botSend(cid, text, BANK_ID);
  const balance = await balanceOf(uid);
  if (command === 'sodu') {
    const me = await q1('SELECT phone FROM users WHERE id=?', uid);
    return say(`🏦 ${BANK_NAME}\n${name}\nSố tài khoản: ${lobbyBots.has(Number(cid)) ? 'ẩn' : me?.phone || 'N/A'}\nSố dư: ${balance.toLocaleString('vi-VN')} ${CURRENCY}`);
  }
  if (command === 'ck') {
    const m = args.match(/^(\+?\d{9,15})\s+(\d{1,12})$/);
    if (!m || Number(m[2]) < 1) return say('Cú pháp: /ck số_điện_thoại số_tiền');
    const found = await q('SELECT id,name FROM users WHERE phone LIKE ?', '%' + m[1].slice(-9));
    if (found.length !== 1) return say('Không tìm thấy tài khoản này.');
    const to = Number(found[0].id), amount = Number(m[2]);
    if (to === uid) return say('Không thể chuyển cho chính mình.');
    const tx = await transferCoinsAtomic(uid, to, amount);
    if (!tx.ok) return say(`${tx.error} (còn ${balance.toLocaleString('vi-VN')} ${CURRENCY}).`);
    await sendTransferBill(uid, to, amount);
    return sendBill(cid, { title: 'Chuyển xu thành công', amount, sign: '', from: name, to: found[0].name, note: `${name} chuyển xu` });
  }
  if (command === 'baucua') {
    const faces = ['Bầu','Cua','Tôm','Cá','Gà','Nai'];
    const m = args.match(/^(\S+)\s+(\d{1,12})$/);
    const pick = m && faces.find(f => normalizeText(f) === normalizeText(m[1]));
    const amount = Number(m?.[2]);
    if (!pick || amount < 1) return say('Cú pháp: /baucua con số_xu');
    if (!(await takeCoins(uid, amount))) return say(`Số dư không đủ (còn ${balance.toLocaleString('vi-VN')} ${CURRENCY}).`);
    const roll = [0,1,2].map(() => faces[crypto.randomInt(6)]);
    const hits = roll.filter(f => f === pick).length;
    if (hits) await addCoins(uid, amount * (hits + 1));
    const change = hits ? amount * hits : -amount;
    return say(`🎲 ${roll.join(' – ')}\n${name} chọn ${pick}: ${change > 0 ? '+' : ''}${change.toLocaleString('vi-VN')} ${CURRENCY}\nSố dư: ${(await balanceOf(uid)).toLocaleString('vi-VN')}`);
  }
  if (command === 'bongda') {
    const now = Date.now();
    if (!process.env.FOOTBALL_DATA_API_KEY) return say('⚽ Chưa cấu hình FOOTBALL_DATA_API_KEY nên chưa lấy được trận thật.');
    const matches = (await getUpcomingFootballMatches()).filter(m => isUpcomingMatch(m, now)).slice(0, 15);
    if (!matches.length) return say(`⚽ ${BANK_NAME} — Chưa có trận nào sắp đá trong 7 ngày tới.`);
    const lines = matches.map(m => `• [${m.id}] ${formatKickoffVN(m.kickoff)} | ${m.country} - ${m.league}\n  ${m.home} vs ${m.away} — ${(m.kickoff - now) <= LOCK_BEFORE_MS ? '🔒 Đã khóa cược (<15p)' : '🟢 Mở cược'}`);
    return say(`⚽ ${BANK_NAME} — Trận bóng sắp diễn ra\n` + lines.join('\n') + `\n\nĐặt cược: /cuoc mã_trận tên_đội số_tiền`);
  }
  if (command === 'cuoc') {
    const m = args.match(/^(\S+)\s+(.+?)\s+(\d{1,12})$/);
    if (!m) return say('Cú pháp: /cuoc mã_trận tên_đội số_tiền');
    const matchId = m[1], team = m[2].trim(), amount = Number(m[3]);
    if (!Number.isSafeInteger(amount) || amount < 1) return say(`Số ${CURRENCY} đặt cược không hợp lệ.`);
    const target = (await getUpcomingFootballMatches()).find(x => x.id.toLowerCase() === matchId.toLowerCase());
    if (!target) return say(`Không tìm thấy trận "${matchId}".`);
    const timeLeft = target.kickoff - Date.now();
    if (!isUpcomingMatch(target, Date.now()) || timeLeft <= 0) return say(`⛔ Trận [${target.id}] đã bắt đầu/kết thúc.`);
    if (timeLeft <= LOCK_BEFORE_MS) return say(`🔒 Đã khóa cược (<15 phút).`);
    if (!(await takeCoins(uid, amount))) return say(`Số dư không đủ (còn ${balance.toLocaleString('vi-VN')} ${CURRENCY}).`);
    const label = `${target.home} vs ${target.away} (${target.country})`;
    await run(`INSERT INTO football_bets(conv_id,user_id,match_id,match_label,home_team,away_team,kickoff,team,amount,status,created) VALUES(?,?,?,?,?,?,?,?,?,'pending',?)`, cid, uid, target.id, label, target.home, target.away, target.kickoff, team.slice(0, 80), amount, Date.now());
    await sendBill(cid, { title: 'Trừ xu đặt cược', amount, sign: '-', from: name, to: BANK_NAME, note: `Trận ${target.id}: ${team}` });
    return say(`🎟️ ${BANK_NAME} — Ghi vé cược thành công\nTrận: [${target.id}] ${label}\nĐội chọn: ${team}\nTiền cược: ${amount.toLocaleString('vi-VN')} ${CURRENCY}\nSố dư còn lại: ${(await balanceOf(uid)).toLocaleString('vi-VN')} ${CURRENCY}`);
  }
  if (command === 'tiuxai') {
    if (rounds.has(cid)) return say('Đang có một ván, hãy đặt /t số_tiền hoặc /x số_tiền.');
    const bets = new Map(); rounds.set(cid, bets);
    await say(`🎲 ${BANK_NAME}: Mở ván mới! Gõ /t số_tiền hoặc /x số_tiền trong 30 giây.`);
    setTimeout(async () => {
      try {
        rounds.delete(cid);
        const result = Math.random() < 0.5 ? 'T' : 'X';
        const lines = [], valid = [];
        for (const [id, bet] of bets) {
          if ((await balanceOf(id)) >= bet.amount) valid.push({ id, ...bet });
          else lines.push(`${bet.name}: không đủ ${CURRENCY}, hủy cược`);
        }
        const winners = valid.filter(v => v.side === result), losers = valid.filter(v => v.side !== result);
        const sum = list => list.reduce((n, v) => n + v.amount, 0);
        const split = (list, total) => {
          const all = sum(list), parts = list.map(v => Math.floor(v.amount * total / all));
          let left = total - parts.reduce((n, p) => n + p, 0);
          return parts.map(p => (left-- > 0 ? p + 1 : p));
        };
        const bills = [], matched = Math.min(sum(winners), sum(losers));
        let pot = 0;
        if (matched > 0) {
          const loss = split(losers, matched);
          for (let i = 0; i < losers.length; i++) {
            if (loss[i] && await takeCoins(losers[i].id, loss[i])) {
              pot += loss[i];
              bills.push({ title: 'Trừ xu', amount: loss[i], sign: '-', from: losers[i].name, to: BANK_NAME, note: `Ván tài xỉu: ${result}` });
              lines.push(`${losers[i].name}: thua -${loss[i].toLocaleString('vi-VN')} ${CURRENCY}`);
            }
          }
          const gain = split(winners, pot);
          for (let i = 0; i < winners.length; i++) {
            await addCoins(winners[i].id, gain[i]);
            bills.push({ title: 'Cộng xu', amount: gain[i], sign: '+', from: BANK_NAME, to: winners[i].name, note: `Ván tài xỉu: ${result}` });
            lines.push(`${winners[i].name}: thắng +${gain[i].toLocaleString('vi-VN')} ${CURRENCY}`);
          }
        }
        if (!matched) lines.push(`Chưa đủ người ở cả hai cửa, không ai bị trừ ${CURRENCY}.`);
        await say(`Kết quả: ${result}\n${lines.join('\n')}`);
        for (const bill of bills) await sendBill(cid, bill);
      } catch (err) { console.error('[TIUXAI]', err); }
    }, 30000);
    return;
  }
  const bets = rounds.get(cid);
  if (!bets) return say('Chưa có ván nào. Gõ /tiuxai để mở.');
  const amount = args ? Number(args) : 100;
  if (!Number.isInteger(amount) || amount < 1) return say(`Số ${CURRENCY} không hợp lệ.`);
  if (amount > balance) return say(`Số dư không đủ (còn ${balance.toLocaleString('vi-VN')} ${CURRENCY}).`);
  bets.set(uid, { name, amount, side: command.toUpperCase() });
  return say(`${name} chọn ${command.toUpperCase()} với ${amount.toLocaleString('vi-VN')} ${CURRENCY}.`);
}

function stopYapping(cid) {
  const job = yappingJobs.get(cid);
  if (!job) return null;
  clearInterval(job.timer); yappingJobs.delete(cid); return job;
}

async function handleCommand(cid, senderId, content, conv) {
  const match = content.match(/^\/([a-zA-Z]+)(?:\s+([\s\S]*))?$/);
  if (!match) return false;
  const command = match[1].toLowerCase(), args = (match[2] || '').trim();
  const user = await q1('SELECT id,name FROM users WHERE id=?', senderId);
  const reply = text => botSend(cid, text);

  switch (command) {
    case 'yapping': {
      const parsed = args.replace(/^-\s*/, '').trim();
      if (!parsed) { await reply('Cú pháp: /yapping - nội dung'); return true; }
      if (yappingJobs.has(cid)) { await reply(`Đang có phiên yapping do ${yappingJobs.get(cid).userName} bật.`); return true; }
      const timer = setInterval(() => botSend(cid, parsed).catch(() => {}), 1800);
      yappingJobs.set(cid, { userId: Number(senderId), userName: user?.name || 'Bạn', timer, content: parsed });
      await reply(`🗣️ Đã bật yapping bởi ${user?.name || 'Bạn'}. Gõ /stopyapping để dừng.`);
      return true;
    }
    case 'stopyapping': {
      const job = yappingJobs.get(cid);
      if (!job) { await reply('Hiện không có phiên yapping nào đang chạy.'); return true; }
      if (Number(job.userId) !== Number(senderId)) { await reply(`Chỉ ${job.userName} mới được dừng.`); return true; }
      stopYapping(cid); await reply('🛑 Đã dừng yapping.'); return true;
    }
    case 'helpmika':
      await botSend(cid, `DANH SÁCH LỆNH — ${BANK_NAME}\n/sodu · /ck · /bongda · /cuoc · /tiuxai · /t · /x`, BANK_ID);
      return true;
    case 'sodu': case 'ck': case 'bongda': case 'cuoc': case 'tiuxai': case 't': case 'x': case 'baucua':
      await bankCommand(cid, Number(senderId), user?.name || 'Bạn', command, args);
      return true;
    case 'help':
      await reply(`🤖 ${BOT_NAME}\n/help · /helpmika · /time · /date · /me · /members · /count · /rules · /setrules · /roll · /coin · /yapping · /stopyapping · /poll · /vote · /remind · /badword`);
      return true;
    case 'time': await reply('🕒 Giờ hiện tại: ' + formatTime(Date.now())); return true;
    case 'date': await reply('📅 Hôm nay: ' + new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })); return true;
    case 'me': await reply(`👤 ${user?.name || 'Không rõ'} · ID: ${senderId}`); return true;
    case 'members': {
      if (conv.type !== 'group') { await reply('Lệnh này chỉ dùng trong nhóm.'); return true; }
      const members = await q('SELECT u.name,u.id FROM members m JOIN users u ON u.id=m.user_id WHERE m.conv_id=? ORDER BY u.name', cid);
      await reply(`👥 Thành viên (${members.length})\n` + members.map((m, i) => `${i + 1}. ${m.name}`).join('\n'));
      return true;
    }
    case 'count': {
      const row = await q1('SELECT COUNT(*) AS total FROM messages WHERE conv_id=?', cid);
      await reply(`💬 ${row?.total || 0} tin nhắn.`); return true;
    }
    case 'rules': await reply(conv.type === 'group' ? '📜 ' + await getGroupRules(cid) : 'Chỉ dùng trong nhóm.'); return true;
    case 'setrules': {
      if (conv.type !== 'group' || !(await isGroupAdmin(cid, senderId))) { await reply('Không có quyền.'); return true; }
      if (!args) { await reply('Cách dùng: /setrules nội dung'); return true; }
      await run('INSERT OR REPLACE INTO bot_rules(conv_id,rules) VALUES(?,?)', cid, args.slice(0, 2000));
      await reply('✅ Đã cập nhật nội quy nhóm.'); return true;
    }
    case 'roll': await reply(`🎲 ${Math.floor(Math.random() * 6) + 1}`); return true;
    case 'coin': await reply('🪙 ' + (Math.random() < 0.5 ? 'Mặt ngửa' : 'Mặt sấp')); return true;
    case 'quote': await reply('💡 ' + randomItem(QUOTES)); return true;
    case 'poll': {
      const parts = args.split('|').map(x => x.trim()).filter(Boolean);
      if (parts.length < 3 || parts.length > 7) { await reply('Cách dùng: /poll Câu hỏi | Lựa chọn 1 | Lựa chọn 2'); return true; }
      const r = await run('INSERT INTO bot_polls(conv_id,creator_id,question,options,created,expires) VALUES(?,?,?,?,?,?)', cid, senderId, parts[0].slice(0, 200), JSON.stringify(parts.slice(1).map(x => x.slice(0, 100))), Date.now(), Date.now() + 86400000);
      await reply('✅ Đã tạo bình chọn.\n' + await getPollText(Number(r.lastInsertRowid))); return true;
    }
    case 'pollview': {
      const id = Number(args);
      const poll = Number.isSafeInteger(id) && id > 0 && await q1('SELECT id FROM bot_polls WHERE id=? AND conv_id=?', id, cid);
      await reply(poll ? await getPollText(id) : 'Không tìm thấy bình chọn.'); return true;
    }
    case 'vote': {
      const [pidRaw, chRaw] = args.split(/\s+/);
      const pollId = Number(pidRaw), choice = Number(chRaw) - 1;
      const poll = Number.isSafeInteger(pollId) && await q1('SELECT * FROM bot_polls WHERE id=? AND conv_id=?', pollId, cid);
      if (!poll || poll.expires <= Date.now()) { await reply('Bình chọn không hợp lệ hoặc đã hết hạn.'); return true; }
      const opts = JSON.parse(poll.options);
      if (choice < 0 || choice >= opts.length) { await reply('Lựa chọn không hợp lệ.'); return true; }
      await run('INSERT OR REPLACE INTO bot_votes(poll_id,user_id,option_index) VALUES(?,?,?)', pollId, senderId, choice);
      await reply('✅ Đã ghi nhận.\n\n' + await getPollText(pollId)); return true;
    }
    case 'remind': {
      const parts = args.split('|'), minutes = Number((parts[0] || '').trim()), reminder = parts.slice(1).join('|').trim();
      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 10080 || !reminder) { await reply('Cách dùng: /remind phút | nội dung'); return true; }
      await run('INSERT INTO bot_reminders(conv_id,user_id,due,content,done) VALUES(?,?,?,?,0)', cid, senderId, Date.now() + Math.floor(minutes * 60000), reminder.slice(0, 500));
      await reply(`⏰ Đã đặt nhắc sau ${minutes} phút.`); return true;
    }
    case 'badword': {
      if (conv.type !== 'group' || !(await isGroupAdmin(cid, senderId))) { await reply('Không có quyền.'); return true; }
      const sub = args.match(/^(add|remove)\s+([\s\S]+)$/i);
      if (!sub) { await reply('Cách dùng: /badword add|remove từ'); return true; }
      const word = sub[2].trim().toLowerCase().slice(0, 60);
      if (sub[1].toLowerCase() === 'add') await run('INSERT OR IGNORE INTO bot_bad_words(conv_id,word) VALUES(?,?)', cid, word);
      else await run('DELETE FROM bot_bad_words WHERE conv_id=? AND word=?', cid, word);
      await reply('✅ Đã cập nhật danh sách từ.'); return true;
    }
    default: return false;
  }
}

async function checkReminders() {
  const due = await q('SELECT * FROM bot_reminders WHERE done=0 AND due<=? ORDER BY due LIMIT 30', Date.now());
  for (const item of due) {
    await run('UPDATE bot_reminders SET done=1 WHERE id=? AND done=0', item.id);
    const user = await q1('SELECT name FROM users WHERE id=?', item.user_id);
    await botSend(item.conv_id, `⏰ Nhắc lịch cho ${user?.name || 'thành viên'}:\n${item.content}`);
  }
}

async function handleBotMessage(cid, senderId, text, conv) {
  if (!BOT_ID || Number(senderId) === Number(BOT_ID) || !conv) return;
  const content = String(text || '').trim();
  if (!content) return;
  const isGroup = conv.type === 'group';
  const isBotDM = conv.type === 'dm' && await isMember(cid, BOT_ID);
  if (!isGroup && !isBotDM && !content.startsWith('/')) return;
  if (isGroup && await findBadWord(cid, content)) {
    await run(`INSERT INTO bot_violations(conv_id,user_id,count) VALUES(?,?,1) ON CONFLICT(conv_id,user_id) DO UPDATE SET count=count+1`, cid, senderId);
    const v = await q1('SELECT count FROM bot_violations WHERE conv_id=? AND user_id=?', cid, senderId);
    await botSend(cid, `⚠️ Nhắc nhở lần ${v?.count || 1}: dùng ngôn từ lịch sự nhé.`);
  }
  if (content.startsWith('/')) await handleCommand(cid, senderId, content, conv);
}

async function main() {
  await db.batch(SCHEMA.map(sql => ({ sql, args: [] })), 'write');
  for (const sql of [
    'ALTER TABLE users ADD COLUMN avatar TEXT',
    'ALTER TABLE messages ADD COLUMN video TEXT',
    'ALTER TABLE messages ADD COLUMN reply_to INTEGER',
    'ALTER TABLE messages ADD COLUMN recalled INTEGER DEFAULT 0',
    'ALTER TABLE football_bets ADD COLUMN home_team TEXT',
    'ALTER TABLE football_bets ADD COLUMN away_team TEXT',
    'ALTER TABLE football_bets ADD COLUMN kickoff INTEGER',
    "ALTER TABLE football_bets ADD COLUMN status TEXT DEFAULT 'pending'",
    'ALTER TABLE football_bets ADD COLUMN payout INTEGER DEFAULT 0'
  ]) { try { await db.execute(sql); } catch {} }

  await setupBot();

  let vapid = await q1("SELECT v FROM kv WHERE k='vapid'");
  if (!vapid) {
    await run("INSERT OR IGNORE INTO kv(k,v) VALUES('vapid',?)", JSON.stringify(webpush.generateVAPIDKeys()));
    vapid = await q1("SELECT v FROM kv WHERE k='vapid'");
  }
  const VAPID = JSON.parse(vapid.v);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', VAPID.publicKey, VAPID.privateKey);

  app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'app.html')));
  app.get('/index.html', (req, res) => res.sendFile(path.join(__dirname, 'app.html')));
  app.get('/sw.js', (req, res) => { res.set('Service-Worker-Allowed', '/'); res.set('Cache-Control', 'no-cache'); res.sendFile(path.join(__dirname, 'sw.js')); });
  for (const f of ['manifest.webmanifest', 'logo.png', 'icon-192.png', 'icon-512.png']) {
    app.get('/' + f, (req, res) => res.sendFile(path.join(__dirname, f)));
  }

  const uploadTypes = {
    'image/jpeg': ['jpg', 4 * 1024 * 1024], 'image/png': ['png', 4 * 1024 * 1024],
    'image/webp': ['webp', 4 * 1024 * 1024], 'image/gif': ['gif', 4 * 1024 * 1024],
    'video/mp4': ['mp4', 200 * 1024 * 1024], 'video/webm': ['webm', 200 * 1024 * 1024], 'video/quicktime': ['mov', 200 * 1024 * 1024]
  };
  app.post('/api/upload', auth, express.raw({ type: Object.keys(uploadTypes), limit: '205mb' }), asyncRoute(async (req, res) => {
    const type = req.get('Content-Type')?.split(';')[0], cfg = uploadTypes[type];
    if (!cfg || !Buffer.isBuffer(req.body) || !req.body.length || req.body.length > cfg[1]) return res.status(400).json({ error: 'Tệp không hợp lệ' });
    const filename = rnd(16) + '.' + cfg[0];
    await run('INSERT INTO uploads(name,type,data,created) VALUES(?,?,?,?)', filename, type, req.body, Date.now());
    res.json({ url: '/uploads/' + filename, type });
  }));
  app.get('/uploads/:name', asyncRoute(async (req, res) => {
    if (!/^[a-f0-9]{32}\.(jpg|png|webp|gif|mp4|webm|mov)$/.test(req.params.name)) return res.sendStatus(404);
    const file = await q1('SELECT type,data FROM uploads WHERE name=?', req.params.name);
    if (!file) return res.sendStatus(404);
    res.set({ 'Content-Type': file.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable' });
    res.send(Buffer.from(file.data));
  }));

  app.post('/api/register', asyncRoute(async (req, res) => {
    const phone = normPhone(req.body.phone), password = String(req.body.password || ''), name = String(req.body.name || '').trim(), email = String(req.body.email || '').trim().toLowerCase();
    if (!phone || !name || password.length < 6) return res.status(400).json({ error: 'Thông tin đăng ký không hợp lệ' });
    if (await q1('SELECT id FROM users WHERE phone=?', phone)) return res.status(409).json({ error: 'Số điện thoại đã được đăng ký' });
    const passwordHash = await hashPw(password);
    await run('INSERT INTO users(phone,name,pass,email,created) VALUES(?,?,?,?,?)', phone, name.slice(0, 40), passwordHash, email, Date.now());
    const user = await q1('SELECT * FROM users WHERE phone=?', phone);
    await ensureBotDM(user.id);
    const token = rnd(32);
    await run('INSERT INTO sessions(hash,user_id,created) VALUES(?,?,?)', sha(token), user.id, Date.now());
    res.json({ token, user: publicUser(user) });
  }));

  app.post('/api/login', asyncRoute(async (req, res) => {
    const phone = normPhone(req.body.phone), password = String(req.body.password || '');
    const user = phone && await q1('SELECT * FROM users WHERE phone=?', phone);
    if (!user || !user.pass || !(await checkPw(password, user.pass))) return res.status(400).json({ error: 'Sai số điện thoại hoặc mật khẩu' });
    await ensureBotDM(user.id);
    const token = rnd(32);
    await run('INSERT INTO sessions(hash,user_id,created) VALUES(?,?,?)', sha(token), user.id, Date.now());
    res.json({ token, user: publicUser(user) });
  }));

  app.get('/api/me', auth, asyncRoute(async (req, res) => {
    const user = await q1('SELECT * FROM users WHERE id=?', req.uid);
    res.json({ ...publicUser(user), email: user.email || '' });
  }));
  app.put('/api/me', auth, asyncRoute(async (req, res) => {
    const name = String(req.body.name || '').trim().slice(0, 40);
    if (!name) return res.status(400).json({ error: 'Tên không được để trống' });
    await run('UPDATE users SET name=? WHERE id=?', name, req.uid);
    res.json({ ok: true });
  }));
  app.put('/api/me/email', auth, asyncRoute(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = await q1('SELECT pass FROM users WHERE id=?', req.uid);
    if (!user?.pass || !(await checkPw(password, user.pass))) return res.status(400).json({ error: 'Mật khẩu hiện tại không đúng' });
    await run('UPDATE users SET email=? WHERE id=?', email, req.uid);
    res.json({ ok: true, email });
  }));
  app.put('/api/me/avatar', auth, asyncRoute(async (req, res) => {
    const avatar = String(req.body.avatar || '');
    if (!/^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp|gif)$/.test(avatar)) return res.status(400).json({ error: 'Ảnh đại diện không hợp lệ' });
    await run('UPDATE users SET avatar=? WHERE id=?', avatar, req.uid);
    res.json({ ok: true, avatar });
  }));
  app.post('/api/logout', auth, asyncRoute(async (req, res) => {
    await run('DELETE FROM sessions WHERE hash=?', sha((req.get('Authorization') || '').replace('Bearer ', '')));
    res.json({ ok: true });
  }));

  // Ví + Chuyển điểm + Vay tiền
  app.get('/api/wallet', auth, asyncRoute(async (req, res) => {
    const balance = await balanceOf(req.uid);
    const loans = await q("SELECT * FROM loans WHERE user_id=? AND status='active' ORDER BY id DESC", req.uid);
    const debt = loans.reduce((s, x) => s + Number(x.remaining || 0), 0);
    res.json({ balance, debt, limit: LOAN_LIMIT, loans });
  }));

  app.get('/api/users', auth, asyncRoute(async (req, res) => {
    const term = String(req.query.q || '').trim().replace(/^@/, '');
    const rows = await q(
      'SELECT id, name FROM users WHERE phone IS NOT NULL AND id NOT IN (?,?,?) AND name LIKE ? ORDER BY name LIMIT 20',
      req.uid, BOT_ID, BANK_ID, '%' + term + '%'
    );
    res.json(rows.map(u => ({ id: Number(u.id), name: u.name })));
  }));

  app.post('/api/wallet/transfer', auth, asyncRoute(async (req, res) => {
    const amount = Math.floor(Number(req.body.amount));
    if (!Number.isSafeInteger(amount) || amount < 1) return res.status(400).json({ error: 'Số điểm phải lớn hơn 0' });

    let to = null;
    if (req.body.toId) {
      to = await q1('SELECT id, name FROM users WHERE id=? AND phone IS NOT NULL', Number(req.body.toId));
    } else {
      const name = String(req.body.to || '').trim().replace(/^@/, '');
      if (!name) return res.status(400).json({ error: 'Chọn @tên người nhận' });
      const found = await q('SELECT id, name FROM users WHERE phone IS NOT NULL AND name = ? COLLATE NOCASE', name);
      if (found.length === 0) return res.status(404).json({ error: 'Không tìm thấy @' + name });
      if (found.length > 1) return res.status(409).json({ error: 'Có nhiều người tên @' + name + ', hãy chọn từ danh sách' });
      to = found[0];
    }
    if (!to) return res.status(404).json({ error: 'Không tìm thấy người nhận' });
    const toId = Number(to.id);
    if (toId === Number(req.uid) || toId === Number(BOT_ID) || toId === Number(BANK_ID)) {
      return res.status(400).json({ error: 'Không thể chuyển cho người này' });
    }

    const tx = await transferCoinsAtomic(req.uid, toId, amount);
    if (!tx.ok) return res.status(400).json({ error: tx.error, balance: await balanceOf(req.uid) });
    await sendTransferBill(req.uid, toId, amount);
    res.json({ balance: tx.balance, to: to.name, amount });
  }));

  app.post('/api/wallet/loan', auth, asyncRoute(async (req, res) => {
    const amount = Math.floor(Number(req.body.amount));
    if (!Number.isSafeInteger(amount) || amount < 1) return res.status(400).json({ error: 'Số MC vay không hợp lệ' });
    const loans = await q("SELECT remaining FROM loans WHERE user_id=? AND status='active'", req.uid);
    const debt = loans.reduce((s, x) => s + Number(x.remaining || 0), 0);
    if (debt + amount > LOAN_LIMIT) return res.status(400).json({ error: 'Vượt hạn mức vay 100.000.000 MC' });
    const remaining = Math.round(amount * (1 + LOAN_RATE));
    const dueAt = Date.now() + LOAN_TERM_MS;
    await run('INSERT INTO loans(user_id,principal,remaining,due_at,created,status) VALUES(?,?,?,?,?,?)', req.uid, amount, remaining, dueAt, Date.now(), 'active');
    await balanceOf(req.uid);
    await addCoins(req.uid, amount);
    res.json({ balance: await balanceOf(req.uid), remaining, dueAt });
  }));

  app.post('/api/wallet/repay', auth, asyncRoute(async (req, res) => {
    const loanId = Number(req.body.loanId);
    const loan = await q1("SELECT * FROM loans WHERE id=? AND user_id=? AND status='active'", loanId, req.uid);
    if (!loan) return res.status(404).json({ error: 'Không tìm thấy khoản vay' });
    const bal = await balanceOf(req.uid);
    const pay = Math.min(Number(loan.remaining), bal);
    if (pay <= 0) return res.status(400).json({ error: 'Số dư không đủ để trả nợ' });
    await takeCoins(req.uid, pay);
    const nextRem = Number(loan.remaining) - pay;
    await run('UPDATE loans SET remaining=?, status=? WHERE id=?', nextRem, nextRem <= 0 ? 'paid' : 'active', loan.id);
    res.json({ balance: await balanceOf(req.uid), paid: pay, remaining: nextRem });
  }));

  // Giữ nguyên các route convs/messages/roles/push/ice/ws
  app.post('/api/lobby/:key', auth, asyncRoute(async (req, res) => {
    const conv = await q1('SELECT v FROM kv WHERE k=?', `lobby_conv_${req.params.key}`);
    if (!LOBBIES[req.params.key] || !conv) return res.status(404).json({ error: 'Không có sảnh này' });
    await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', Number(conv.v), req.uid);
    res.json({ id: Number(conv.v), balance: await balanceOf(req.uid) });
  }));

  app.post('/api/convs', auth, asyncRoute(async (req, res) => {
    const phones = [...new Set((req.body.phones || []).map(normPhone).filter(Boolean))];
    const users = await Promise.all(phones.map(p => q1('SELECT * FROM users WHERE phone=?', p)));
    if (users.some(u => !u)) return res.status(404).json({ error: 'Một số thành viên chưa có tài khoản' });
    const ids = [...new Set([req.uid, ...users.map(u => u.id)])];
    if (req.body.type === 'group') {
      const title = String(req.body.title || '').trim().slice(0, 40);
      if (!title || ids.length < 2) return res.status(400).json({ error: 'Nhóm cần có tên và thành viên' });
      const r = await run("INSERT INTO convs(type,title,created_by,created) VALUES('group',?,?,?)", title, req.uid, Date.now());
      const cid = Number(r.lastInsertRowid);
      for (const uid of new Set([...ids, BOT_ID, BANK_ID])) await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', cid, uid);
      return res.json({ id: cid, type: 'group', title });
    }
    const other = ids.find(id => id !== req.uid) || req.uid;
    const key = [req.uid, other].sort((a, b) => a - b).join('-');
    let conv = await q1('SELECT * FROM convs WHERE dm_key=?', key);
    if (!conv) {
      const r = await run("INSERT INTO convs(type,dm_key,created_by,created) VALUES('dm',?,?,?)", key, req.uid, Date.now());
      const cid = Number(r.lastInsertRowid);
      for (const uid of new Set([req.uid, other])) await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', cid, uid);
      conv = await q1('SELECT * FROM convs WHERE id=?', cid);
    }
    await run('UPDATE conv_hidden SET hidden=0 WHERE conv_id=? AND user_id=?', conv.id, req.uid);
    res.json(conv);
  }));

  await run(`CREATE TABLE IF NOT EXISTS conv_hidden(conv_id INTEGER, user_id INTEGER, before_id INTEGER, hidden INTEGER, PRIMARY KEY(conv_id,user_id))`);
  app.post('/api/convs/:id/hide', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const row = await q1('SELECT MAX(id) AS id FROM messages WHERE conv_id=?', cid);
    await run('INSERT OR REPLACE INTO conv_hidden VALUES(?,?,?,1)', cid, req.uid, Number(row?.id || 0));
    res.json({ ok: true });
  }));
  app.post('/api/convs/:id/add', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isGroupAdmin(cid, req.uid))) return res.status(403).json({ error: 'Chỉ chủ nhóm mới được thêm thành viên' });
    const digits = String(req.body.phone || '').replace(/\D/g, '');
    const found = digits.length >= 9 ? await q('SELECT id FROM users WHERE phone LIKE ?', '%' + digits.slice(-9)) : [];
    if (found.length !== 1) return res.status(404).json({ error: 'Không tìm thấy tài khoản này' });
    await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', cid, found[0].id);
    for (const m of await q('SELECT user_id FROM members WHERE conv_id=?', cid)) sendUser(m.user_id, { type: 'conv' });
    res.json({ ok: true });
  }));

  await run(`CREATE TABLE IF NOT EXISTS reactions(message_id INTEGER, user_id INTEGER, emoji TEXT, PRIMARY KEY(message_id,user_id))`);
  app.get('/api/convs/:id/reactions', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    res.json(await q('SELECT r.message_id AS mid, r.user_id AS uid, r.emoji FROM reactions r JOIN messages m ON m.id=r.message_id WHERE m.conv_id=?', cid));
  }));
  app.post('/api/convs/:id/react', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id), mid = Number(req.body.messageId), emoji = String(req.body.emoji || '');
    if (!(await isMember(cid, req.uid)) || !['👍','❤️','😂','😮','😢','😡'].includes(emoji) || !(await q1('SELECT id FROM messages WHERE id=? AND conv_id=?', mid, cid))) {
      return res.status(400).json({ error: 'Không hợp lệ' });
    }
    const old = await q1('SELECT emoji FROM reactions WHERE message_id=? AND user_id=?', mid, req.uid);
    if (old?.emoji === emoji) await run('DELETE FROM reactions WHERE message_id=? AND user_id=?', mid, req.uid);
    else await run('INSERT OR REPLACE INTO reactions VALUES(?,?,?)', mid, req.uid, emoji);
    for (const m of await q('SELECT user_id FROM members WHERE conv_id=?', cid)) sendUser(m.user_id, { type: 'react', conv: cid });
    res.json({ ok: true });
  }));

  await run('CREATE TABLE IF NOT EXISTS conv_bg(conv_id INTEGER PRIMARY KEY, bg TEXT)');
  app.get('/api/convs/:id/bg', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    res.json({ bg: (await q1('SELECT bg FROM conv_bg WHERE conv_id=?', cid))?.bg || '' });
  }));
  app.put('/api/convs/:id/bg', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const bg = String(req.body.bg || '');
    const safe = bg === '' || (bg.length < 500 && !/["'()\\\s;]/.test(bg) && /^(\/|https:\/\/)/.test(bg)) || /^linear-gradient\(160deg,#[0-9a-f]{6},#[0-9a-f]{6}\)$/.test(bg);
    if (!safe) return res.status(400).json({ error: 'Hình nền không hợp lệ' });
    await run('INSERT OR REPLACE INTO conv_bg VALUES(?,?)', cid, bg);
    for (const m of await q('SELECT user_id FROM members WHERE conv_id=?', cid)) sendUser(m.user_id, { type: 'bg', conv: cid });
    res.json({ ok: true });
  }));

  await run('CREATE TABLE IF NOT EXISTS conv_admins(conv_id INTEGER, user_id INTEGER, PRIMARY KEY(conv_id,user_id))');
  await run('CREATE TABLE IF NOT EXISTS blocks(user_id INTEGER, blocked INTEGER, PRIMARY KEY(user_id,blocked))');
  app.get('/api/convs/:id/roles', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const conv = await q1('SELECT created_by FROM convs WHERE id=?', cid);
    const admins = await q('SELECT user_id AS id FROM conv_admins WHERE conv_id=?', cid);
    const blocked = await q('SELECT blocked AS id FROM blocks WHERE user_id=?', req.uid);
    res.json({ owner: Number(conv.created_by), admins: admins.map(x => Number(x.id)), blocked: blocked.map(x => Number(x.id)) });
  }));
  app.post('/api/convs/:id/admin', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id), uid = Number(req.body.userId);
    const conv = await q1("SELECT created_by FROM convs WHERE id=? AND type='group'", cid);
    if (!conv || Number(conv.created_by) !== Number(req.uid)) return res.status(403).json({ error: 'Chỉ trưởng nhóm mới được phân quyền' });
    if (uid === Number(BOT_ID) || uid === BANK_ID || !(await isMember(cid, uid))) return res.status(400).json({ error: 'Không hợp lệ' });
    await run(req.body.on ? 'INSERT OR IGNORE INTO conv_admins VALUES(?,?)' : 'DELETE FROM conv_admins WHERE conv_id=? AND user_id=?', cid, uid);
    res.json({ ok: true });
  }));
  app.post('/api/block', auth, asyncRoute(async (req, res) => {
    const uid = Number(req.body.userId);
    if (!uid || uid === Number(req.uid)) return res.status(400).json({ error: 'Không hợp lệ' });
    await run(req.body.on ? 'INSERT OR IGNORE INTO blocks VALUES(?,?)' : 'DELETE FROM blocks WHERE user_id=? AND blocked=?', req.uid, uid);
    res.json({ ok: true });
  }));
  app.post('/api/convs/:id/leave', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    const conv = await q1("SELECT created_by FROM convs WHERE id=? AND type='group'", cid);
    if (!conv || !(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const members = await q('SELECT user_id FROM members WHERE conv_id=?', cid);
    await run('DELETE FROM members WHERE conv_id=? AND user_id=?', cid, req.uid);
    await run('DELETE FROM conv_admins WHERE conv_id=? AND user_id=?', cid, req.uid);
    for (const m of members) sendUser(m.user_id, { type: 'conv' });
    res.json({ ok: true });
  }));
  app.post('/api/convs/:id/remove', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id), uid = Number(req.body.userId);
    if (!(await isGroupAdmin(cid, req.uid))) return res.status(403).json({ error: 'Chỉ chủ nhóm mới được xóa thành viên' });
    if (uid === Number(req.uid) || uid === Number(BOT_ID) || uid === BANK_ID || !(await isMember(cid, uid))) return res.status(400).json({ error: 'Không thể xóa' });
    const members = await q('SELECT user_id FROM members WHERE conv_id=?', cid);
    await run('DELETE FROM conv_admins WHERE conv_id=? AND user_id=?', cid, uid);
    await run('DELETE FROM members WHERE conv_id=? AND user_id=?', cid, uid);
    for (const m of members) sendUser(m.user_id, { type: 'conv' });
    res.json({ ok: true });
  }));

  app.get('/api/convs', auth, asyncRoute(async (req, res) => {
    const convs = await q('SELECT c.* FROM convs c JOIN members m ON m.conv_id=c.id WHERE m.user_id=?', req.uid);
    const output = [];
    for (const conv of convs) {
      const members = await q('SELECT u.id,u.name,u.phone,u.avatar FROM members m JOIN users u ON u.id=m.user_id WHERE m.conv_id=?', conv.id);
      const hide = await q1('SELECT * FROM conv_hidden WHERE conv_id=? AND user_id=?', conv.id, req.uid);
      const lastRow = await q1(`${messageSelect} WHERE m.conv_id=? AND m.id>? ORDER BY m.id DESC LIMIT 1`, conv.id, Number(hide?.before_id || 0));
      if (Number(hide?.hidden) && !lastRow) continue;
      output.push({ ...conv, members: lobbyBots.has(Number(conv.id)) ? members.map(m => ({ ...m, phone: '' })) : members, last: lastRow ? messageView(lastRow) : null });
    }
    res.json(output);
  }));

  app.get('/api/convs/:id/nicknames', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    res.json(await q('SELECT owner_id AS userId, nickname FROM conv_nicknames WHERE conv_id=? AND setter_id=?', cid, req.uid));
  }));
  app.put('/api/convs/:id/nickname', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id), owner = Number(req.body.userId), nickname = String(req.body.nickname || '').trim().slice(0, 40);
    if (!(await isMember(cid, req.uid)) || !(await isMember(cid, owner)) || owner === req.uid) return res.status(400).json({ error: 'Không hợp lệ' });
    if (nickname) await run('INSERT OR REPLACE INTO conv_nicknames(conv_id,owner_id,setter_id,nickname) VALUES(?,?,?,?)', cid, owner, req.uid, nickname);
    else await run('DELETE FROM conv_nicknames WHERE conv_id=? AND owner_id=? AND setter_id=?', cid, owner, req.uid);
    res.json({ ok: true, nickname });
  }));

  app.get('/api/convs/:id/messages', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const before = req.query.before === undefined ? 9007199254740991 : Number(req.query.before);
    const hide = await q1('SELECT before_id FROM conv_hidden WHERE conv_id=? AND user_id=?', cid, req.uid);
    const rows = await q(`${messageSelect} WHERE m.conv_id=? AND m.id<? AND m.id>? ORDER BY m.id DESC LIMIT 50`, cid, before, Number(hide?.before_id || 0));
    res.json(rows.reverse().map(messageView));
  }));

  await run('CREATE TABLE IF NOT EXISTS pins(conv_id INTEGER, message_id INTEGER, PRIMARY KEY(conv_id,message_id))');
  await run('CREATE TABLE IF NOT EXISTS noread(conv_id INTEGER, user_id INTEGER, PRIMARY KEY(conv_id,user_id))');
  const notifyConv = async (cid, type) => { for (const m of await q('SELECT user_id FROM members WHERE conv_id=?', cid)) sendUser(m.user_id, { type, conv: cid }); };

  app.get('/api/convs/:id/extra', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const pins = await q(`SELECT m.id, m.text, m.image, m.video FROM pins p JOIN messages m ON m.id=p.message_id WHERE p.conv_id=? AND COALESCE(m.recalled,0)=0 ORDER BY m.id DESC`, cid);
    const seen = await q(`SELECT user_id AS uid, last_read AS last FROM members WHERE conv_id=? AND user_id!=? AND user_id NOT IN (SELECT user_id FROM noread WHERE conv_id=?)`, cid, req.uid, cid);
    const off = await q1('SELECT 1 AS x FROM noread WHERE conv_id=? AND user_id=?', cid, req.uid);
    res.json({ pins, seen, readOff: !!off });
  }));
  app.post('/api/convs/:id/pin', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id), mid = Number(req.body.messageId);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    if (await q1('SELECT 1 AS x FROM pins WHERE conv_id=? AND message_id=?', cid, mid)) await run('DELETE FROM pins WHERE conv_id=? AND message_id=?', cid, mid);
    else await run('INSERT INTO pins VALUES(?,?)', cid, mid);
    await notifyConv(cid, 'extra'); res.json({ ok: true });
  }));
  app.put('/api/convs/:id/readoff', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    await run(req.body.off ? 'INSERT OR IGNORE INTO noread VALUES(?,?)' : 'DELETE FROM noread WHERE conv_id=? AND user_id=?', cid, req.uid);
    await notifyConv(cid, 'extra'); res.json({ ok: true });
  }));
  app.post('/api/convs/:id/read', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const latest = await q1('SELECT MAX(id) AS id FROM messages WHERE conv_id=?', cid);
    await run('UPDATE members SET last_read=? WHERE conv_id=? AND user_id=?', latest?.id || 0, cid, req.uid);
    await notifyConv(cid, 'extra'); res.json({ ok: true });
  }));

  globalThis.pushTo = pushTo;
  async function pushTo(uid, payload) {
    const subs = await q('SELECT * FROM push WHERE user_id=?', uid);
    for (const s of subs) {
      try {
        const sub = JSON.parse(s.sub);
        if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) { await run('DELETE FROM push WHERE endpoint=?', s.endpoint); continue; }
        await webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 3600 });
      } catch (e) { if ([404, 410].includes(e.statusCode)) await run('DELETE FROM push WHERE endpoint=?', s.endpoint); }
    }
  }

  app.post('/api/convs/:id/messages', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const text = String(req.body.text || '').trim().slice(0, 4000);
    const image = String(req.body.image || ''), video = String(req.body.video || ''), replyTo = Number(req.body.replyTo) || null;
    const validImage = /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp|gif)$/.test(image);
    const validVideo = /^\/uploads\/[a-f0-9]{32}\.(mp4|webm|mov)$/.test(video);
    if (!text && !validImage && !validVideo) return res.status(400).json({ error: 'Tin nhắn trống' });
    const r = await run('INSERT INTO messages(conv_id,sender_id,text,image,created,video,reply_to,recalled) VALUES(?,?,?,?,?,?,?,0)', cid, req.uid, text, validImage ? image : null, Date.now(), validVideo ? video : null, replyTo);
    const message = messageView(await q1(`${messageSelect} WHERE m.id=?`, Number(r.lastInsertRowid)));
    const conv = await q1('SELECT * FROM convs WHERE id=?', cid);
    const sender = await q1('SELECT * FROM users WHERE id=?', req.uid);
    for (const member of await q('SELECT user_id FROM members WHERE conv_id=?', cid)) {
      sendUser(member.user_id, { type: 'message', msg: message });
      if (!lobbyBots.has(cid) && Number(member.user_id) !== Number(req.uid) && Number(member.user_id) !== Number(BOT_ID)) {
        pushTo(member.user_id, { title: conv.type === 'group' ? `${sender.name} · ${conv.title}` : sender.name, body: text || (validImage ? '📷 Ảnh' : '🎬 Video'), conv: cid }).catch(() => {});
      }
    }
    res.json(message);
    handleBotMessage(cid, req.uid, text, conv).catch(() => {});
  }));

  app.post('/api/convs/:id/messages/:messageId/recall', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id), mid = Number(req.params.messageId);
    const original = await q1('SELECT * FROM messages WHERE id=? AND conv_id=?', mid, cid);
    if (!original || Number(original.sender_id) !== Number(req.uid)) return res.status(403).json({ error: 'Không có quyền' });
    await run("UPDATE messages SET recalled=1,text='',image=NULL,video=NULL WHERE id=? AND conv_id=? AND sender_id=?", mid, cid, req.uid);
    const message = messageView(await q1(`${messageSelect} WHERE m.id=?`, mid));
    for (const member of await q('SELECT user_id FROM members WHERE conv_id=?', cid)) sendUser(member.user_id, { type: 'recall', conv: cid, messageId: mid, msg: message });
    res.json(message);
  }));

  app.get('/api/vapid', (req, res) => res.json({ key: VAPID.publicKey }));
  app.post('/api/push', auth, asyncRoute(async (req, res) => {
    const sub = req.body.subscription;
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) return res.status(400).json({ error: 'Đăng ký thông báo không hợp lệ' });
    await run('INSERT OR REPLACE INTO push(endpoint,user_id,sub) VALUES(?,?,?)', sub.endpoint, req.uid, JSON.stringify(sub));
    res.json({ ok: true });
  }));
  app.get('/api/calls/ice', auth, (req, res) => {
    const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
    if (process.env.TURN_URL && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
      iceServers.push({ urls: process.env.TURN_URL.split(',').map(x => x.trim()), username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL });
    }
    res.json({ iceServers, turnConfigured: iceServers.length > 1 });
  });

  wss.on('connection', async (ws, req) => {
    try {
      const token = new URL(req.url, 'http://localhost').searchParams.get('token');
      const session = token && await q1('SELECT user_id FROM sessions WHERE hash=?', sha(token));
      if (!session) return ws.close(4401);
      const uid = session.user_id;
      if (!clients.has(uid)) clients.set(uid, new Set());
      clients.get(uid).add(ws);
      ws.isAlive = true;
      ws.on('pong', () => { ws.isAlive = true; });
      ws.on('message', async data => {
        try {
          const msg = JSON.parse(data);
          if (msg.type === 'typing') {
            const cid = Number(msg.conv);
            if (!(await isMember(cid, uid))) return;
            for (const p of await q('SELECT user_id FROM members WHERE conv_id=? AND user_id!=?', cid, uid)) sendUser(p.user_id, { type: 'typing', conv: cid, user: uid });
            return;
          }
          const allowed = ['call-offer','call-answer','call-ice','call-end','call-reject','call-busy'];
          if (!allowed.includes(msg.type)) return;
          const cid = Number(msg.conv);
          if (!Number.isSafeInteger(cid) || !(await isMember(cid, uid))) return;
          const peers = await q('SELECT user_id FROM members WHERE conv_id=? AND user_id!=?', cid, uid);
          if (peers.length !== 1) return;
          const payload = { type: msg.type, conv: cid, from: uid, mode: msg.mode === 'video' ? 'video' : 'audio' };
          if (typeof msg.sdp === 'string') payload.sdp = msg.sdp.slice(0, 200000);
          if (msg.candidate && typeof msg.candidate === 'object') payload.candidate = msg.candidate;
          peers.forEach(p => sendUser(p.user_id, payload));
        } catch (err) { console.error('WS msg error:', err); }
      });
      ws.on('close', () => {
        clients.get(uid)?.delete(ws);
        if (clients.get(uid)?.size === 0) clients.delete(uid);
      });
    } catch { ws.close(); }
  });

  setInterval(() => checkReminders().catch(() => {}), 15000);
  checkReminders().catch(() => {});
  setInterval(() => settleFootballBets().catch(() => {}), 60000);
  setInterval(() => wss.clients.forEach(ws => { if (!ws.isAlive) return ws.terminate(); ws.isAlive = false; ws.ping(); }), 30000);

  server.listen(PORT, () => {
    console.log(`Trò chuyện đang chạy tại cổng ${PORT}`);
    console.log(`${BOT_NAME} đã sẵn sàng.`);
  });
}

main().catch(err => { console.error('Không thể khởi động máy chủ:', err); process.exit(1); });
