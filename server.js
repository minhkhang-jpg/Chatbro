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
const LOCK_BEFORE_MS = 15 * 60 * 1000; // Khóa cược trước giờ đá 15 phút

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

const q = async (sql, ...args) =>
  plain(await db.execute({ sql, args }));

const q1 = async (sql, ...args) =>
  (await q(sql, ...args))[0];

const run = async (sql, ...args) =>
  db.execute({ sql, args });

const sha = s =>
  crypto.createHash('sha256').update(s).digest('hex');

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
// Sảnh chung: mỗi sảnh một nhóm và một bot riêng
const LOBBIES = {
  taixiu: ['Tài Xỉu', 'Bot Xúc Xắc', 'Gõ /tiuxai để mở ván, rồi /t số_xu hoặc /x số_xu. Cần người chơi ở cả hai cửa.'],
  baucua: ['Bầu Cua Tôm Cá', 'Bot Bầu Cua', 'Gõ /baucua con số_xu. Ví dụ: /baucua cua 10000'],
  bongda: ['Bóng Đá', 'Bot Bình Luận', 'Gõ /bongda để xem trận, rồi /cuoc mã_trận đội số_xu']
};
const lobbyBots = new Map(); // conv id -> bot id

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
const yappingJobs = new Map(); // convId -> { userId, userName, timer, content }
const BOT_NAME = 'MinhKhang-ChatBot';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users(
    id INTEGER PRIMARY KEY,
    phone TEXT UNIQUE,
    name TEXT,
    created INTEGER,
    pass TEXT,
    email TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS sessions(
    hash TEXT PRIMARY KEY,
    user_id INTEGER,
    created INTEGER
  )`,

  `CREATE TABLE IF NOT EXISTS convs(
    id INTEGER PRIMARY KEY,
    type TEXT,
    title TEXT,
    dm_key TEXT UNIQUE,
    created_by INTEGER,
    created INTEGER
  )`,

  `CREATE TABLE IF NOT EXISTS members(
    conv_id INTEGER,
    user_id INTEGER,
    last_read INTEGER DEFAULT 0,
    PRIMARY KEY(conv_id,user_id)
  )`,

  `CREATE TABLE IF NOT EXISTS messages(
    id INTEGER PRIMARY KEY,
    conv_id INTEGER,
    sender_id INTEGER,
    text TEXT,
    image TEXT,
    created INTEGER
  )`,

  `CREATE TABLE IF NOT EXISTS push(
    endpoint TEXT PRIMARY KEY,
    user_id INTEGER,
    sub TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS uploads(
    name TEXT PRIMARY KEY,
    type TEXT,
    data BLOB,
    created INTEGER
  )`,

  `CREATE TABLE IF NOT EXISTS kv(
    k TEXT PRIMARY KEY,
    v TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS resets(
    phone TEXT PRIMARY KEY,
    hash TEXT,
    exp INTEGER,
    tries INTEGER DEFAULT 0,
    sent INTEGER
  )`,

  `CREATE TABLE IF NOT EXISTS conv_nicknames(
    conv_id INTEGER,
    owner_id INTEGER,
    setter_id INTEGER,
    nickname TEXT,
    PRIMARY KEY(conv_id,owner_id,setter_id)
  )`,

  `CREATE TABLE IF NOT EXISTS user_notes(
    user_id INTEGER PRIMARY KEY,
    note TEXT,
    updated INTEGER,
    expires INTEGER
  )`,

  `CREATE TABLE IF NOT EXISTS conv_settings(
    conv_id INTEGER,
    user_id INTEGER,
    bg_color TEXT,
    bg_image TEXT,
    PRIMARY KEY(conv_id,user_id)
  )`,

  `CREATE TABLE IF NOT EXISTS bot_rules(
    conv_id INTEGER PRIMARY KEY,
    rules TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS bot_bad_words(
    conv_id INTEGER,
    word TEXT,
    PRIMARY KEY(conv_id,word)
  )`,

  `CREATE TABLE IF NOT EXISTS bot_violations(
    conv_id INTEGER,
    user_id INTEGER,
    count INTEGER DEFAULT 0,
    PRIMARY KEY(conv_id,user_id)
  )`,

  `CREATE TABLE IF NOT EXISTS bot_reminders(
    id INTEGER PRIMARY KEY,
    conv_id INTEGER,
    user_id INTEGER,
    due INTEGER,
    content TEXT,
    done INTEGER DEFAULT 0
  )`,

  `CREATE TABLE IF NOT EXISTS bot_polls(
    id INTEGER PRIMARY KEY,
    conv_id INTEGER,
    creator_id INTEGER,
    question TEXT,
    options TEXT,
    created INTEGER,
    expires INTEGER
  )`,

  `CREATE TABLE IF NOT EXISTS bot_votes(
    poll_id INTEGER,
    user_id INTEGER,
    option_index INTEGER,
    PRIMARY KEY(poll_id,user_id)
  )`,

  `CREATE TABLE IF NOT EXISTS football_bets(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conv_id INTEGER,
    user_id INTEGER,
    match_id TEXT,
    match_label TEXT,
    home_team TEXT,
    away_team TEXT,
    kickoff INTEGER,
    team TEXT,
    amount INTEGER,
    status TEXT DEFAULT 'pending',
    payout INTEGER DEFAULT 0,
    created INTEGER
  )`
];

async function isMember(conv, user) {
  return !!(await q1(
    'SELECT 1 FROM members WHERE conv_id=? AND user_id=?',
    conv,
    user
  ));
}

function sendUser(uid, payload) {
  (clients.get(uid) || []).forEach(ws => {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  });
}

function publicUser(user) {
  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    avatar: user.avatar || null
  };
}

function auth(req, res, next) {
  const token = (req.get('Authorization') || '')
    .replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ error: 'Chưa đăng nhập' });
  }

  q1(
    'SELECT user_id FROM sessions WHERE hash=?',
    sha(token)
  ).then(session => {
    if (!session) {
      return res.status(401).json({ error: 'Phiên đăng nhập hết hạn' });
    }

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

    if (!res.headersSent) {
      res.status(500).json({ error: 'Lỗi máy chủ' });
    }
  });
};

// Tạo DM riêng giữa người dùng và bot.
async function ensureBotDM(userId) {
  if (!BOT_ID || Number(userId) === Number(BOT_ID)) return;

  const key = [Number(userId), Number(BOT_ID)]
    .sort((a, b) => a - b)
    .join('-');

  let conv = await q1(
    'SELECT id FROM convs WHERE dm_key=?',
    key
  );

  if (!conv) {
    await run(
      `INSERT OR IGNORE INTO convs
       (type,dm_key,created_by,created)
       VALUES('dm',?,?,?)`,
      key,
      BOT_ID,
      Date.now()
    );

    conv = await q1(
      'SELECT id FROM convs WHERE dm_key=?',
      key
    );
  }

  if (!conv) return;

  await run(
    'INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)',
    conv.id,
    userId
  );

  await run(
    'INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)',
    conv.id,
    BOT_ID
  );
}

// Khởi tạo bot và giữ nguyên ID bot cũ.
async function setupBot() {
  const saved = await q1(
    "SELECT v FROM kv WHERE k='bot_user_id'"
  );

  if (saved) {
    const existing = await q1(
      'SELECT id FROM users WHERE id=?',
      Number(saved.v)
    );

    if (existing) BOT_ID = Number(existing.id);
  }

  if (!BOT_ID) {
    const existing = await q1(
      `SELECT id FROM users
       WHERE phone IS NULL
       AND name IN ('Trợ lý AI','MinhKhang-ChatBot')
       ORDER BY id LIMIT 1`
    );

    if (existing) {
      BOT_ID = Number(existing.id);
    } else {
      const result = await run(
        `INSERT INTO users(phone,name,created,pass,email)
         VALUES(NULL,?,?,NULL,NULL)`,
        BOT_NAME,
        Date.now()
      );

      BOT_ID = Number(result.lastInsertRowid);
    }

    await run(
      "INSERT OR REPLACE INTO kv(k,v) VALUES('bot_user_id',?)",
      String(BOT_ID)
    );
  }

  await run(
    'UPDATE users SET name=? WHERE id=?',
    BOT_NAME,
    BOT_ID
  );

  await run(`CREATE TABLE IF NOT EXISTS wallets(
    user_id INTEGER PRIMARY KEY, balance INTEGER NOT NULL)`);

  // Nâng các ví cũ còn ở mức mặc định 10.000 lên 1.000.000 Mikacoin
  await run(
    'UPDATE wallets SET balance=? WHERE balance=10000',
    INITIAL_BALANCE
  );

  const bank = await q1("SELECT v FROM kv WHERE k='bank_user_id'");
  if (bank) BANK_ID = Number(bank.v);
  else {
    const made = await run(
      `INSERT INTO users(phone,name,created,pass,email)
       VALUES(NULL,?,?,NULL,NULL)`, BANK_NAME, Date.now());
    BANK_ID = Number(made.lastInsertRowid);
    await run("INSERT OR REPLACE INTO kv(k,v) VALUES('bank_user_id',?)", String(BANK_ID));
  }

  await run('UPDATE users SET name=? WHERE id=?', BANK_NAME, BANK_ID);

  const groups = await q(
    "SELECT id FROM convs WHERE type='group'"
  );

  for (const g of groups) {
    await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', g.id, BANK_ID);
  }

  for (const group of groups) {
    await run(
      'INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)',
      group.id,
      BOT_ID
    );
  }

  const users = await q(
    'SELECT id FROM users WHERE id!=?',
    BOT_ID
  );

  for (const user of users) {
    await ensureBotDM(user.id);
  }

  await initLobbies();
  console.log(`[BOT] Đã khởi tạo ${BOT_NAME}, ID: ${BOT_ID}`);
}

// Bộ từ mặc định dùng để nhắc nhở lịch sự.
const BAD_WORDS = [
  'đồ ngu',
  'thằng ngu',
  'con ngu',
  'óc chó',
  'đồ chó',
  'con chó',
  'chó chết',
  'đồ khốn',
  'đồ mất dạy',
  'đồ vô học',
  'đm',
  'đmm',
  'đcm',
  'vcl',
  'vl',
  'địt',
  'lồn',
  'cặc',
  'đĩ'
];

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesWord(text, word) {
  const normalizedText = normalizeText(text);
  const normalizedWord = normalizeText(word);

  if (!normalizedWord) return false;

  const pattern = escapeRegex(normalizedWord)
    .replace(/\s+/g, '\\s+');

  return new RegExp(
    `(^|[^a-z0-9])${pattern}($|[^a-z0-9])`,
    'i'
  ).test(normalizedText);
}

async function findBadWord(cid, text) {
  for (const word of BAD_WORDS) {
    if (matchesWord(text, word)) return word;
  }

  const custom = await q(
    'SELECT word FROM bot_bad_words WHERE conv_id=?',
    cid
  );

  for (const item of custom) {
    if (matchesWord(text, item.word)) return item.word;
  }

  return null;
}

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh'
  });
}

function formatKickoffVN(ts) {
  return new Date(ts).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit'
  });
}

function todayVN() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function isUpcomingMatch(m, now = Date.now()) {
  const status = String(m?.status || '').toUpperCase();
  if (FINISHED_OR_STARTED_STATUSES.has(status)) return false;
  if (!Number.isFinite(m?.kickoff)) return false;
  return m.kickoff > now;
}

const QUOTES = [
  'Thành công bắt đầu từ những việc nhỏ được làm đều đặn.',
  'Không cần hoàn hảo, chỉ cần tiến bộ hơn hôm qua.',
  'Tôn trọng người khác cũng là tôn trọng chính mình.',
  'Kiên trì là cách biến mục tiêu thành kết quả.',
  'Một lời nói tử tế có thể làm ngày của ai đó tốt hơn.'
];

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

async function isGroupAdmin(cid, uid) {
  const conv = await q1(
    'SELECT created_by FROM convs WHERE id=? AND type=?',
    cid,
    'group'
  );

  if (!conv) return false;
  if (Number(conv.created_by) === Number(uid)) return true;
  return !!(await q1('SELECT 1 AS x FROM conv_admins WHERE conv_id=? AND user_id=?', cid, uid));
}

async function getGroupRules(cid) {
  const row = await q1(
    'SELECT rules FROM bot_rules WHERE conv_id=?',
    cid
  );

  return row?.rules || 'Chưa thiết lập nội quy cho nhóm.';
}

async function getPollText(pollId) {
  const poll = await q1(
    'SELECT * FROM bot_polls WHERE id=?',
    pollId
  );

  if (!poll) return 'Không tìm thấy bình chọn.';

  const options = JSON.parse(poll.options);
  const votes = await q(
    `SELECT option_index,COUNT(*) AS total
     FROM bot_votes WHERE poll_id=?
     GROUP BY option_index`,
    pollId
  );

  const totals = {};
  let sum = 0;

  for (const vote of votes) {
    totals[vote.option_index] = Number(vote.total);
    sum += Number(vote.total);
  }

  let output = `📊 ${poll.question}\nMã bình chọn: ${poll.id}\n\n`;

  options.forEach((option, index) => {
    output += `${index + 1}. ${option} — ${totals[index] || 0} phiếu\n`;
  });

  output += `\nTổng số lượt bình chọn: ${sum}`;
  output += `\nDùng /vote ${poll.id} số_thứ_tự để bình chọn.`;

  if (poll.expires && poll.expires <= Date.now()) {
    output += '\nBình chọn đã kết thúc.';
  }

  return output;
}

// Trận bóng THẬT từ football-data.org, lưu trong bảng kv để server ngủ dậy vẫn còn.
// Không bao giờ tạo trận giả khi lỗi.
let matchCache = null; // { fetchedAt, list }
let matchRetryAt = 0;
let matchLoading = null;
const STATUS_MAP = {
  SCHEDULED: 'NS', TIMED: 'NS', IN_PLAY: 'LIVE', PAUSED: 'HT', FINISHED: 'FT',
  AWARDED: 'FT', SUSPENDED: 'SUSP', POSTPONED: 'ABD', CANCELLED: 'ABD'
};

async function fetchMatches() {
  const day = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const res = await fetch(
    `https://api.football-data.org/v4/matches?dateFrom=${day(-3)}&dateTo=${day(7)}`,
    { headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY }, signal: AbortSignal.timeout(10000) }
  );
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
  // Đang có trận: 2 phút lấy lại một lần, bình thường 10 phút
  const live = matchCache.list.some(m => m.status !== 'FT' && m.status !== 'ABD' &&
    m.kickoff < now && now - m.kickoff < 4 * 3600000);
  const ttl = live ? 120000 : 600000;
  if (!process.env.FOOTBALL_DATA_API_KEY || now - matchCache.fetchedAt < ttl || now < matchRetryAt) {
    return matchCache.list;
  }
  if (!matchLoading) {
    matchLoading = (async () => {
      try {
        matchCache = { fetchedAt: Date.now(), list: await fetchMatches() };
        await run("INSERT OR REPLACE INTO kv(k,v) VALUES('football_cache',?)", JSON.stringify(matchCache));
      } catch (err) {
        matchRetryAt = Date.now() + 60000;
        console.error('[FOOTBALL API]', err.message);
      } finally {
        matchLoading = null;
      }
    })();
  }
  await matchLoading;
  return matchCache.list;
}

// Hoàn xu vé thuộc trận giả cũ (M1, M2, M3) hoặc trận quá 3 ngày không có kết quả
async function refundDeadBets(byId) {
  const bets = await q("SELECT * FROM football_bets WHERE status='pending'");
  for (const bet of bets) {
    const match = byId.get(String(bet.match_id));
    const fake = /^M\d{1,2}$/.test(bet.match_id);
    const stale = Date.now() - Number(bet.kickoff) > 3 * 86400000 && match?.status !== 'FT';
    if (!fake && !stale) continue;
    await addCoins(bet.user_id, Number(bet.amount));
    await run("UPDATE football_bets SET status='refund', payout=? WHERE id=?", Number(bet.amount), bet.id);
    await botSend(bet.conv_id,
      `↩️ Hoàn ${Number(bet.amount).toLocaleString('vi-VN')} ${CURRENCY}: vé "${bet.match_label}" không có kết quả thật.`, BANK_ID);
  }
}

async function botSend(cid, text, from = BOT_ID, image = null) {
  let content = String(text || '').trim().slice(0, 4000);

  if (!content || !BOT_ID) return;
  if (from === BANK_ID && lobbyBots.has(Number(cid))) from = lobbyBots.get(Number(cid));

  // Trong chat 1-1 giữa hai người, đánh dấu rõ tin của bot.
  const target = await q1('SELECT type FROM convs WHERE id=?', cid);
  if (target?.type === 'dm' && !(await isMember(cid, BOT_ID))) {
    content = (from === BANK_ID ? `🏦 ${BANK_NAME}: ` : '🤖 ') + content;
  }

  const result = await run(
    `INSERT INTO messages
     (conv_id,sender_id,text,image,created,video,reply_to,recalled)
     VALUES(?,?,?,?,?,NULL,NULL,0)`,
    cid,
    from,
    content,
    image,
    Date.now()
  );

  const id = Number(result.lastInsertRowid);

  const row = await q1(
    `${messageSelect} WHERE m.id=?`,
    id
  );

  const message = messageView(row);

  const conv = await q1(
    'SELECT * FROM convs WHERE id=?',
    cid
  );

  if (!conv) return;

  const members = await q(
    'SELECT user_id FROM members WHERE conv_id=?',
    cid
  );

  for (const member of members) {
    sendUser(member.user_id, {
      type: 'message',
      msg: message
    });

    if (!lobbyBots.has(Number(cid)) && Number(member.user_id) !== Number(BOT_ID)) {
      globalThis.pushTo?.(member.user_id, {
        title: from === BANK_ID ? BANK_NAME : BOT_NAME,
        body: content.slice(0, 120),
        conv: cid
      }).catch(err => console.error('[BOT PUSH]', err));
    }
  }
}

// Ảnh bill cho giao dịch xu ảo (SVG do máy chủ tạo).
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
    `<rect width="360" height="520" rx="22" fill="#fff"/>` +
    `<path d="M0 22Q0 0 22 0H338Q360 0 360 22V76H0Z" fill="#0a0c18"/>` +
    `<text x="180" y="47" text-anchor="middle" fill="#fff" font-size="22" font-weight="800">${esc(BANK_NAME)}</text>` +
    `<circle cx="180" cy="112" r="22" fill="${color}"/><path d="M169 112l8 8 15-16" stroke="#fff" stroke-width="5" fill="none"/>` +
    `<text x="180" y="161" text-anchor="middle" font-size="16" font-weight="600">${esc(title)}</text>` +
    `<text x="180" y="201" text-anchor="middle" fill="${color}" font-size="30" font-weight="800">${esc(money)}</text>` +
    `<path d="M24 220H336" stroke="#d8dbe4" stroke-dasharray="5 5"/>` + rows +
    `<text x="180" y="496" text-anchor="middle" fill="#7a8090" font-size="12">Xu ảo trong MikaChat, không có giá trị tiền thật</text></svg>`;
  return botSend(cid, `🧾 ${title}: ${money}`, BANK_ID,
    'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'));
}

// Đoạn chat 1-1 giữa hai người dùng (không có bot) để gửi bill cho đối phương.
async function userDmConv(uidA, uidB) {
  const key = [Number(uidA), Number(uidB)].sort((a, b) => a - b).join('-');
  await run(
    `INSERT OR IGNORE INTO convs(type,dm_key,created_by,created) VALUES('dm',?,?,?)`,
    key, Number(uidA), Date.now()
  );
  const conv = await q1('SELECT id FROM convs WHERE dm_key=?', key);
  for (const u of [uidA, uidB]) {
    await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', conv.id, Number(u));
  }
  return Number(conv.id);
}

// Gửi bill cho người nhận trong đoạn chat riêng của hai người.
async function sendTransferBill(fromId, toId, amount, note = '') {
  try {
    const from = await q1('SELECT name FROM users WHERE id=?', fromId);
    const to = await q1('SELECT name FROM users WHERE id=?', toId);
    const dm = await userDmConv(fromId, toId);
    await sendBill(dm, {
      title: 'Nhận xu',
      amount,
      sign: '+',
      from: from?.name || 'Người dùng',
      to: to?.name || 'Người dùng',
      note: String(note || '').trim().slice(0, 60) || `${from?.name || 'Người dùng'} chuyển xu`
    });
  } catch (err) {
    console.error('[TRANSFER BILL]', err);
  }
}

// Mikacoin ảo: chỉ để chơi trong ứng dụng, không nạp và không đổi ra tiền thật.
async function balanceOf(uid) {
  await run('INSERT OR IGNORE INTO wallets(user_id,balance) VALUES(?,?)', uid, INITIAL_BALANCE);
  const row = await q1('SELECT balance FROM wallets WHERE user_id=?', uid);
  return Number(row.balance);
}

async function takeCoins(uid, amount) {
  const r = await run(
    'UPDATE wallets SET balance=balance-? WHERE user_id=? AND balance>=?',
    amount, uid, amount);
  return Number(r.rowsAffected) === 1;
}

const addCoins = (uid, amount) =>
  run('UPDATE wallets SET balance=balance+? WHERE user_id=?', amount, uid);

// Tự động đối soát vé cược bóng đá khi trận có kết quả FT/AET/PEN
let settling = false;
async function settleFootballBets() {
  if (settling) return; // tránh cộng xu hai lần
  settling = true;
  try {
    await settlePendingBets();
  } finally {
    settling = false;
  }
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
    if (!match) continue;
    if (!['FT', 'AET', 'PEN'].includes(match.status)) continue;
    if (match.homeGoals === null || match.awayGoals === null) continue;

    if (!grouped.has(bet.match_id)) grouped.set(bet.match_id, { match, bets: [] });
    grouped.get(bet.match_id).bets.push(bet);
  }

  for (const [, { match, bets }] of grouped) {
    const homeNorm = normalizeText(match.home);
    const awayNorm = normalizeText(match.away);
    const isDraw = match.homeGoals === match.awayGoals;
    const winnerNorm = match.homeGoals > match.awayGoals ? homeNorm : awayNorm;

    const linesByConv = new Map();

    for (const bet of bets) {
      const pickNorm = normalizeText(bet.team);
      let status = 'lost';
      let payout = 0;
      let note = `Thua -${Number(bet.amount).toLocaleString('vi-VN')} ${CURRENCY}`;

      if (isDraw && (pickNorm === 'hoa' || pickNorm === 'draw')) {
        status = 'refund';
        payout = Number(bet.amount);
        note = `Hòa — hoàn ${payout.toLocaleString('vi-VN')} ${CURRENCY}`;
      } else if (!isDraw && (pickNorm === winnerNorm || winnerNorm.includes(pickNorm) || pickNorm.includes(winnerNorm))) {
        status = 'won';
        payout = Math.round(Number(bet.amount) * 1.9);
        note = `Thắng +${payout.toLocaleString('vi-VN')} ${CURRENCY}`;
      } else if (isDraw) {
        status = 'refund';
        payout = Number(bet.amount);
        note = `Tỉ số hòa — hoàn ${payout.toLocaleString('vi-VN')} ${CURRENCY}`;
      }

      if (payout > 0) {
        await addCoins(bet.user_id, payout);
        const who = await q1('SELECT name FROM users WHERE id=?', bet.user_id);
        await sendBill(bet.conv_id, { title: status === 'won' ? 'Cộng xu thắng cược' : 'Hoàn xu', amount: payout, sign: '+', from: BANK_NAME, to: who?.name || 'Người chơi', note: `Trận ${match.id}` });
      }
      await run(
        'UPDATE football_bets SET status=?, payout=? WHERE id=?',
        status, payout, bet.id
      );

      const u = await q1('SELECT name FROM users WHERE id=?', bet.user_id);
      const bal = await balanceOf(bet.user_id);
      const line = `• ${u?.name || `ID ${bet.user_id}`} (chọn ${bet.team}): ${note} | Số dư: ${bal.toLocaleString('vi-VN')} ${CURRENCY}`;

      if (!linesByConv.has(bet.conv_id)) linesByConv.set(bet.conv_id, []);
      linesByConv.get(bet.conv_id).push(line);
    }

    for (const [cid, lines] of linesByConv) {
      await botSend(
        cid,
        `🏁 ${BANK_NAME} — Kết quả trận [${match.id}] ${match.home} ${match.homeGoals} - ${match.awayGoals} ${match.away} (${match.status})\n` +
        lines.join('\n'),
        BANK_ID
      );
    }
  }
}

async function bankCommand(cid, uid, name, command, args) {
  const say = text => botSend(cid, text, BANK_ID);
  const balance = await balanceOf(uid);

  if (command === 'sodu') {
    const me = await q1('SELECT phone FROM users WHERE id=?', uid);
    return say(
      `🏦 ${BANK_NAME}\n${name}\nSố tài khoản: ${lobbyBots.has(Number(cid)) ? 'ẩn' : me?.phone || 'N/A'}\nSố dư: ${balance.toLocaleString('vi-VN')} ${CURRENCY}`
    );
  }

  if (command === 'ck') {
    const m = args.match(/^(\+?\d{9,15})\s+(\d{1,12})$/);
    if (!m || Number(m[2]) < 1) return say(`Cú pháp: /ck số_điện_thoại số_tiền`);
    const found = await q('SELECT id,name FROM users WHERE phone LIKE ?', '%' + m[1].slice(-9));
    if (found.length !== 1) return say('Không tìm thấy tài khoản này.');
    const to = Number(found[0].id);
    const amount = Number(m[2]);
    if (to === uid) return say('Không thể chuyển cho chính mình.');
    await balanceOf(to);
    if (!(await takeCoins(uid, amount))) return say(`Số dư không đủ (còn ${balance.toLocaleString('vi-VN')} ${CURRENCY}).`);
    await addCoins(to, amount);
    await sendTransferBill(uid, to, amount);
    return sendBill(cid, { title: 'Chuyển xu thành công', amount, sign: '', from: name, to: found[0].name, note: `${name} chuyển xu` });
  }

  if (command === 'baucua') {
    const faces = ['Bầu', 'Cua', 'Tôm', 'Cá', 'Gà', 'Nai'];
    const m = args.match(/^(\S+)\s+(\d{1,12})$/);
    const pick = m && faces.find(f => normalizeText(f) === normalizeText(m[1]));
    const amount = Number(m?.[2]);
    if (!pick || amount < 1) return say('Cú pháp: /baucua con số_xu (bầu, cua, tôm, cá, gà, nai)');
    if (!(await takeCoins(uid, amount))) return say(`Số dư không đủ (còn ${balance.toLocaleString('vi-VN')} ${CURRENCY}).`);
    const roll = [0, 1, 2].map(() => faces[require('crypto').randomInt(6)]);
    const hits = roll.filter(f => f === pick).length;
    if (hits) await addCoins(uid, amount * (hits + 1));
    const change = hits ? amount * hits : -amount;
    return say(`🎲 ${roll.join(' – ')}\n${name} chọn ${pick}: ${change > 0 ? '+' : ''}${change.toLocaleString('vi-VN')} ${CURRENCY}\nSố dư: ${(await balanceOf(uid)).toLocaleString('vi-VN')}`);
  }

  if (command === 'bongda') {
    const now = Date.now();
    if (!process.env.FOOTBALL_DATA_API_KEY) {
      return say('⚽ Chưa cấu hình FOOTBALL_DATA_API_KEY nên chưa lấy được trận thật.');
    }
    const allMatches = await getUpcomingFootballMatches();
    const matches = allMatches.filter(m => isUpcomingMatch(m, now)).slice(0, 15);

    if (!matches.length) {
      return say(`⚽ ${BANK_NAME} — Chưa có trận nào sắp đá trong 7 ngày tới.`);
    }

    const lines = matches.map(m => {
      const locked = (m.kickoff - now) <= LOCK_BEFORE_MS;
      const lockTag = locked ? '🔒 Đã khóa cược (<15p)' : '🟢 Mở cược';
      return `• [${m.id}] ${formatKickoffVN(m.kickoff)} | ${m.country} - ${m.league}\n  ${m.home} vs ${m.away} — ${lockTag}`;
    });

    return say(
      `⚽ ${BANK_NAME} — Trận bóng sắp diễn ra (khóa trước giờ đá 15 phút)\n` +
      lines.join('\n') +
      `\n\nĐặt cược: /cuoc mã_trận tên_đội số_tiền`
    );
  }

  if (command === 'cuoc') {
    const m = args.match(/^(\S+)\s+(.+?)\s+(\d{1,12})$/);
    if (!m) return say('Cú pháp: /cuoc mã_trận tên_đội số_tiền (VD: /cuoc M1 Arsenal 50000)');
    const matchId = m[1];
    const team = m[2].trim();
    const amount = Number(m[3]);
    if (!Number.isSafeInteger(amount) || amount < 1) return say(`Số ${CURRENCY} đặt cược không hợp lệ.`);

    const matches = await getUpcomingFootballMatches();
    const target = matches.find(x => x.id.toLowerCase() === matchId.toLowerCase());
    if (!target) return say(`Không tìm thấy trận "${matchId}". Gõ /bongda để xem danh sách trận sắp diễn ra.`);

    const timeLeft = target.kickoff - Date.now();
    if (!isUpcomingMatch(target, Date.now()) || timeLeft <= 0) {
      return say(`⛔ Trận [${target.id}] ${target.home} vs ${target.away} đã bắt đầu/kết thúc, không thể đặt cược.`);
    }
    if (timeLeft <= LOCK_BEFORE_MS) {
      return say(`🔒 Đã khóa cược! Trận [${target.id}] chỉ còn ${Math.max(0, Math.ceil(timeLeft / 60000))} phút nữa là đá (khóa trước 15 phút).`);
    }

    if (!(await takeCoins(uid, amount))) {
      return say(`Số dư không đủ (còn ${balance.toLocaleString('vi-VN')} ${CURRENCY}).`);
    }

    const label = `${target.home} vs ${target.away} (${target.country})`;
    await run(
      `INSERT INTO football_bets(conv_id,user_id,match_id,match_label,home_team,away_team,kickoff,team,amount,status,created)
       VALUES(?,?,?,?,?,?,?,?,?,'pending',?)`,
      cid, uid, target.id, label, target.home, target.away, target.kickoff, team.slice(0, 80), amount, Date.now()
    );
    await sendBill(cid, { title: 'Trừ xu đặt cược', amount, sign: '-', from: name, to: BANK_NAME, note: `Trận ${target.id}: ${team}` });
    const left = await balanceOf(uid);
    return say(
      `🎟️ ${BANK_NAME} — Ghi vé cược thành công\n` +
      `Người đặt: ${name}\nTrận: [${target.id}] ${label} (${formatKickoffVN(target.kickoff)})\n` +
      `Đội chọn: ${team}\nTiền cược: ${amount.toLocaleString('vi-VN')} ${CURRENCY}\n` +
      `Số dư còn lại: ${left.toLocaleString('vi-VN')} ${CURRENCY}`
    );
  }

  if (command === 'tiuxai') {
    if (rounds.has(cid)) return say(`Đang có một ván, hãy đặt /t số_tiền hoặc /x số_tiền.`);
    const bets = new Map();
    rounds.set(cid, bets);
    await say(`🎲 ${BANK_NAME}: Mở ván mới! Gõ /t số_tiền hoặc /x số_tiền trong 30 giây.`);
    setTimeout(async () => {
      try {
        rounds.delete(cid);
        const result = Math.random() < 0.5 ? 'T' : 'X';
        const lines = [];
        const valid = [];
        for (const [id, bet] of bets) {
          if ((await balanceOf(id)) >= bet.amount) valid.push({ id, ...bet });
          else lines.push(`${bet.name}: không đủ ${CURRENCY}, hủy cược`);
        }
        const winners = valid.filter(v => v.side === result);
        const losers = valid.filter(v => v.side !== result);
        const sum = list => list.reduce((n, v) => n + v.amount, 0);

        const split = (list, total) => {
          const all = sum(list);
          const parts = list.map(v => Math.floor(v.amount * total / all));
          let left = total - parts.reduce((n, p) => n + p, 0);
          return parts.map(p => (left-- > 0 ? p + 1 : p));
        };

        const bills = [];
        const matched = Math.min(sum(winners), sum(losers));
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
      } catch (err) {
        console.error('[TIUXAI]', err);
      }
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
  clearInterval(job.timer);
  yappingJobs.delete(cid);
  return job;
}

async function handleCommand(cid, senderId, content, conv) {
  const match = content.match(/^\/([a-zA-Z]+)(?:\s+([\s\S]*))?$/);
  if (!match) return false;

  const command = match[1].toLowerCase();
  const args = (match[2] || '').trim();

  const user = await q1(
    'SELECT id,name FROM users WHERE id=?',
    senderId
  );

  const reply = text => botSend(cid, text);

  switch (command) {
    case 'yapping': {
      const parsed = args.replace(/^-\s*/, '').trim();
      if (!parsed) {
        await reply('Cú pháp: /yapping - nội dung');
        return true;
      }
      if (yappingJobs.has(cid)) {
        const cur = yappingJobs.get(cid);
        await reply(`Đang có phiên yapping do ${cur.userName} bật. Gõ /stopyapping để dừng.`);
        return true;
      }
      const userName = user?.name || 'Bạn';
      const timer = setInterval(() => {
        botSend(cid, parsed).catch(err => console.error('[YAPPING]', err));
      }, 1800);
      yappingJobs.set(cid, { userId: Number(senderId), userName, timer, content: parsed });
      await reply(`🗣️ Đã bật yapping bởi ${userName}. Gõ /stopyapping để dừng.`);
      return true;
    }

    case 'stopyapping': {
      const job = yappingJobs.get(cid);
      if (!job) {
        await reply('Hiện không có phiên yapping nào đang chạy.');
        return true;
      }
      if (Number(job.userId) !== Number(senderId)) {
        await reply(`Chỉ người ra lệnh (${job.userName}) mới được dùng /stopyapping.`);
        return true;
      }
      stopYapping(cid);
      await reply('🛑 Đã dừng yapping.');
      return true;
    }

    case 'helpmika':
      await botSend(cid,
        `DANH SÁCH LỆNH — ${BANK_NAME} (${CURRENCY})\n` +
        '/sodu — Xem số dư\n' +
        `/ck số_điện_thoại số_tiền — Chuyển ${CURRENCY}\n` +
        '/bongda — Xem trận bóng sắp diễn ra (các giải lớn)\n' +
        '/cuoc mã_trận tên_đội số_tiền — Đặt cược (khóa trước 15p)\n' +
        '/tiuxai — Mở ván 30 giây\n' +
        '/t số_tiền — Chọn T\n' +
        '/x số_tiền — Chọn X', BANK_ID);
      return true;

    case 'sodu':
    case 'ck':
    case 'bongda':
    case 'cuoc':
    case 'tiuxai':
    case 't':
    case 'x':
    case 'baucua':
      await bankCommand(cid, Number(senderId), user?.name || 'Bạn', command, args);
      return true;

    case 'help':
      await reply(
        `🤖 ${BOT_NAME}\n\n` +
        'DANH SÁCH LỆNH\n' +
        '/help — Xem hướng dẫn\n' +
        '/helpmika — Xem lệnh nhà cái\n' +
        '/time — Xem giờ hiện tại\n' +
        '/date — Xem ngày hôm nay\n' +
        '/me — Thông tin tài khoản\n' +
        '/members — Danh sách thành viên\n' +
        '/count — Tổng số tin nhắn\n' +
        '/rules — Xem nội quy nhóm\n' +
        '/setrules nội dung — Đặt nội quy (chủ nhóm)\n' +
        '/roll — Tung xúc xắc\n' +
        '/coin — Tung đồng xu\n' +
        '/yapping - nội dung — Bot spam yapping liên tục\n' +
        '/stopyapping — Dừng yapping (chỉ người ra lệnh)\n' +
        `\n🏦 ${BANK_NAME} (${CURRENCY}, khởi đầu 1.000.000)\n` +
        '/sodu — Xem số dư\n' +
        `/ck số_điện_thoại số_tiền — Chuyển ${CURRENCY}\n` +
        '/bongda — Liệt kê các trận bóng sắp diễn ra (các giải lớn)\n' +
        '/cuoc mã_trận tên_đội số_tiền — Đặt cược (khóa trước 15p)\n' +
        '/tiuxai — Mở ván bình chọn 30 giây\n' +
        '/t số_tiền hoặc /x số_tiền — Đặt cửa\n\n' +
        '/quote — Câu nói ngẫu nhiên\n' +
        '/poll câu hỏi | lựa chọn 1 | lựa chọn 2 — Tạo bình chọn\n' +
        '/vote mã số_thứ_tự — Bình chọn\n' +
        '/pollview mã — Xem kết quả bình chọn\n' +
        '/remind phút | nội dung — Tạo nhắc lịch\n' +
        '/badword add từ — Thêm từ cần nhắc (chủ nhóm)\n' +
        '/badword remove từ — Xóa từ tùy chỉnh (chủ nhóm)\n' +
        '/weather — Thông tin thời tiết\n' +
        '/clearhelp — Hướng dẫn quản lý tin nhắn\n\n' +
        'Các lệnh có thể dùng trong tin nhắn riêng hoặc nhóm. ' +
        'Lệnh quản trị chỉ chủ nhóm mới sử dụng được.'
      );
      return true;

    case 'time':
      await reply('🕒 Giờ hiện tại: ' + formatTime(Date.now()));
      return true;

    case 'date':
      await reply(
        '📅 Hôm nay: ' +
        new Date().toLocaleDateString('vi-VN', {
          timeZone: 'Asia/Ho_Chi_Minh',
          weekday: 'long',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        })
      );
      return true;

    case 'me':
      await reply(
        `👤 Tài khoản của bạn\nTên: ${user?.name || 'Không rõ'}\nID: ${senderId}`
      );
      return true;

    case 'members': {
      if (conv.type !== 'group') {
        await reply('Lệnh này chỉ sử dụng được trong nhóm.');
        return true;
      }

      const members = await q(
        `SELECT u.name,u.id FROM members m
         JOIN users u ON u.id=m.user_id
         WHERE m.conv_id=? ORDER BY u.name`,
        cid
      );

      await reply(
        `👥 Thành viên nhóm (${members.length})\n` +
        members.map((m, i) =>
          `${i + 1}. ${m.name}${Number(m.id) === Number(BOT_ID) ? ' 🤖' : ''}`
        ).join('\n')
      );
      return true;
    }

    case 'count': {
      const row = await q1(
        'SELECT COUNT(*) AS total FROM messages WHERE conv_id=?',
        cid
      );

      await reply(`💬 Cuộc trò chuyện này có ${row?.total || 0} tin nhắn.`);
      return true;
    }

    case 'rules':
      if (conv.type !== 'group') {
        await reply('Lệnh nội quy chỉ dùng trong nhóm.');
      } else {
        await reply('📜 NỘI QUY NHÓM\n' + await getGroupRules(cid));
      }
      return true;

    case 'setrules':
      if (conv.type !== 'group') {
        await reply('Lệnh này chỉ dùng trong nhóm.');
        return true;
      }

      if (!(await isGroupAdmin(cid, senderId))) {
        await reply('Bạn không phải chủ nhóm nên không thể thay đổi nội quy.');
        return true;
      }

      if (!args) {
        await reply('Cách dùng: /setrules Nội dung nội quy');
        return true;
      }

      await run(
        'INSERT OR REPLACE INTO bot_rules(conv_id,rules) VALUES(?,?)',
        cid,
        args.slice(0, 2000)
      );

      await reply('✅ Đã cập nhật nội quy nhóm.');
      return true;

    case 'roll':
      await reply(`🎲 Bạn tung được số: ${Math.floor(Math.random() * 6) + 1}`);
      return true;

    case 'coin':
      await reply('🪙 Kết quả: ' + (Math.random() < 0.5 ? 'Mặt ngửa' : 'Mặt sấp'));
      return true;

    case 'quote':
      await reply('💡 ' + randomItem(QUOTES));
      return true;

    case 'poll': {
      if (!args) {
        await reply('Cách dùng: /poll Câu hỏi | Lựa chọn 1 | Lựa chọn 2');
        return true;
      }

      const parts = args.split('|').map(x => x.trim()).filter(Boolean);

      if (parts.length < 3 || parts.length > 7) {
        await reply('Bình chọn cần 1 câu hỏi và từ 2 đến 6 lựa chọn.');
        return true;
      }

      const result = await run(
        `INSERT INTO bot_polls
         (conv_id,creator_id,question,options,created,expires)
         VALUES(?,?,?,?,?,?)`,
        cid,
        senderId,
        parts[0].slice(0, 200),
        JSON.stringify(parts.slice(1).map(x => x.slice(0, 100))),
        Date.now(),
        Date.now() + 86400000
      );

      await reply(
        '✅ Đã tạo bình chọn.\n' +
        await getPollText(Number(result.lastInsertRowid))
      );
      return true;
    }

    case 'pollview': {
      const id = Number(args);
      if (!Number.isSafeInteger(id) || id <= 0) {
        await reply('Cách dùng: /pollview mã_bình_chọn');
        return true;
      }

      const poll = await q1(
        'SELECT id FROM bot_polls WHERE id=? AND conv_id=?',
        id,
        cid
      );

      await reply(poll ? await getPollText(id) : 'Không tìm thấy bình chọn trong cuộc trò chuyện này.');
      return true;
    }

    case 'vote': {
      const parts = args.split(/\s+/);
      const pollId = Number(parts[0]);
      const choice = Number(parts[1]) - 1;

      if (!Number.isSafeInteger(pollId) || !Number.isInteger(choice)) {
        await reply('Cách dùng: /vote mã_bình_chọn số_thứ_tự');
        return true;
      }

      const poll = await q1(
        'SELECT * FROM bot_polls WHERE id=? AND conv_id=?',
        pollId,
        cid
      );

      if (!poll) {
        await reply('Không tìm thấy bình chọn.');
        return true;
      }

      if (poll.expires <= Date.now()) {
        await reply('Bình chọn này đã kết thúc.');
        return true;
      }

      const options = JSON.parse(poll.options);

      if (choice < 0 || choice >= options.length) {
        await reply('Số thứ tự lựa chọn không hợp lệ.');
        return true;
      }

      await run(
        `INSERT OR REPLACE INTO bot_votes
         (poll_id,user_id,option_index) VALUES(?,?,?)`,
        pollId,
        senderId,
        choice
      );

      await reply('✅ Đã ghi nhận bình chọn của bạn.\n\n' + await getPollText(pollId));
      return true;
    }

    case 'remind': {
      const parts = args.split('|');
      const minutes = Number((parts[0] || '').trim());
      const reminder = (parts.slice(1).join('|') || '').trim();

      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 10080 || !reminder) {
        await reply('Cách dùng: /remind số_phút | Nội dung cần nhắc\nThời gian từ 1 phút đến 7 ngày.');
        return true;
      }

      const due = Date.now() + Math.floor(minutes * 60000);

      await run(
        `INSERT INTO bot_reminders
         (conv_id,user_id,due,content,done)
         VALUES(?,?,?,?,0)`,
        cid,
        senderId,
        due,
        reminder.slice(0, 500)
      );

      await reply(`⏰ Đã đặt nhắc lịch sau ${minutes} phút.\nNội dung: ${reminder}`);
      return true;
    }

    case 'weather':
      await reply('🌤️ Bot hiện chưa có chức năng tra cứu thời tiết trực tiếp. Bạn hãy kiểm tra ứng dụng thời tiết để xem dự báo mới nhất.');
      return true;

    case 'clearhelp':
      await reply(
        '🧹 Hướng dẫn quản lý tin nhắn\n' +
        'Bạn có thể sử dụng chức năng thu hồi tin nhắn có sẵn trong ứng dụng.\n' +
        'Bot không tự ý xóa tin nhắn hoặc lịch sử trò chuyện.'
      );
      return true;

    case 'badword': {
      if (conv.type !== 'group') {
        await reply('Lệnh này chỉ dùng trong nhóm.');
        return true;
      }

      if (!(await isGroupAdmin(cid, senderId))) {
        await reply('Chỉ chủ nhóm mới được chỉnh danh sách từ cần nhắc.');
        return true;
      }

      const sub = args.match(/^(add|remove)\s+([\s\S]+)$/i);

      if (!sub) {
        await reply(
          'Cách dùng:\n/badword add từ_cần_nhắc\n/badword remove từ_cần_nhắc'
        );
        return true;
      }

      const action = sub[1].toLowerCase();
      const word = sub[2].trim().toLowerCase().slice(0, 60);

      if (!word || word.startsWith('/')) {
        await reply('Từ cần thêm hoặc xóa không hợp lệ.');
        return true;
      }

      if (action === 'add') {
        await run(
          'INSERT OR IGNORE INTO bot_bad_words(conv_id,word) VALUES(?,?)',
          cid,
          word
        );

        await reply(`✅ Đã thêm "${word}" vào danh sách nhắc nhở của nhóm.`);
      } else {
        await run(
          'DELETE FROM bot_bad_words WHERE conv_id=? AND word=?',
          cid,
          word
        );

        await reply(`✅ Đã xóa "${word}" khỏi danh sách tùy chỉnh của nhóm.`);
      }

      return true;
    }

    default:
      return false;
  }
}

// Nhắc lịch được lưu trong cơ sở dữ liệu nên vẫn còn sau khi khởi động lại.
async function checkReminders() {
  const due = await q(
    `SELECT * FROM bot_reminders
     WHERE done=0 AND due<=?
     ORDER BY due LIMIT 30`,
    Date.now()
  );

  for (const item of due) {
    await run(
      'UPDATE bot_reminders SET done=1 WHERE id=? AND done=0',
      item.id
    );

    const user = await q1(
      'SELECT name FROM users WHERE id=?',
      item.user_id
    );

    await botSend(
      item.conv_id,
      `⏰ Nhắc lịch cho ${user?.name || 'thành viên'}:\n${item.content}`
    );
  }
}

// Kiểm tra ngôn từ và xử lý lệnh.
async function handleBotMessage(cid, senderId, text, conv) {
  if (!BOT_ID || Number(senderId) === Number(BOT_ID)) return;
  if (!conv) return;

  const content = String(text || '').trim();
  if (!content) return;

  const isGroup = conv.type === 'group';
  const isBotDM = conv.type === 'dm' &&
    await isMember(cid, BOT_ID);

  // Chat 1-1 với bạn bè: bot chỉ trả lời khi gõ lệnh.
  if (!isGroup && !isBotDM && !content.startsWith('/')) return;

  // Cảnh báo từ ngữ trong nhóm.
  if (isGroup) {
    const badWord = await findBadWord(cid, content);

    if (badWord) {
      await run(
        `INSERT INTO bot_violations(conv_id,user_id,count)
         VALUES(?,?,1)
         ON CONFLICT(conv_id,user_id)
         DO UPDATE SET count=count+1`,
        cid,
        senderId
      );

      const violation = await q1(
        'SELECT count FROM bot_violations WHERE conv_id=? AND user_id=?',
        cid,
        senderId
      );

      const count = Number(violation?.count || 1);

      let warning = '⚠️ Nhắc nhở: hãy sử dụng ngôn từ lịch sự và tôn trọng các thành viên nhé.';

      if (count >= 5) {
        warning = `⚠️ ${count} lần nhắc nhở: bạn hãy chú ý cách sử dụng từ ngữ và tôn trọng mọi người trong nhóm nhé.`;
      } else if (count >= 3) {
        warning = '⚠️ Đây là lần nhắc nhở thứ ' + count + '. Mong bạn không tiếp tục sử dụng ngôn từ xúc phạm.';
      }

      await botSend(cid, warning);
    }
  }

  if (content.startsWith('/')) {
    await handleCommand(cid, senderId, content, conv);
  }
}

const messageSelect = `
  SELECT m.*,
    p.text AS reply_text,
    p.sender_id AS reply_sender,
    p.image AS reply_image,
    p.video AS reply_video,
    p.recalled AS reply_recalled
  FROM messages m
  LEFT JOIN messages p ON p.id=m.reply_to
`;

function messageView(m) {
  if (!m) return null;

  const recalled = !!m.recalled;
  const replyRecalled = !!m.reply_recalled;

  return {
    id: m.id,
    conv: m.conv_id,
    sender: m.sender_id,
    text: recalled ? '' : (m.text || ''),
    image: recalled ? null : (m.image || null),
    video: recalled ? null : (m.video || null),
    recalled,
    replyTo: m.reply_to || null,
    reply: m.reply_to ? {
      id: m.reply_to,
      text: replyRecalled ? '' : (m.reply_text || ''),
      sender: m.reply_sender,
      image: replyRecalled ? null : (m.reply_image || null),
      video: replyRecalled ? null : (m.reply_video || null),
      recalled: replyRecalled
    } : null,
    created: m.created
  };
}

// ===== Liên minh =====
const ALLIANCE_CREATE_COST = 1000000;
const ALLIANCE_COOLDOWN_MS = 2 * 3600000;
const ALLIANCE_MAX_MEMBERS = 30;
// 10 loại vật dụng; mỗi loại có vô số mẫu (mẫu càng cao càng đắt và càng mạnh).
const ALLIANCE_KINDS = [
  ['Thương gỗ', 1000, 10], ['Khiên sắt', 2500, 25], ['Cung dài', 6000, 60],
  ['Ngựa chiến', 15000, 150], ['Xe chiến mã', 40000, 400], ['Pháo cối', 100000, 1000],
  ['Xe tăng', 300000, 3000], ['Tháp canh', 800000, 8000], ['Máy bay', 2000000, 20000],
  ['Tàu chiến', 5000000, 50000]
];
const BOT_ALLIANCES = [
  ['Liên Minh Sói Đêm', ['Sói Xám', 'Hắc Lang', 'Bóng Đêm', 'Sương Mù', 'Lang Thang']],
  ['Liên Minh Rồng Lửa', ['Hỏa Long', 'Liệt Diễm', 'Tro Tàn', 'Cự Long', 'Huyết Hỏa']],
  ['Liên Minh Bão Biển', ['Hải Vương', 'Sóng Thần', 'Thủy Triều', 'Sấm Biển', 'Cánh Buồm']]
];
const itemInfo = n => {
  const idx = n - 1;
  const kind = ALLIANCE_KINDS[idx % ALLIANCE_KINDS.length];
  const mult = Math.floor(idx / ALLIANCE_KINDS.length) + 1;
  return { id: n, name: `${kind[0]} · Mẫu ${mult}`, price: kind[1] * mult, power: kind[2] * mult };
};
const validItem = n => Number.isSafeInteger(n) && n >= 1 && n <= 10000000;
const fmtVN = n => Number(n || 0).toLocaleString('vi-VN');

async function ensureAllianceSchema() {
  await run(`CREATE TABLE IF NOT EXISTS alliances(
    conv_id INTEGER PRIMARY KEY, name TEXT, leader_id INTEGER,
    created INTEGER, last_attack INTEGER DEFAULT 0, is_bot INTEGER DEFAULT 0)`);
  await run(`CREATE TABLE IF NOT EXISTS alliance_warehouse(
    alliance_id INTEGER, item_id INTEGER, qty INTEGER DEFAULT 0,
    PRIMARY KEY(alliance_id,item_id))`);
  await run(`CREATE TABLE IF NOT EXISTS alliance_contrib(
    alliance_id INTEGER, user_id INTEGER, coins INTEGER DEFAULT 0,
    PRIMARY KEY(alliance_id,user_id))`);
  await run(`CREATE TABLE IF NOT EXISTS alliance_log(
    id INTEGER PRIMARY KEY AUTOINCREMENT, alliance_id INTEGER, text TEXT, created INTEGER)`);
  await run(`CREATE TABLE IF NOT EXISTS bot_players(user_id INTEGER PRIMARY KEY)`);
}

async function allianceOfUser(uid) {
  return q1(
    'SELECT a.* FROM alliances a JOIN members m ON m.conv_id=a.conv_id WHERE m.user_id=? LIMIT 1',
    uid
  );
}

async function alliancePower(cid) {
  const rows = await q('SELECT item_id, qty FROM alliance_warehouse WHERE alliance_id=? AND qty>0', cid);
  return rows.reduce((s, r) => s + itemInfo(Number(r.item_id)).power * Number(r.qty), 0);
}

async function addToWarehouse(cid, uid, itemId, qty, coins) {
  await run(
    `INSERT INTO alliance_warehouse(alliance_id,item_id,qty) VALUES(?,?,?)
     ON CONFLICT(alliance_id,item_id) DO UPDATE SET qty=qty+excluded.qty`,
    cid, itemId, qty
  );
  await run(
    `INSERT INTO alliance_contrib(alliance_id,user_id,coins) VALUES(?,?,?)
     ON CONFLICT(alliance_id,user_id) DO UPDATE SET coins=coins+excluded.coins`,
    cid, uid, coins
  );
}

// Phá một phần kho: trả về số vật dụng đã mất.
async function destroyWarehouse(cid, rate) {
  const rows = await q('SELECT item_id, qty FROM alliance_warehouse WHERE alliance_id=? AND qty>0', cid);
  let lost = 0;
  for (const r of rows) {
    const take = Math.min(Number(r.qty), Math.floor(Number(r.qty) * rate));
    if (take > 0) {
      await run('UPDATE alliance_warehouse SET qty=qty-? WHERE alliance_id=? AND item_id=?', take, cid, Number(r.item_id));
      lost += take;
    }
  }
  return lost;
}

async function logAlliance(cid, text) {
  await run('INSERT INTO alliance_log(alliance_id,text,created) VALUES(?,?,?)', cid, text, Date.now());
}

// Bot mua vật dụng bằng xu ảo của chính bot (không trừ ví người thật).
async function botBuy(cid, uid, times) {
  for (let i = 0; i < times; i++) {
    const n = 1 + Math.floor(Math.random() * 60);
    const qty = 1 + Math.floor(Math.random() * 3);
    await addToWarehouse(cid, uid, n, qty, itemInfo(n).price * qty);
  }
}

async function allianceBattle(att, def) {
  const attId = Number(att.conv_id), defId = Number(def.conv_id);
  const pa = await alliancePower(attId);
  const pd = await alliancePower(defId);
  const win = Math.random() < (pa + pd > 0 ? pa / (pa + pd) : 0.5);
  const attLost = await destroyWarehouse(attId, win ? 0.05 : 0.15);
  const defLost = await destroyWarehouse(defId, win ? 0.15 : 0.05);
  await run('UPDATE alliances SET last_attack=? WHERE conv_id=?', Date.now(), attId);
  const head = `⚔️ ${att.name} đánh ${def.name}: ${win ? 'THẮNG' : 'THUA'}`;
  const detail = `Sức mạnh ${fmtVN(pa)} - ${fmtVN(pd)}. ${att.name} mất ${fmtVN(attLost)} vật dụng, ${def.name} mất ${fmtVN(defLost)} vật dụng.`;
  await logAlliance(attId, `${head}. ${detail}`);
  await logAlliance(defId, `${head} (bị tấn công). ${detail}`);
  await botSend(attId, `${head}. ${detail}`);
  await botSend(defId, `${head} (bị tấn công). ${detail}`);
  return { win, power: pa, targetPower: pd, attLost, defLost, target: def.name };
}

async function initAlliances() {
  await ensureAllianceSchema();
  for (const [name, botNames] of BOT_ALLIANCES) {
    const key = 'bot_alliance:' + name;
    if (await q1('SELECT v FROM kv WHERE k=?', key)) continue;
    const r = await run("INSERT INTO convs(type,title,created_by,created) VALUES('alliance',?,?,?)", name, BOT_ID, Date.now());
    const cid = Number(r.lastInsertRowid);
    const players = [];
    for (const bn of botNames) {
      const u = await run('INSERT INTO users(phone,name,created,pass,email) VALUES(NULL,?,?,NULL,NULL)', bn, Date.now());
      const uid = Number(u.lastInsertRowid);
      await run('INSERT INTO bot_players(user_id) VALUES(?)', uid);
      await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', cid, uid);
      players.push(uid);
    }
    await run('INSERT INTO alliances(conv_id,name,leader_id,created,last_attack,is_bot) VALUES(?,?,?,?,0,1)', cid, name, players[0], Date.now());
    for (const uid of players) await botBuy(cid, uid, 3);
    await run('INSERT OR REPLACE INTO kv(k,v) VALUES(?,?)', key, String(cid));
    await botSend(cid, `Chào mừng đến ${name}! Tham gia để cùng tích trữ vật dụng và đánh phá liên minh khác.`, players[0]);
  }
}

// Bot tự tích trữ và thỉnh thoảng đánh liên minh khác.
async function botTick() {
  const bots = await q('SELECT * FROM alliances WHERE is_bot=1');
  for (const b of bots) {
    const players = await q(
      'SELECT m.user_id FROM members m JOIN bot_players p ON p.user_id=m.user_id WHERE m.conv_id=?',
      b.conv_id
    );
    if (players.length) await botBuy(Number(b.conv_id), Number(randomItem(players).user_id), 2);
    if (Date.now() - Number(b.last_attack) >= ALLIANCE_COOLDOWN_MS && Math.random() < 0.35) {
      const targets = await q('SELECT * FROM alliances WHERE conv_id!=?', b.conv_id);
      if (targets.length) await allianceBattle(b, randomItem(targets));
    }
  }
}

async function main() {
  await db.batch(
    SCHEMA.map(sql => ({ sql, args: [] })),
    'write'
  );

  // Migrations: giữ nguyên dữ liệu cũ.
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
  ]) {
    try {
      await db.execute(sql);
    } catch {}
  }

  await setupBot();
  await initAlliances();
  setInterval(() => botTick().catch(err => console.error('[BOT ALLIANCE]', err)), 10 * 60 * 1000);

  let vapid = await q1(
    "SELECT v FROM kv WHERE k='vapid'"
  );

  if (!vapid) {
    await run(
      "INSERT OR IGNORE INTO kv(k,v) VALUES('vapid',?)",
      JSON.stringify(webpush.generateVAPIDKeys())
    );

    vapid = await q1(
      "SELECT v FROM kv WHERE k='vapid'"
    );
  }

  const VAPID = JSON.parse(vapid.v);

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
    VAPID.publicKey,
    VAPID.privateKey
  );

  app.get('/', (req, res) =>
    res.sendFile(path.join(__dirname, 'app.html'))
  );

  app.get('/index.html', (req, res) =>
    res.sendFile(path.join(__dirname, 'app.html'))
  );

  app.get('/sw.js', (req, res) => {
    res.set('Service-Worker-Allowed', '/');
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'sw.js'));
  });

  app.get('/manifest.webmanifest', (req, res) =>
    res.sendFile(path.join(__dirname, 'manifest.webmanifest'))
  );

  app.get('/logo.png', (req, res) =>
    res.sendFile(path.join(__dirname, 'logo.png'))
  );

  app.get('/icon-192.png', (req, res) =>
    res.sendFile(path.join(__dirname, 'icon-192.png'))
  );

  app.get('/icon-512.png', (req, res) =>
    res.sendFile(path.join(__dirname, 'icon-512.png'))
  );

  const uploadTypes = {
    'image/jpeg': ['jpg', 4 * 1024 * 1024],
    'image/png': ['png', 4 * 1024 * 1024],
    'image/webp': ['webp', 4 * 1024 * 1024],
    'image/gif': ['gif', 4 * 1024 * 1024],
    'video/mp4': ['mp4', 200 * 1024 * 1024],
    'video/webm': ['webm', 200 * 1024 * 1024],
    'video/quicktime': ['mov', 200 * 1024 * 1024]
  };

  app.post(
    '/api/upload',
    auth,
    express.raw({
      type: Object.keys(uploadTypes),
      limit: '205mb'
    }),
    asyncRoute(async (req, res) => {
      const type = req.get('Content-Type')?.split(';')[0];
      const config = uploadTypes[type];

      if (!config || !Buffer.isBuffer(req.body)) {
        return res.status(400).json({
          error: 'Định dạng tệp không hợp lệ'
        });
      }

      if (!req.body.length || req.body.length > config[1]) {
        return res.status(400).json({
          error: 'Dung lượng tệp vượt giới hạn'
        });
      }

      const filename = rnd(16) + '.' + config[0];

      await run(
        `INSERT INTO uploads(name,type,data,created)
         VALUES(?,?,?,?)`,
        filename,
        type,
        req.body,
        Date.now()
      );

      res.json({
        url: '/uploads/' + filename,
        type
      });
    })
  );

  app.get('/uploads/:name', asyncRoute(async (req, res) => {
    if (!/^[a-f0-9]{32}\.(jpg|png|webp|gif|mp4|webm|mov)$/.test(req.params.name)) {
      return res.sendStatus(404);
    }

    const file = await q1(
      'SELECT type,data FROM uploads WHERE name=?',
      req.params.name
    );

    if (!file) return res.sendStatus(404);

    res.set({
      'Content-Type': file.type,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable'
    });

    res.send(Buffer.from(file.data));
  }));

  app.post('/api/register', asyncRoute(async (req, res) => {
    const phone = normPhone(req.body.phone);
    const password = String(req.body.password || '');
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!phone || !name || password.length < 6) {
      return res.status(400).json({
        error: 'Thông tin đăng ký không hợp lệ'
      });
    }

    if (await q1('SELECT id FROM users WHERE phone=?', phone)) {
      return res.status(409).json({
        error: 'Số điện thoại đã được đăng ký'
      });
    }

    const passwordHash = await hashPw(password);

    await run(
      `INSERT INTO users(phone,name,pass,email,created)
       VALUES(?,?,?,?,?)`,
      phone,
      name.slice(0, 40),
      passwordHash,
      email,
      Date.now()
    );

    const user = await q1(
      'SELECT * FROM users WHERE phone=?',
      phone
    );

    await ensureBotDM(user.id);

    const token = rnd(32);

    await run(
      'INSERT INTO sessions(hash,user_id,created) VALUES(?,?,?)',
      sha(token),
      user.id,
      Date.now()
    );

    res.json({
      token,
      user: publicUser(user)
    });
  }));

  app.post('/api/login', asyncRoute(async (req, res) => {
    const phone = normPhone(req.body.phone);
    const password = String(req.body.password || '');

    const user = phone && await q1(
      'SELECT * FROM users WHERE phone=?',
      phone
    );

    if (!user || !user.pass || !(await checkPw(password, user.pass))) {
      return res.status(400).json({
        error: 'Sai số điện thoại hoặc mật khẩu'
      });
    }

    await ensureBotDM(user.id);

    const token = rnd(32);

    await run(
      'INSERT INTO sessions(hash,user_id,created) VALUES(?,?,?)',
      sha(token),
      user.id,
      Date.now()
    );

    res.json({
      token,
      user: publicUser(user)
    });
  }));

  app.get('/api/me', auth, asyncRoute(async (req, res) => {
    const user = await q1(
      'SELECT * FROM users WHERE id=?',
      req.uid
    );

    res.json({
      ...publicUser(user),
      email: user.email || ''
    });
  }));

  app.put('/api/me', auth, asyncRoute(async (req, res) => {
    const name = String(req.body.name || '').trim().slice(0, 40);

    if (!name) {
      return res.status(400).json({
        error: 'Tên không được để trống'
      });
    }

    await run(
      'UPDATE users SET name=? WHERE id=?',
      name,
      req.uid
    );

    res.json({ ok: true });
  }));

  app.put('/api/me/avatar', auth, asyncRoute(async (req, res) => {
    const avatar = String(req.body.avatar || '');

    if (!/^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp|gif)$/.test(avatar)) {
      return res.status(400).json({
        error: 'Ảnh đại diện không hợp lệ'
      });
    }

    await run(
      'UPDATE users SET avatar=? WHERE id=?',
      avatar,
      req.uid
    );

    res.json({ ok: true, avatar });
  }));

  app.post('/api/logout', auth, asyncRoute(async (req, res) => {
    const token = (req.get('Authorization') || '').replace('Bearer ', '');

    await run(
      'DELETE FROM sessions WHERE hash=?',
      sha(token)
    );

    res.json({ ok: true });
  }));

  app.get('/api/notes', auth, asyncRoute(async (req, res) => {
    await run(
      'DELETE FROM user_notes WHERE expires<=?',
      Date.now()
    );

    const notes = await q(
      `SELECT n.user_id,n.note,n.updated,n.expires,u.name,u.avatar
       FROM user_notes n
       JOIN members m ON m.user_id=n.user_id
       JOIN members mine ON mine.conv_id=m.conv_id
       JOIN users u ON u.id=n.user_id
       WHERE mine.user_id=? AND n.expires>?`,
      req.uid,
      Date.now()
    );

    res.json(notes);
  }));

  app.put('/api/notes', auth, asyncRoute(async (req, res) => {
    const note = String(req.body.note || '').trim().slice(0, 100);

    if (!note) {
      await run(
        'DELETE FROM user_notes WHERE user_id=?',
        req.uid
      );

      return res.json({ ok: true });
    }

    const now = Date.now();

    await run(
      `INSERT OR REPLACE INTO user_notes
       (user_id,note,updated,expires)
       VALUES(?,?,?,?)`,
      req.uid,
      note,
      now,
      now + 86400000
    );

    res.json({
      ok: true,
      note,
      updated: now,
      expires: now + 86400000
    });
  }));

  app.post('/api/lobby/:key', auth, asyncRoute(async (req, res) => {
    const conv = await q1('SELECT v FROM kv WHERE k=?', `lobby_conv_${req.params.key}`);
    if (!LOBBIES[req.params.key] || !conv) return res.status(404).json({ error: 'Không có sảnh này' });
    await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', Number(conv.v), req.uid);
    res.json({ id: Number(conv.v), balance: await balanceOf(req.uid) });
  }));

  app.post('/api/wallet/sync', auth, asyncRoute(async (req, res) => {
    const delta = Math.trunc(Number(req.body.delta));
    if (!Number.isSafeInteger(delta) || delta === 0) return res.status(400).json({ error: 'Số điểm không hợp lệ' });
    await balanceOf(req.uid);
    if (delta < 0) {
      if (!(await takeCoins(req.uid, -delta))) return res.status(400).json({ error: 'Số dư không đủ' });
    } else {
      if (delta > 500000000) return res.status(400).json({ error: 'Vượt mức cộng một lần' });
      await addCoins(req.uid, delta);
    }
    res.json({ balance: await balanceOf(req.uid) });
  }));

  app.get('/api/wallet', auth, asyncRoute(async (req, res) => {
    res.json({ balance: await balanceOf(req.uid) });
  }));

  app.get('/api/users', auth, asyncRoute(async (req, res) => {
    const term = String(req.query.q || '').trim().replace(/^@/, '');
    const rows = await q(
      `SELECT id, name FROM users
       WHERE phone IS NOT NULL AND id NOT IN (?,?,?) AND name LIKE ?
       ORDER BY name LIMIT 20`,
      req.uid, BOT_ID, BANK_ID, '%' + term + '%'
    );
    res.json(rows.map(u => ({ id: Number(u.id), name: u.name })));
  }));

  app.post('/api/wallet/transfer', auth, asyncRoute(async (req, res) => {
    const amount = Math.floor(Number(req.body.amount));
    if (!Number.isSafeInteger(amount) || amount < 1) {
      return res.status(400).json({ error: 'Số điểm phải lớn hơn 0' });
    }

    let to = null;
    if (req.body.toId) {
      to = await q1('SELECT id, name FROM users WHERE id=? AND phone IS NOT NULL', Number(req.body.toId));
    } else {
      const name = String(req.body.to || '').trim().replace(/^@/, '');
      if (!name) return res.status(400).json({ error: 'Chọn @tên người nhận' });
      const found = await q(
        'SELECT id, name FROM users WHERE phone IS NOT NULL AND name = ? COLLATE NOCASE',
        name
      );
      if (found.length === 0) return res.status(404).json({ error: 'Không tìm thấy @' + name });
      if (found.length > 1) return res.status(409).json({ error: 'Có nhiều người tên @' + name + ', hãy chọn từ danh sách' });
      to = found[0];
    }

    if (!to) return res.status(404).json({ error: 'Không tìm thấy người nhận' });
    const toId = Number(to.id);
    if (toId === Number(req.uid) || toId === Number(BOT_ID) || toId === Number(BANK_ID)) {
      return res.status(400).json({ error: 'Không thể chuyển cho người này' });
    }

    await balanceOf(toId);
    if (!(await takeCoins(req.uid, amount))) {
      return res.status(400).json({ error: 'Số dư không đủ' });
    }
    try {
      await addCoins(toId, amount);
    } catch (err) {
      await addCoins(req.uid, amount); // hoàn tiền nếu cộng cho người nhận lỗi
      throw err;
    }

    const note = String(req.body.note || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    await sendTransferBill(req.uid, toId, amount, note);
    res.json({ balance: await balanceOf(req.uid), to: to.name, amount, note });
  }));

  app.post('/api/convs', auth, asyncRoute(async (req, res) => {
    const phones = [...new Set(
      (req.body.phones || []).map(normPhone).filter(Boolean)
    )];

    const users = await Promise.all(
      phones.map(phone =>
        q1('SELECT * FROM users WHERE phone=?', phone)
      )
    );

    if (users.some(u => !u)) {
      return res.status(404).json({
        error: 'Một số thành viên chưa có tài khoản'
      });
    }

    const ids = [...new Set([
      req.uid,
      ...users.map(u => u.id)
    ])];

    if (req.body.type === 'group') {
      const title = String(req.body.title || '').trim().slice(0, 40);

      if (!title || ids.length < 2) {
        return res.status(400).json({
          error: 'Nhóm cần có tên và thành viên'
        });
      }

      const r = await run(
        `INSERT INTO convs(type,title,created_by,created)
         VALUES('group',?,?,?)`,
        title,
        req.uid,
        Date.now()
      );

      const cid = Number(r.lastInsertRowid);

      for (const uid of new Set([...ids, BOT_ID, BANK_ID])) {
        await run(
          'INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)',
          cid,
          uid
        );
      }

      return res.json({ id: cid, type: 'group', title });
    }

    const other = ids.find(id => id !== req.uid) || req.uid;
    const key = [req.uid, other].sort((a, b) => a - b).join('-');

    let conv = await q1(
      'SELECT * FROM convs WHERE dm_key=?',
      key
    );

    if (!conv) {
      const r = await run(
        `INSERT INTO convs(type,dm_key,created_by,created)
         VALUES('dm',?,?,?)`,
        key,
        req.uid,
        Date.now()
      );

      const cid = Number(r.lastInsertRowid);

      for (const uid of new Set([req.uid, other])) {
        await run(
          'INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)',
          cid,
          uid
        );
      }

      conv = await q1(
        'SELECT * FROM convs WHERE id=?',
        cid
      );
    }

    await run('UPDATE conv_hidden SET hidden=0 WHERE conv_id=? AND user_id=?',
      conv.id, req.uid);

    res.json(conv);
  }));

  await run(`CREATE TABLE IF NOT EXISTS conv_hidden(
    conv_id INTEGER, user_id INTEGER, before_id INTEGER, hidden INTEGER,
    PRIMARY KEY(conv_id,user_id))`);

  app.post('/api/convs/:id/hide', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) {
      return res.status(403).json({ error: 'Không có quyền' });
    }
    const row = await q1('SELECT MAX(id) AS id FROM messages WHERE conv_id=?', cid);
    await run('INSERT OR REPLACE INTO conv_hidden VALUES(?,?,?,1)',
      cid, req.uid, Number(row?.id || 0));
    res.json({ ok: true });
  }));

  app.post('/api/convs/:id/add', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isGroupAdmin(cid, req.uid))) {
      return res.status(403).json({ error: 'Chỉ chủ nhóm mới được thêm thành viên' });
    }
    const digits = String(req.body.phone || '').replace(/\D/g, '');
    const found = digits.length >= 9
      ? await q('SELECT id FROM users WHERE phone LIKE ?', '%' + digits.slice(-9))
      : [];
    if (found.length !== 1) return res.status(404).json({ error: 'Không tìm thấy tài khoản này' });
    await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', cid, found[0].id);
    for (const m of await q('SELECT user_id FROM members WHERE conv_id=?', cid)) {
      sendUser(m.user_id, { type: 'conv' });
    }
    res.json({ ok: true });
  }));

  await run(`CREATE TABLE IF NOT EXISTS reactions(
    message_id INTEGER, user_id INTEGER, emoji TEXT,
    PRIMARY KEY(message_id,user_id))`);

  app.get('/api/convs/:id/reactions', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    res.json(await q(
      `SELECT r.message_id AS mid, r.user_id AS uid, r.emoji
       FROM reactions r JOIN messages m ON m.id=r.message_id WHERE m.conv_id=?`, cid));
  }));

  app.post('/api/convs/:id/react', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    const mid = Number(req.body.messageId);
    const emoji = String(req.body.emoji || '');
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    if (!['👍','❤️','😂','😮','😢','😡'].includes(emoji) ||
        !(await q1('SELECT id FROM messages WHERE id=? AND conv_id=?', mid, cid))) {
      return res.status(400).json({ error: 'Không hợp lệ' });
    }
    const old = await q1('SELECT emoji FROM reactions WHERE message_id=? AND user_id=?', mid, req.uid);
    if (old?.emoji === emoji) {
      await run('DELETE FROM reactions WHERE message_id=? AND user_id=?', mid, req.uid);
    } else {
      await run('INSERT OR REPLACE INTO reactions VALUES(?,?,?)', mid, req.uid, emoji);
    }
    for (const m of await q('SELECT user_id FROM members WHERE conv_id=?', cid)) {
      sendUser(m.user_id, { type: 'react', conv: cid });
    }
    res.json({ ok: true });
  }));

  await run('CREATE TABLE IF NOT EXISTS conv_bg(conv_id INTEGER PRIMARY KEY, bg TEXT)');

  app.get('/api/convs/:id/bg', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const row = await q1('SELECT bg FROM conv_bg WHERE conv_id=?', cid);
    res.json({ bg: row?.bg || '' });
  }));

  app.put('/api/convs/:id/bg', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const bg = String(req.body.bg || '');
    const safe = bg === '' || (bg.length < 500 && !/["'()\\\s;]/.test(bg) && /^(\/|https:\/\/)/.test(bg)) ||
      /^linear-gradient\(160deg,#[0-9a-f]{6},#[0-9a-f]{6}\)$/.test(bg);
    if (!safe) return res.status(400).json({ error: 'Hình nền không hợp lệ' });
    await run('INSERT OR REPLACE INTO conv_bg VALUES(?,?)', cid, bg);
    for (const m of await q('SELECT user_id FROM members WHERE conv_id=?', cid)) {
      sendUser(m.user_id, { type: 'bg', conv: cid });
    }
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
    res.json({
      owner: Number(conv.created_by),
      admins: admins.map(x => Number(x.id)),
      blocked: blocked.map(x => Number(x.id))
    });
  }));

  app.post('/api/convs/:id/admin', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    const uid = Number(req.body.userId);
    const conv = await q1("SELECT created_by FROM convs WHERE id=? AND type='group'", cid);
    if (!conv || Number(conv.created_by) !== Number(req.uid)) {
      return res.status(403).json({ error: 'Chỉ trưởng nhóm mới được phân quyền' });
    }
    if (uid === Number(BOT_ID) || uid === BANK_ID || !(await isMember(cid, uid))) {
      return res.status(400).json({ error: 'Không hợp lệ' });
    }
    await run(req.body.on
      ? 'INSERT OR IGNORE INTO conv_admins VALUES(?,?)'
      : 'DELETE FROM conv_admins WHERE conv_id=? AND user_id=?', cid, uid);
    res.json({ ok: true });
  }));

  app.post('/api/block', auth, asyncRoute(async (req, res) => {
    const uid = Number(req.body.userId);
    if (!uid || uid === Number(req.uid)) return res.status(400).json({ error: 'Không hợp lệ' });
    await run(req.body.on
      ? 'INSERT OR IGNORE INTO blocks VALUES(?,?)'
      : 'DELETE FROM blocks WHERE user_id=? AND blocked=?', req.uid, uid);
    res.json({ ok: true });
  }));

  app.post('/api/convs/:id/leave', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    const conv = await q1("SELECT created_by FROM convs WHERE id=? AND type='group'", cid);
    if (!conv || !(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const members = await q('SELECT user_id FROM members WHERE conv_id=?', cid);
    await run('DELETE FROM members WHERE conv_id=? AND user_id=?', cid, req.uid);
    await run('DELETE FROM conv_admins WHERE conv_id=? AND user_id=?', cid, req.uid);
    if (Number(conv.created_by) === Number(req.uid)) {
      const next = await q1(
        `SELECT m.user_id AS id FROM members m
         LEFT JOIN conv_admins a ON a.conv_id=m.conv_id AND a.user_id=m.user_id
         WHERE m.conv_id=? AND m.user_id NOT IN (?,?)
         ORDER BY a.user_id IS NULL, m.user_id LIMIT 1`, cid, BOT_ID, BANK_ID);
      if (next) await run('UPDATE convs SET created_by=? WHERE id=?', next.id, cid);
    }
    for (const m of members) sendUser(m.user_id, { type: 'conv' });
    res.json({ ok: true });
  }));

  app.post('/api/convs/:id/remove', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    const uid = Number(req.body.userId);
    if (!(await isGroupAdmin(cid, req.uid))) {
      return res.status(403).json({ error: 'Chỉ chủ nhóm mới được xóa thành viên' });
    }
    if (uid === Number(req.uid) || uid === Number(BOT_ID) || uid === BANK_ID || !(await isMember(cid, uid))) {
      return res.status(400).json({ error: 'Không thể xóa thành viên này' });
    }
    const members = await q('SELECT user_id FROM members WHERE conv_id=?', cid);
    const group = await q1('SELECT created_by FROM convs WHERE id=?', cid);
    if (uid === Number(group.created_by) ||
        (Number(group.created_by) !== Number(req.uid) && await isGroupAdmin(cid, uid))) {
      return res.status(403).json({ error: 'Chỉ trưởng nhóm mới xóa được quản trị viên' });
    }
    await run('DELETE FROM conv_admins WHERE conv_id=? AND user_id=?', cid, uid);
    await run('DELETE FROM members WHERE conv_id=? AND user_id=?', cid, uid);
    for (const m of members) sendUser(m.user_id, { type: 'conv' });
    res.json({ ok: true });
  }));

  app.get('/api/convs', auth, asyncRoute(async (req, res) => {
    const convs = await q(
      `SELECT c.* FROM convs c
       JOIN members m ON m.conv_id=c.id
       WHERE m.user_id=?`,
      req.uid
    );

    const output = [];

    for (const conv of convs) {
      const members = await q(
        `SELECT u.id,u.name,u.phone,u.avatar
         FROM members m JOIN users u ON u.id=m.user_id
         WHERE m.conv_id=?`,
        conv.id
      );

      const hide = await q1(
        'SELECT * FROM conv_hidden WHERE conv_id=? AND user_id=?',
        conv.id, req.uid
      );

      const lastRow = await q1(
        `${messageSelect}
         WHERE m.conv_id=? AND m.id>?
         ORDER BY m.id DESC LIMIT 1`,
        conv.id,
        Number(hide?.before_id || 0)
      );

      if (Number(hide?.hidden) && !lastRow) continue;

      output.push({
        ...conv,
        members: lobbyBots.has(Number(conv.id)) ? members.map(m => ({ ...m, phone: '' })) : members,
        last: lastRow ? messageView(lastRow) : null
      });
    }

    res.json(output);
  }));

  app.get('/api/convs/:id/nicknames', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);

    if (!Number.isSafeInteger(cid) || cid <= 0) {
      return res.status(400).json({ error: 'Cuộc trò chuyện không hợp lệ' });
    }

    if (!(await isMember(cid, req.uid))) {
      return res.status(403).json({ error: 'Không có quyền' });
    }

    const nicknames = await q(
      `SELECT owner_id AS userId, nickname
       FROM conv_nicknames
       WHERE conv_id=? AND setter_id=?`,
      cid,
      req.uid
    );

    res.json(nicknames);
  }));

  app.put('/api/convs/:id/nickname', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    const owner = Number(req.body.userId);
    const nickname = String(req.body.nickname || '').trim().slice(0, 40);

    if (!Number.isSafeInteger(cid) || cid <= 0 || !Number.isSafeInteger(owner) || owner <= 0) {
      return res.status(400).json({ error: 'Thông tin biệt danh không hợp lệ' });
    }

    if (!(await isMember(cid, req.uid)) || !(await isMember(cid, owner))) {
      return res.status(403).json({ error: 'Không có quyền' });
    }

    if (owner === req.uid) {
      return res.status(400).json({ error: 'Bạn không thể đặt biệt danh cho chính mình' });
    }

    if (nickname) {
      await run(
        `INSERT OR REPLACE INTO conv_nicknames
         (conv_id,owner_id,setter_id,nickname)
         VALUES(?,?,?,?)`,
        cid, owner, req.uid, nickname
      );
    } else {
      await run(
        `DELETE FROM conv_nicknames
         WHERE conv_id=? AND owner_id=? AND setter_id=?`,
        cid, owner, req.uid
      );
    }

    res.json({ ok: true, nickname });
  }));

  app.get('/api/convs/:id/settings', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const settings = await q1(
      'SELECT bg_color,bg_image FROM conv_settings WHERE conv_id=? AND user_id=?',
      cid, req.uid
    );
    res.json(settings || { bg_color: '', bg_image: '' });
  }));

  app.put('/api/convs/:id/settings', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const color = String(req.body.bgColor || '');
    const image = String(req.body.bgImage || '');
    if (color && !/^#[0-9a-fA-F]{6}$/.test(color)) return res.status(400).json({ error: 'Màu nền không hợp lệ' });
    if (image && !/^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp|gif)$/.test(image)) return res.status(400).json({ error: 'Ảnh nền không hợp lệ' });
    await run(
      'INSERT OR REPLACE INTO conv_settings(conv_id,user_id,bg_color,bg_image) VALUES(?,?,?,?)',
      cid, req.uid, color, image
    );
    res.json({ ok: true });
  }));

  app.get('/api/convs/:id/messages', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!Number.isSafeInteger(cid) || cid <= 0) return res.status(400).json({ error: 'Cuộc trò chuyện không hợp lệ' });
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });

    const rawBefore = req.query.before;
    const before = rawBefore === undefined ? 9007199254740991 : Number(rawBefore);
    if (!Number.isSafeInteger(before) || before <= 0) return res.status(400).json({ error: 'Mốc tải tin nhắn không hợp lệ' });

    const hide = await q1('SELECT before_id FROM conv_hidden WHERE conv_id=? AND user_id=?', cid, req.uid);
    const messages = await q(
      `${messageSelect} WHERE m.conv_id=? AND m.id<? AND m.id>? ORDER BY m.id DESC LIMIT 50`,
      cid, before, Number(hide?.before_id || 0)
    );
    res.json(messages.reverse().map(messageView));
  }));

  await run('CREATE TABLE IF NOT EXISTS pins(conv_id INTEGER, message_id INTEGER, PRIMARY KEY(conv_id,message_id))');
  await run('CREATE TABLE IF NOT EXISTS noread(conv_id INTEGER, user_id INTEGER, PRIMARY KEY(conv_id,user_id))');

  const notifyConv = async (cid, type) => {
    for (const m of await q('SELECT user_id FROM members WHERE conv_id=?', cid)) {
      sendUser(m.user_id, { type, conv: cid });
    }
  };

  app.get('/api/convs/:id/extra', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const pins = await q(
      `SELECT m.id, m.text, m.image, m.video FROM pins p JOIN messages m ON m.id=p.message_id
       WHERE p.conv_id=? AND COALESCE(m.recalled,0)=0
       AND m.id > COALESCE((SELECT before_id FROM conv_hidden WHERE conv_id=? AND user_id=?),0)
       ORDER BY m.id DESC`, cid, cid, req.uid);
    const seen = await q(
      `SELECT user_id AS uid, last_read AS last FROM members
       WHERE conv_id=? AND user_id!=?
       AND user_id NOT IN (SELECT user_id FROM noread WHERE conv_id=?)`, cid, req.uid, cid);
    const off = await q1('SELECT 1 AS x FROM noread WHERE conv_id=? AND user_id=?', cid, req.uid);
    res.json({ pins, seen, readOff: !!off });
  }));

  app.post('/api/convs/:id/pin', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    const mid = Number(req.body.messageId);
    if (!(await isMember(cid, req.uid)) || !(await q1('SELECT id FROM messages WHERE id=? AND conv_id=?', mid, cid))) {
      return res.status(403).json({ error: 'Không có quyền' });
    }
    if (await q1('SELECT 1 AS x FROM pins WHERE conv_id=? AND message_id=?', cid, mid)) {
      await run('DELETE FROM pins WHERE conv_id=? AND message_id=?', cid, mid);
    } else {
      await run('INSERT INTO pins VALUES(?,?)', cid, mid);
    }
    await notifyConv(cid, 'extra');
    res.json({ ok: true });
  }));

  app.put('/api/convs/:id/readoff', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    await run(req.body.off
      ? 'INSERT OR IGNORE INTO noread VALUES(?,?)'
      : 'DELETE FROM noread WHERE conv_id=? AND user_id=?', cid, req.uid);
    await notifyConv(cid, 'extra');
    res.json({ ok: true });
  }));

  app.post('/api/convs/:id/read', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });
    const latest = await q1('SELECT MAX(id) AS id FROM messages WHERE conv_id=?', cid);
    await run('UPDATE members SET last_read=? WHERE conv_id=? AND user_id=?', latest?.id || 0, cid, req.uid);
    await notifyConv(cid, 'extra');
    res.json({ ok: true });
  }));

  globalThis.pushTo = pushTo;
  async function pushTo(uid, payload) {
    const subscriptions = await q('SELECT * FROM push WHERE user_id=?', uid);
    if (!subscriptions.length) return;

    for (const s of subscriptions) {
      try {
        const subscription = JSON.parse(s.sub);
        if (!subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
          await run('DELETE FROM push WHERE endpoint=?', s.endpoint);
          continue;
        }
        await webpush.sendNotification(subscription, JSON.stringify(payload), { TTL: 60 * 60 });
      } catch (e) {
        if ([404, 410].includes(e.statusCode)) {
          await run('DELETE FROM push WHERE endpoint=?', s.endpoint);
        }
      }
    }
  }

  app.post('/api/convs/:id/messages', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });

    const blockedDM = await q1(
      `SELECT 1 AS x FROM convs c
       JOIN members m ON m.conv_id=c.id AND m.user_id!=?
       JOIN blocks b ON (b.user_id=? AND b.blocked=m.user_id)
                     OR (b.user_id=m.user_id AND b.blocked=?)
       WHERE c.id=? AND c.type='dm'`,
      req.uid, req.uid, req.uid, cid);
    if (blockedDM) return res.status(403).json({ error: 'Không thể nhắn tin trong đoạn chat này' });

    const text = String(req.body.text || '').trim().slice(0, 4000);
    const image = String(req.body.image || '');
    const video = String(req.body.video || '');
    const replyTo = Number(req.body.replyTo) || null;

    const validImage = /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp|gif)$/.test(image);
    const validVideo = /^\/uploads\/[a-f0-9]{32}\.(mp4|webm|mov)$/.test(video);

    if (image && !validImage) return res.status(400).json({ error: 'Ảnh không hợp lệ' });
    if (video && !validVideo) return res.status(400).json({ error: 'Video không hợp lệ' });
    if (!text && !validImage && !validVideo) return res.status(400).json({ error: 'Tin nhắn trống' });

    if (replyTo) {
      const parent = await q1('SELECT id FROM messages WHERE id=? AND conv_id=?', replyTo, cid);
      if (!parent) return res.status(400).json({ error: 'Tin nhắn trả lời không hợp lệ' });
    }

    const now = Date.now();
    const result = await run(
      `INSERT INTO messages(conv_id,sender_id,text,image,created,video,reply_to,recalled)
       VALUES(?,?,?,?,?,?,?,0)`,
      cid, req.uid, text, validImage ? image : null, now, validVideo ? video : null, replyTo
    );

    const id = Number(result.lastInsertRowid);
    const message = messageView(await q1(`${messageSelect} WHERE m.id=?`, id));
    const sender = await q1('SELECT * FROM users WHERE id=?', req.uid);
    const conv = await q1('SELECT * FROM convs WHERE id=?', cid);
    const members = await q('SELECT user_id FROM members WHERE conv_id=?', cid);

    for (const member of members) {
      sendUser(member.user_id, { type: 'message', msg: message });
      if (!lobbyBots.has(cid) && Number(member.user_id) !== Number(req.uid) && Number(member.user_id) !== Number(BOT_ID)) {
        pushTo(member.user_id, {
          title: ['group', 'alliance'].includes(conv.type) ? `${sender.name} · ${conv.title}` : sender.name,
          body: text || (validImage ? '📷 Ảnh' : '🎬 Video'),
          conv: cid
        }).catch(err => console.error('[PUSH]', err));
      }
    }

    res.json(message);
    handleBotMessage(cid, req.uid, text, conv).catch(err => console.error('[BOT HANDLER]', err));
  }));

  app.post('/api/convs/:id/messages/:messageId/recall', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    const mid = Number(req.params.messageId);
    if (!Number.isSafeInteger(cid) || cid <= 0 || !Number.isSafeInteger(mid) || mid <= 0) {
      return res.status(400).json({ error: 'Tin nhắn không hợp lệ' });
    }
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Không có quyền' });

    const original = await q1('SELECT * FROM messages WHERE id=? AND conv_id=?', mid, cid);
    if (!original) return res.status(404).json({ error: 'Không tìm thấy tin nhắn' });
    if (Number(original.sender_id) !== Number(req.uid)) return res.status(403).json({ error: 'Bạn chỉ có thể thu hồi tin nhắn của mình' });

    if (!original.recalled) {
      await run('UPDATE messages SET recalled=1,text=\'\',image=NULL,video=NULL WHERE id=? AND conv_id=? AND sender_id=?', mid, cid, req.uid);
    }

    const message = messageView(await q1(`${messageSelect} WHERE m.id=?`, mid));
    const members = await q('SELECT user_id FROM members WHERE conv_id=?', cid);
    for (const member of members) {
      sendUser(member.user_id, { type: 'recall', conv: cid, messageId: mid, msg: message });
    }
    res.json(message);
  }));

  // ----- Liên minh -----
  app.get('/api/alliances', auth, asyncRoute(async (req, res) => {
    const rows = await q(
      `SELECT a.conv_id, a.name, a.is_bot,
       (SELECT COUNT(*) FROM members m WHERE m.conv_id=a.conv_id) AS members
       FROM alliances a`
    );
    const list = [];
    for (const a of rows) {
      list.push({
        id: Number(a.conv_id), name: a.name, is_bot: !!Number(a.is_bot),
        members: Number(a.members), power: await alliancePower(Number(a.conv_id))
      });
    }
    list.sort((x, y) => y.power - x.power || x.id - y.id);
    const mine = await allianceOfUser(req.uid);
    // Bảng người chơi chỉ gồm người thật (bot không được lên bảng này).
    const players = await q(
      `SELECT u.id, u.name, u.avatar, SUM(c.coins) AS coins
       FROM alliance_contrib c JOIN users u ON u.id=c.user_id
       WHERE u.phone IS NOT NULL GROUP BY u.id ORDER BY coins DESC LIMIT 20`
    );
    res.json({
      mine: mine ? Number(mine.conv_id) : null,
      createCost: ALLIANCE_CREATE_COST,
      alliances: list.slice(0, 50).map((x, i) => ({ ...x, rank: i + 1 })),
      players: players.map((p, i) => ({
        id: Number(p.id), name: p.name, avatar: p.avatar || null, coins: Number(p.coins), rank: i + 1
      }))
    });
  }));

  app.get('/api/alliances/catalog', auth, asyncRoute(async (req, res) => {
    const from = Math.max(1, Math.floor(Number(req.query.from) || 1));
    const count = Math.min(60, Math.max(1, Math.floor(Number(req.query.count) || 30)));
    const items = [];
    for (let n = from; n < from + count && validItem(n); n++) {
      const { id, name, price, power } = itemInfo(n);
      items.push({ id, name, price, power });
    }
    res.json(items);
  }));

  app.post('/api/alliances', auth, asyncRoute(async (req, res) => {
    const name = String(req.body.name || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    if (name.length < 2) return res.status(400).json({ error: 'Tên liên minh cần ít nhất 2 ký tự' });
    if (await allianceOfUser(req.uid)) return res.status(400).json({ error: 'Bạn đã ở trong một liên minh' });
    await balanceOf(req.uid);
    if (!(await takeCoins(req.uid, ALLIANCE_CREATE_COST))) {
      return res.status(400).json({ error: `Cần ${fmtVN(ALLIANCE_CREATE_COST)} ${CURRENCY} để lập liên minh` });
    }
    const r = await run("INSERT INTO convs(type,title,created_by,created) VALUES('alliance',?,?,?)", name, req.uid, Date.now());
    const cid = Number(r.lastInsertRowid);
    await run('INSERT INTO members(conv_id,user_id) VALUES(?,?)', cid, req.uid);
    await run('INSERT INTO alliances(conv_id,name,leader_id,created,last_attack,is_bot) VALUES(?,?,?,?,0,0)', cid, name, req.uid, Date.now());
    sendUser(req.uid, { type: 'conv', conv: cid });
    res.json({ id: cid, name });
  }));

  app.get('/api/alliances/:id', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    const a = await q1('SELECT * FROM alliances WHERE conv_id=?', cid);
    if (!a) return res.status(404).json({ error: 'Không tìm thấy liên minh' });
    const wh = await q('SELECT item_id, qty FROM alliance_warehouse WHERE alliance_id=? AND qty>0', cid);
    const warehouse = wh.map(r => {
      const i = itemInfo(Number(r.item_id));
      return { id: i.id, name: i.name, qty: Number(r.qty), power: i.power, total: i.power * Number(r.qty) };
    }).sort((x, y) => y.total - x.total);
    const members = await q(
      `SELECT u.id, u.name, u.avatar, COALESCE(c.coins,0) AS coins,
       (SELECT 1 FROM bot_players bp WHERE bp.user_id=u.id) AS bot
       FROM members m JOIN users u ON u.id=m.user_id
       LEFT JOIN alliance_contrib c ON c.alliance_id=m.conv_id AND c.user_id=m.user_id
       WHERE m.conv_id=? ORDER BY coins DESC, u.id ASC`,
      cid
    );
    const logs = await q('SELECT text, created FROM alliance_log WHERE alliance_id=? ORDER BY id DESC LIMIT 15', cid);
    const mine = await isMember(cid, req.uid);
    const my = await q1('SELECT coins FROM alliance_contrib WHERE alliance_id=? AND user_id=?', cid, req.uid);
    res.json({
      id: cid, name: a.name, is_bot: !!Number(a.is_bot), leader: Number(a.leader_id),
      power: await alliancePower(cid), warehouse,
      members: members.map((m, i) => ({
        id: Number(m.id), name: m.name, avatar: m.avatar || null,
        coins: Number(m.coins), bot: !!m.bot, rank: i + 1
      })),
      logs: logs.map(l => ({ text: l.text, created: Number(l.created) })),
      isMember: mine, myCoins: Number(my?.coins || 0),
      cooldownUntil: Number(a.last_attack) + ALLIANCE_COOLDOWN_MS
    });
  }));

  app.post('/api/alliances/:id/join', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await q1('SELECT 1 AS x FROM alliances WHERE conv_id=?', cid))) return res.status(404).json({ error: 'Không tìm thấy liên minh' });
    if (await allianceOfUser(req.uid)) return res.status(400).json({ error: 'Bạn đã ở trong một liên minh, hãy rời trước' });
    const count = await q1('SELECT COUNT(*) AS n FROM members WHERE conv_id=?', cid);
    if (Number(count.n) >= ALLIANCE_MAX_MEMBERS) return res.status(400).json({ error: 'Liên minh đã đủ thành viên' });
    await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', cid, req.uid);
    sendUser(req.uid, { type: 'conv', conv: cid });
    res.json({ ok: true });
  }));

  app.post('/api/alliances/:id/leave', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isMember(cid, req.uid))) return res.status(400).json({ error: 'Bạn không ở trong liên minh này' });
    await run('DELETE FROM members WHERE conv_id=? AND user_id=?', cid, req.uid);
    const a = await q1('SELECT leader_id FROM alliances WHERE conv_id=?', cid);
    if (Number(a?.leader_id) === Number(req.uid)) {
      // Trao quyền trưởng liên minh cho người thật đóng góp nhiều nhất.
      const next = await q1(
        `SELECT m.user_id FROM members m
         LEFT JOIN alliance_contrib c ON c.alliance_id=m.conv_id AND c.user_id=m.user_id
         WHERE m.conv_id=? AND m.user_id NOT IN (SELECT user_id FROM bot_players)
         ORDER BY COALESCE(c.coins,0) DESC LIMIT 1`,
        cid
      );
      if (next) await run('UPDATE alliances SET leader_id=? WHERE conv_id=?', next.user_id, cid);
    }
    sendUser(req.uid, { type: 'conv', conv: cid });
    res.json({ ok: true });
  }));

  app.post('/api/alliances/:id/buy', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    const item = Math.floor(Number(req.body.item));
    const qty = Math.floor(Number(req.body.qty) || 1);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Bạn không ở trong liên minh này' });
    if (!validItem(item)) return res.status(400).json({ error: 'Vật dụng không hợp lệ' });
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 1000) return res.status(400).json({ error: 'Số lượng từ 1 đến 1000' });
    const info = itemInfo(item);
    const total = info.price * qty;
    await balanceOf(req.uid);
    if (!(await takeCoins(req.uid, total))) return res.status(400).json({ error: 'Số dư không đủ' });
    await addToWarehouse(cid, req.uid, item, qty, total);
    const me = await q1('SELECT name FROM users WHERE id=?', req.uid);
    await logAlliance(cid, `${me?.name || 'Thành viên'} góp ${qty} × ${info.name} (${fmtVN(total)} ${CURRENCY})`);
    res.json({ balance: await balanceOf(req.uid), power: await alliancePower(cid) });
  }));

  app.post('/api/alliances/:id/attack', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id), targetId = Number(req.body.target);
    if (!(await isMember(cid, req.uid))) return res.status(403).json({ error: 'Bạn không ở trong liên minh này' });
    const att = await q1('SELECT * FROM alliances WHERE conv_id=?', cid);
    const def = await q1('SELECT * FROM alliances WHERE conv_id=?', targetId);
    if (!att || !def || targetId === cid) return res.status(400).json({ error: 'Liên minh mục tiêu không hợp lệ' });
    const wait = Number(att.last_attack) + ALLIANCE_COOLDOWN_MS - Date.now();
    if (wait > 0) return res.status(400).json({ error: `Liên minh cần nghỉ thêm ${Math.ceil(wait / 60000)} phút trước khi đánh tiếp` });
    res.json(await allianceBattle(att, def));
  }));

  app.get('/api/vapid', (req, res) => res.json({ key: VAPID.publicKey }));

  app.post('/api/push', auth, asyncRoute(async (req, res) => {
    const subscription = req.body.subscription;
    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return res.status(400).json({ error: 'Đăng ký thông báo không hợp lệ' });
    }
    await run('INSERT OR REPLACE INTO push(endpoint,user_id,sub) VALUES(?,?,?)', subscription.endpoint, req.uid, JSON.stringify(subscription));
    res.json({ ok: true });
  }));

  app.get('/api/push/status', auth, asyncRoute(async (req, res) => {
    const devices = await q('SELECT endpoint FROM push WHERE user_id=?', req.uid);
    res.json({ ok: true, devices: devices.length });
  }));

  app.get('/api/calls/ice', auth, (req, res) => {
    const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
    if (process.env.TURN_URL && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
      iceServers.push({
        urls: process.env.TURN_URL.split(',').map(x => x.trim()),
        username: process.env.TURN_USERNAME,
        credential: process.env.TURN_CREDENTIAL
      });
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
            const peers = await q('SELECT user_id FROM members WHERE conv_id=? AND user_id!=?', cid, uid);
            peers.forEach(peer => sendUser(peer.user_id, { type: 'typing', conv: cid, user: uid }));
            return;
          }

          const allowed = ['call-offer','call-answer','call-ice','call-end','call-reject','call-busy'];
          if (!allowed.includes(msg.type)) return;

          const cid = Number(msg.conv);
          if (!Number.isSafeInteger(cid) || !(await isMember(cid, uid))) return;
          const conv = await q1('SELECT type FROM convs WHERE id=?', cid);
          if (!conv || conv.type !== 'dm') return;

          const peers = await q('SELECT user_id FROM members WHERE conv_id=? AND user_id!=?', cid, uid);
          if (peers.length !== 1) return;

          const payload = { type: msg.type, conv: cid, from: uid, mode: msg.mode === 'video' ? 'video' : 'audio' };
          if (typeof msg.sdp === 'string') payload.sdp = msg.sdp.slice(0, 200000);
          if (msg.candidate && typeof msg.candidate === 'object') payload.candidate = msg.candidate;
          peers.forEach(peer => sendUser(peer.user_id, payload));
        } catch (err) {
          console.error('WebSocket message error:', err);
        }
      });

      ws.on('close', () => {
        clients.get(uid)?.delete(ws);
        if (clients.get(uid)?.size === 0) clients.delete(uid);
      });
    } catch (err) {
      console.error('WebSocket error:', err);
      ws.close();
    }
  });

  setInterval(() => {
    checkReminders().catch(err => console.error('[BOT REMINDER]', err));
  }, 15000);
  checkReminders().catch(err => console.error('[BOT REMINDER]', err));

  setInterval(() => {
    settleFootballBets().catch(err => console.error('[FOOTBALL SETTLE]', err));
  }, 60000);

  setInterval(() => {
    wss.clients.forEach(ws => {
      if (!ws.isAlive) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  server.listen(PORT, () => {
    console.log(`Trò chuyện đang chạy tại cổng ${PORT}`);
    console.log(`${BOT_NAME} đã sẵn sàng.`);
  });
}

main().catch(err => {
  console.error('Không thể khởi động máy chủ:', err);
  process.exit(1);
});
