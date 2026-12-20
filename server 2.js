// Trò chuyện – máy chủ nhắn tin: đăng nhập OTP, chat 1-1 + nhóm, gửi ảnh, WebSocket, Web Push.
const express = require('express');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const webpush = require('web-push');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const CC = process.env.DEFAULT_COUNTRY_CODE || '84';       // 0912... -> 84912...
const DEV_OTP = process.env.DEV_SHOW_OTP === '1';            // chỉ để thử: trả mã OTP trong phản hồi
fs.mkdirSync(path.join(DATA, 'uploads'), { recursive: true });

const db = new DatabaseSync(path.join(DATA, 'chat.db'));
db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, phone TEXT UNIQUE, name TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS otps(phone TEXT PRIMARY KEY, hash TEXT, exp INTEGER, tries INTEGER DEFAULT 0, sent INTEGER);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id INTEGER, created INTEGER);
CREATE TABLE IF NOT EXISTS convs(id INTEGER PRIMARY KEY, type TEXT, title TEXT, dm_key TEXT UNIQUE, created_by INTEGER, created INTEGER);
CREATE TABLE IF NOT EXISTS members(conv_id INTEGER, user_id INTEGER, last_read INTEGER DEFAULT 0, PRIMARY KEY(conv_id,user_id));
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, conv_id INTEGER, sender_id INTEGER, text TEXT, image TEXT, created INTEGER);
CREATE INDEX IF NOT EXISTS msg_conv ON messages(conv_id,id);
CREATE TABLE IF NOT EXISTS push(endpoint TEXT PRIMARY KEY, user_id INTEGER, sub TEXT);
`);
const q = (sql, ...a) => db.prepare(sql).all(...a);
const q1 = (sql, ...a) => db.prepare(sql).get(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

// Khóa VAPID cho Web Push (tạo một lần)
const vf = path.join(DATA, 'vapid.json');
if (!fs.existsSync(vf)) fs.writeFileSync(vf, JSON.stringify(webpush.generateVAPIDKeys()));
const VAPID = JSON.parse(fs.readFileSync(vf, 'utf8'));
webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', VAPID.publicKey, VAPID.privateKey);

function normPhone(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1); else if (d.startsWith('0')) d = CC + d.slice(1);
  return /^\d{9,15}$/.test(d) ? d : null;
}
async function sendSms(phone, text) {
  const { TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM } = process.env;
  if (TWILIO_SID && TWILIO_TOKEN && TWILIO_FROM) {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: '+' + phone, From: TWILIO_FROM, Body: text }) });
    if (!r.ok) throw new Error('SMS lỗi ' + r.status);
  } else console.log(`[SMS giả lập] +${phone}: ${text}`);
}

const app = express();
app.use(express.json({ limit: '100kb' }));
// Chỉ phục vụ đúng các tệp giao diện (không lộ mã nguồn máy chủ)
const FILES = { '/': 'app.html', '/index.html': 'app.html', '/sw.js': 'sw.js', '/manifest.webmanifest': 'manifest.webmanifest', '/icon-192.png': 'icon-192.png', '/icon-512.png': 'icon-512.png' };
app.get(Object.keys(FILES), (req, res) => { if (req.path === '/sw.js') res.set('Service-Worker-Allowed', '/'); res.sendFile(path.join(__dirname, FILES[req.path])); });
app.use('/uploads', express.static(path.join(DATA, 'uploads'), { maxAge: '7d', setHeaders: r => r.setHeader('X-Content-Type-Options', 'nosniff') }));

const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch(e => { console.error(e); res.status(500).json({ error: 'Lỗi máy chủ' }); });
function auth(req, res, next) {
  const t = (req.get('Authorization') || '').replace('Bearer ', '');
  const s = t && q1('SELECT user_id FROM sessions WHERE hash=?', sha(t));
  if (!s) return res.status(401).json({ error: 'Chưa đăng nhập' });
  req.uid = s.user_id; next();
}
const pub = (u) => u && { id: u.id, name: u.name || ('+' + u.phone), phone: u.phone };

// ---- Đăng nhập bằng OTP
app.post('/api/otp', wrap(async (req, res) => {
  const phone = normPhone(req.body.phone);
  if (!phone) return res.status(400).json({ error: 'Số điện thoại không hợp lệ' });
  const o = q1('SELECT sent FROM otps WHERE phone=?', phone);
  if (o && Date.now() - o.sent < 30000) return res.status(429).json({ error: 'Vui lòng đợi 30 giây để gửi lại mã' });
  const code = String(crypto.randomInt(100000, 1000000));
  run('INSERT OR REPLACE INTO otps(phone,hash,exp,tries,sent) VALUES(?,?,?,0,?)', phone, sha(phone + code), Date.now() + 5 * 60000, Date.now());
  await sendSms(phone, `Mã đăng nhập Trò chuyện: ${code}`);
  res.json({ ok: true, phone, ...(DEV_OTP ? { devCode: code } : {}) });
}));
app.post('/api/verify', wrap(async (req, res) => {
  const phone = normPhone(req.body.phone), code = String(req.body.code || '');
  const o = phone && q1('SELECT * FROM otps WHERE phone=?', phone);
  if (!o || o.exp < Date.now() || o.tries >= 5) return res.status(400).json({ error: 'Mã hết hạn, hãy gửi lại mã' });
  if (o.hash !== sha(phone + code)) { run('UPDATE otps SET tries=tries+1 WHERE phone=?', phone); return res.status(400).json({ error: 'Mã không đúng' }); }
  run('UPDATE otps SET exp=0 WHERE phone=?', phone);
  let u = q1('SELECT * FROM users WHERE phone=?', phone);
  if (!u) { run('INSERT INTO users(phone,name,created) VALUES(?,?,?)', phone, String(req.body.name || '').slice(0, 40), Date.now()); u = q1('SELECT * FROM users WHERE phone=?', phone); }
  const token = crypto.randomBytes(32).toString('hex');
  run('INSERT INTO sessions(hash,user_id,created) VALUES(?,?,?)', sha(token), u.id, Date.now());
  res.json({ token, user: pub(u), isNew: !u.name });
}));
app.get('/api/me', auth, (req, res) => res.json(pub(q1('SELECT * FROM users WHERE id=?', req.uid))));
app.put('/api/me', auth, (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 40);
  if (!name) return res.status(400).json({ error: 'Tên không được để trống' });
  run('UPDATE users SET name=? WHERE id=?', name, req.uid); res.json(pub(q1('SELECT * FROM users WHERE id=?', req.uid)));
});
app.post('/api/logout', auth, (req, res) => { run('DELETE FROM sessions WHERE hash=?', sha(req.get('Authorization').replace('Bearer ', ''))); res.json({ ok: true }); });

// ---- Cuộc trò chuyện
const isMember = (cid, uid) => !!q1('SELECT 1 x FROM members WHERE conv_id=? AND user_id=?', cid, uid);
function convView(c, uid) {
  const members = q('SELECT u.* FROM members m JOIN users u ON u.id=m.user_id WHERE m.conv_id=?', c.id).map(pub);
  const last = q1('SELECT m.*,u.name sname FROM messages m LEFT JOIN users u ON u.id=m.sender_id WHERE conv_id=? ORDER BY m.id DESC LIMIT 1', c.id);
  const lr = q1('SELECT last_read FROM members WHERE conv_id=? AND user_id=?', c.id, uid)?.last_read || 0;
  const unread = q1('SELECT COUNT(*) n FROM messages WHERE conv_id=? AND id>? AND sender_id!=?', c.id, lr, uid).n;
  const other = c.type === 'dm' ? members.find(m => m.id !== uid) : null;
  return { id: c.id, type: c.type, title: c.type === 'dm' ? (other ? other.name : 'Tôi') : c.title, members, unread,
    last: last && { id: last.id, text: last.text, image: !!last.image, created: last.created, sender: last.sender_id === uid ? 'Bạn' : last.sname } };
}
app.get('/api/convs', auth, (req, res) => {
  const rows = q('SELECT c.* FROM convs c JOIN members m ON m.conv_id=c.id WHERE m.user_id=?', req.uid);
  const out = rows.map(c => convView(c, req.uid)).sort((a, b) => (b.last?.created || 0) - (a.last?.created || 0));
  res.json(out);
});
app.post('/api/convs', auth, (req, res) => {
  const phones = (req.body.phones || []).map(normPhone).filter(Boolean);
  const users = [...new Set(phones)].map(p => q1('SELECT * FROM users WHERE phone=?', p));
  const missing = phones.filter((p, i) => !users[i]);
  if (missing.length) return res.status(404).json({ error: 'Chưa có tài khoản: +' + missing.join(', +') + '. Hãy mời họ cài ứng dụng.' });
  const ids = [...new Set([req.uid, ...users.map(u => u.id)])];
  if (req.body.type === 'group') {
    const title = String(req.body.title || '').trim().slice(0, 40);
    if (!title || ids.length < 2) return res.status(400).json({ error: 'Nhóm cần tên và ít nhất 1 thành viên khác' });
    const r = run('INSERT INTO convs(type,title,created_by,created) VALUES(?,?,?,?)', 'group', title, req.uid, Date.now());
    ids.forEach(i => run('INSERT INTO members(conv_id,user_id) VALUES(?,?)', r.lastInsertRowid, i));
    const c = q1('SELECT * FROM convs WHERE id=?', r.lastInsertRowid); broadcastConv(c.id); return res.json(convView(c, req.uid));
  }
  const other = ids.find(i => i !== req.uid) || req.uid, key = [req.uid, other].sort((a, b) => a - b).join('-');
  let c = q1('SELECT * FROM convs WHERE dm_key=?', key);
  if (!c) {
    const r = run('INSERT INTO convs(type,dm_key,created_by,created) VALUES(?,?,?,?)', 'dm', key, req.uid, Date.now());
    [...new Set([req.uid, other])].forEach(i => run('INSERT INTO members(conv_id,user_id) VALUES(?,?)', r.lastInsertRowid, i));
    c = q1('SELECT * FROM convs WHERE id=?', r.lastInsertRowid);
  }
  res.json(convView(c, req.uid));
});
app.get('/api/convs/:id/messages', auth, (req, res) => {
  const cid = +req.params.id; if (!isMember(cid, req.uid)) return res.status(403).json({ error: 'Không có quyền' });
  const before = +req.query.before || 9e15;
  const rows = q('SELECT * FROM messages WHERE conv_id=? AND id<? ORDER BY id DESC LIMIT 50', cid, before).reverse();
  res.json(rows.map(msgView));
});
const msgView = (m) => ({ id: m.id, conv: m.conv_id, sender: m.sender_id, text: m.text, image: m.image, created: m.created });
app.post('/api/convs/:id/read', auth, (req, res) => {
  const cid = +req.params.id; if (!isMember(cid, req.uid)) return res.status(403).json({});
  const m = q1('SELECT MAX(id) id FROM messages WHERE conv_id=?', cid);
  run('UPDATE members SET last_read=? WHERE conv_id=? AND user_id=?', m.id || 0, cid, req.uid); res.json({ ok: true });
});

// ---- Ảnh (nhận dữ liệu thô, tối đa 6MB, chỉ jpg/png/webp/gif)
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
app.post('/api/upload', auth, express.raw({ type: Object.keys(EXT), limit: '6mb' }), (req, res) => {
  const ext = EXT[req.get('Content-Type')?.split(';')[0]];
  if (!ext || !Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'Chỉ nhận ảnh JPG, PNG, WEBP, GIF dưới 6MB' });
  const name = crypto.randomBytes(16).toString('hex') + '.' + ext;
  fs.writeFileSync(path.join(DATA, 'uploads', name), req.body); res.json({ url: '/uploads/' + name });
});

// ---- Gửi tin + realtime
const clients = new Map(); // userId -> Set<ws>
function toUser(uid, payload) { (clients.get(uid) || []).forEach(ws => ws.readyState === 1 && ws.send(JSON.stringify(payload))); }
function broadcastConv(cid) { q('SELECT user_id FROM members WHERE conv_id=?', cid).forEach(m => toUser(m.user_id, { type: 'conv', id: cid })); }
async function pushTo(uid, payload) {
  for (const s of q('SELECT * FROM push WHERE user_id=?', uid)) {
    try { await webpush.sendNotification(JSON.parse(s.sub), JSON.stringify(payload)); }
    catch (e) { if ([404, 410].includes(e.statusCode)) run('DELETE FROM push WHERE endpoint=?', s.endpoint); }
  }
}
app.post('/api/convs/:id/messages', auth, wrap(async (req, res) => {
  const cid = +req.params.id; if (!isMember(cid, req.uid)) return res.status(403).json({ error: 'Không có quyền' });
  const text = String(req.body.text || '').slice(0, 4000).trim();
  const image = /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp|gif)$/.test(req.body.image || '') ? req.body.image : null;
  if (!text && !image) return res.status(400).json({ error: 'Tin nhắn trống' });
  const r = run('INSERT INTO messages(conv_id,sender_id,text,image,created) VALUES(?,?,?,?,?)', cid, req.uid, text, image, Date.now());
  const msg = msgView(q1('SELECT * FROM messages WHERE id=?', r.lastInsertRowid));
  const sender = q1('SELECT * FROM users WHERE id=?', req.uid);
  const conv = q1('SELECT * FROM convs WHERE id=?', cid);
  for (const m of q('SELECT user_id FROM members WHERE conv_id=?', cid)) {
    toUser(m.user_id, { type: 'message', msg });
    if (m.user_id !== req.uid && !(clients.get(m.user_id)?.size))
      pushTo(m.user_id, { title: conv.type === 'group' ? `${pub(sender).name} · ${conv.title}` : pub(sender).name, body: text || '📷 Ảnh', conv: cid });
  }
  res.json(msg);
}));

app.get('/api/vapid', (req, res) => res.json({ key: VAPID.publicKey }));
app.post('/api/push', auth, (req, res) => {
  const s = req.body.subscription; if (!s?.endpoint) return res.status(400).json({});
  run('INSERT OR REPLACE INTO push(endpoint,user_id,sub) VALUES(?,?,?)', s.endpoint, req.uid, JSON.stringify(s)); res.json({ ok: true });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', (ws, req) => {
  const t = new URL(req.url, 'http://x').searchParams.get('token');
  const s = t && q1('SELECT user_id FROM sessions WHERE hash=?', sha(t));
  if (!s) return ws.close(4401);
  const uid = s.user_id; if (!clients.has(uid)) clients.set(uid, new Set()); clients.get(uid).add(ws);
  ws.isAlive = true; ws.on('pong', () => ws.isAlive = true);
  ws.on('message', (d) => { // báo "đang nhập"
    try { const m = JSON.parse(d); if (m.type === 'typing' && isMember(+m.conv, uid))
      q('SELECT user_id FROM members WHERE conv_id=? AND user_id!=?', +m.conv, uid).forEach(x => toUser(x.user_id, { type: 'typing', conv: +m.conv, user: uid })); } catch (e) {}
  });
  ws.on('close', () => { clients.get(uid)?.delete(ws); });
});
setInterval(() => wss.clients.forEach(ws => { if (!ws.isAlive) return ws.terminate(); ws.isAlive = false; ws.ping(); }), 30000);
server.listen(PORT, () => console.log(`Trò chuyện chạy tại http://localhost:${PORT}`));
