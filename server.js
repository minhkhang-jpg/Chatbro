
// TRÒ CHUYỆN - SERVER
// Đăng nhập, đăng ký, chat cá nhân, chat nhóm, gửi ảnh,
// WebSocket và Web Push. Hỗ trợ Turso hoặc SQLite.

const express = require('express');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const webpush = require('web-push');

const PORT = process.env.PORT || 3000;
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const CC = process.env.DEFAULT_COUNTRY_CODE || '84';
const REMOTE = !!process.env.TURSO_DATABASE_URL;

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

const q = async (sql, ...a) =>
  plain(await db.execute({ sql, args: a }));

const q1 = async (sql, ...a) => (await q(sql, ...a))[0];

const run = async (sql, ...a) => {
  const r = await db.execute({ sql, args: a });
  return { lastInsertRowid: Number(r.lastInsertRowid || 0) };
};

const sha = s =>
  crypto.createHash('sha256').update(s).digest('hex');

const rnd = n => crypto.randomBytes(n).toString('hex');

const scrypt = (pw, salt) => new Promise((ok, no) =>
  crypto.scrypt(pw, salt, 32, (e, k) => e ? no(e) : ok(k))
);

async function hashPw(pw) {
  const salt = crypto.randomBytes(16);
  return salt.toString('hex') + ':' +
    (await scrypt(pw, salt)).toString('hex');
}

async function checkPw(pw, stored) {
  try {
    if (typeof stored !== 'string') return false;

    const parts = stored.split(':');
    if (parts.length !== 2) return false;

    const [s, h] = parts;
    const salt = Buffer.from(s, 'hex');
    const expected = Buffer.from(h, 'hex');

    if (salt.length !== 16 || expected.length !== 32) {
      return false;
    }

    const actual = await scrypt(pw, salt);
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, phone TEXT UNIQUE, name TEXT, created INTEGER, pass TEXT, email TEXT)`,
  `CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id INTEGER, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS convs(id INTEGER PRIMARY KEY, type TEXT, title TEXT, dm_key TEXT UNIQUE, created_by INTEGER, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS members(conv_id INTEGER, user_id INTEGER, last_read INTEGER DEFAULT 0, PRIMARY KEY(conv_id,user_id))`,
  `CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, conv_id INTEGER, sender_id INTEGER, text TEXT, image TEXT, created INTEGER)`,
  `CREATE INDEX IF NOT EXISTS msg_conv ON messages(conv_id,id)`,
  `CREATE TABLE IF NOT EXISTS push(endpoint TEXT PRIMARY KEY, user_id INTEGER, sub TEXT)`,
  `CREATE TABLE IF NOT EXISTS uploads(name TEXT PRIMARY KEY, type TEXT, data BLOB, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT)`,
  `CREATE TABLE IF NOT EXISTS resets(phone TEXT PRIMARY KEY, hash TEXT, exp INTEGER, tries INTEGER DEFAULT 0, sent INTEGER)`
];

function normPhone(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('0')) d = CC + d.slice(1);
  return /^\d{9,15}$/.test(d) ? d : null;
}

async function sendMail(to, subject, text) {
  const url = process.env.MAIL_WEBHOOK_URL;
  const secret = process.env.MAIL_SECRET;

  if (!url) {
    console.log(`[EMAIL giả lập] tới ${to}: ${text}`);
    return;
  }

  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ secret, to, subject, text }),
    redirect: 'follow'
  });

  const t = (await r.text()).trim();
  if (!r.ok || t !== 'ok') {
    throw new Error('Gửi email lỗi: ' + t.slice(0, 80));
  }
}

const EMAIL_RE = /^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/;
const clients = new Map();

const toUser = (uid, payload) =>
  (clients.get(uid) || []).forEach(ws => {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  });

const pub = u => u && ({
  id: u.id,
  name: u.name || ('+' + u.phone),
  phone: u.phone
});

const isMember = async (cid, uid) =>
  !!(await q1(
    'SELECT 1 x FROM members WHERE conv_id=? AND user_id=?',
    cid, uid
  ));

async function main() {
  await db.batch(SCHEMA.map(sql => ({ sql, args: [] })), 'write');

  try {
    await db.execute('ALTER TABLE users ADD COLUMN pass TEXT');
  } catch (e) {}

  try {
    await db.execute('ALTER TABLE users ADD COLUMN email TEXT');
  } catch (e) {}

  await run(`
    DELETE FROM sessions
    WHERE user_id IN (
      SELECT id FROM users WHERE pass IS NULL
    )
  `);

  await run(`
    UPDATE users
    SET phone='old-'||id||'-'||phone
    WHERE pass IS NULL AND phone NOT LIKE 'old-%'
  `);

  // Giữ VAPID cố định qua các lần khởi động.
  let kv = await q1(`SELECT v FROM kv WHERE k='vapid'`);

  if (!kv) {
    await run(
      `INSERT OR IGNORE INTO kv(k,v) VALUES('vapid',?)`,
      JSON.stringify(webpush.generateVAPIDKeys())
    );
    kv = await q1(`SELECT v FROM kv WHERE k='vapid'`);
  }

  const VAPID = JSON.parse(kv.v);

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
    VAPID.publicKey,
    VAPID.privateKey
  );

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  const FILES = {
    '/': 'app.html',
    '/index.html': 'app.html',
    '/sw.js': 'sw.js',
    '/manifest.webmanifest': 'manifest.webmanifest',
    '/icon-192.png': 'icon-192.png',
    '/icon-512.png': 'icon-512.png'
  };

  app.get(Object.keys(FILES), (req, res) => {
    if (req.path === '/sw.js') {
      res.set('Service-Worker-Allowed', '/');
      res.set('Cache-Control', 'no-cache');
    }
    res.sendFile(path.join(__dirname, FILES[req.path]));
  });

  app.get('/healthz', (req, res) => res.send('ok'));

  const wrap = fn => (req, res) =>
    Promise.resolve(fn(req, res)).catch(e => {
      console.error(e);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Lỗi máy chủ' });
      }
    });

  const auth = (req, res, next) => {
    const t = (req.get('Authorization') || '').replace('Bearer ', '');

    Promise.resolve(
      t && q1('SELECT user_id FROM sessions WHERE hash=?', sha(t))
    ).then(s => {
      if (!s) {
        return res.status(401).json({ error: 'Chưa đăng nhập' });
      }
      req.uid = s.user_id;
      next();
    }).catch(e => {
      console.error(e);
      res.status(500).json({ error: 'Lỗi máy chủ' });
    });
  };

  // Lấy ảnh.
  app.get('/uploads/:name', wrap(async (req, res) => {
    if (!/^[a-f0-9]{32}\.(jpg|png|webp|gif)$/.test(req.params.name)) {
      return res.sendStatus(404);
    }

    const u = await q1(
      'SELECT type,data FROM uploads WHERE name=?',
      req.params.name
    );

    if (!u) return res.sendStatus(404);

    res.set({
      'Content-Type': u.type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff'
    });

    res.send(Buffer.from(u.data));
  }));

  const EXT = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif'
  };

  app.post(
    '/api/upload',
    auth,
    express.raw({ type: Object.keys(EXT), limit: '4mb' }),
    wrap(async (req, res) => {
      const type = req.get('Content-Type')?.split(';')[0];
      const ext = EXT[type];

      if (!ext || !Buffer.isBuffer(req.body) || !req.body.length) {
        return res.status(400).json({
          error: 'Chỉ nhận ảnh JPG, PNG, WEBP, GIF dưới 4MB'
        });
      }

      const name = rnd(16) + '.' + ext;

      await run(
        'INSERT INTO uploads(name,type,data,created) VALUES(?,?,?,?)',
        name, type, req.body, Date.now()
      );

      res.json({ url: '/uploads/' + name });
    })
  );

  // Đăng ký và đăng nhập.
  const tries = new Map();

  const limited = key => {
    const t = tries.get(key);
    return t && t.until > Date.now() && t.n >= 8;
  };

  const fail = key => {
    const t = tries.get(key);
    const now = Date.now();

    if (!t || t.until < now) {
      tries.set(key, { n: 1, until: now + 15 * 60000 });
    } else {
      t.n++;
    }
  };

  async function issue(u, res, extra = {}) {
    const token = crypto.randomBytes(32).toString('hex');

    await run(
      'INSERT INTO sessions(hash,user_id,created) VALUES(?,?,?)',
      sha(token), u.id, Date.now()
    );

    res.json({ token, user: pub(u), ...extra });
  }

  app.post('/api/register', wrap(async (req, res) => {
    const phone = normPhone(req.body.phone);
    const password = String(req.body.password || '');
    const name = String(req.body.name || '').trim().slice(0, 40);

    if (!phone) {
      return res.status(400).json({ error: 'Số điện thoại không hợp lệ' });
    }

    if (!name) {
      return res.status(400).json({ error: 'Hãy nhập tên của bạn' });
    }

    const email = String(req.body.email || '').trim().toLowerCase();

    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({
        error: 'Hãy nhập email hợp lệ (dùng khi quên mật khẩu)'
      });
    }

    if (password.length < 6 || password.length > 100) {
      return res.status(400).json({
        error: 'Mật khẩu cần từ 6 ký tự'
      });
    }

    if (await q1('SELECT 1 x FROM users WHERE phone=?', phone)) {
      return res.status(409).json({
        error: 'Số này đã có tài khoản, hãy đăng nhập'
      });
    }

    await run(
      'INSERT INTO users(phone,name,pass,email,created) VALUES(?,?,?,?,?)',
      phone, name, await hashPw(password), email, Date.now()
    );

    await issue(
      await q1('SELECT * FROM users WHERE phone=?', phone),
      res
    );
  }));

  app.post('/api/login', wrap(async (req, res) => {
    const phone = normPhone(req.body.phone);
    const password = String(req.body.password || '');
    const key = phone + '|' + req.ip;

    if (limited(key)) {
      return res.status(429).json({
        error: 'Sai quá nhiều lần, hãy thử lại sau 15 phút'
      });
    }

    const u = phone && await q1(
      'SELECT * FROM users WHERE phone=?',
      phone
    );

    if (!u || !u.pass || !(await checkPw(password, u.pass))) {
      fail(key);
      return res.status(400).json({
        error: 'Sai số điện thoại hoặc mật khẩu'
      });
    }

    tries.delete(key);
    await issue(u, res);
  }));

  // Quên mật khẩu.
  app.post('/api/forgot', wrap(async (req, res) => {
    const phone = normPhone(req.body.phone);

    const generic = {
      ok: true,
      message: 'Nếu số này có email khôi phục, mã đã được gửi. Hãy kiểm tra hộp thư (cả mục Spam).'
    };

    if (!phone) {
      return res.status(400).json({
        error: 'Số điện thoại không hợp lệ'
      });
    }

    const r0 = await q1(
      'SELECT sent FROM resets WHERE phone=?',
      phone
    );

    if (r0 && Date.now() - r0.sent < 30000) {
      return res.status(429).json({
        error: 'Vui lòng đợi 30 giây để gửi lại mã'
      });
    }

    const u = await q1(
      'SELECT * FROM users WHERE phone=?',
      phone
    );

    if (u && u.email) {
      const code = String(crypto.randomInt(100000, 1000000));

      await run(
        'INSERT OR REPLACE INTO resets(phone,hash,exp,tries,sent) VALUES(?,?,?,0,?)',
        phone, sha(phone + code), Date.now() + 10 * 60000, Date.now()
      );

      try {
        await sendMail(
          u.email,
          'Mã đặt lại mật khẩu Trò chuyện',
          `Mã đặt lại mật khẩu của bạn là ${code}. Mã có hiệu lực 10 phút. Nếu không phải bạn yêu cầu, hãy bỏ qua email này.`
        );
      } catch (e) {
        console.error(e.message);
        return res.status(502).json({
          error: 'Chưa gửi được email, hãy thử lại sau'
        });
      }
    }

    res.json(generic);
  }));

  app.post('/api/reset', wrap(async (req, res) => {
    const phone = normPhone(req.body.phone);
    const code = String(req.body.code || '');
    const password = String(req.body.password || '');

    if (password.length < 6 || password.length > 100) {
      return res.status(400).json({
        error: 'Mật khẩu mới cần từ 6 ký tự'
      });
    }

    const r = phone && await q1(
      'SELECT * FROM resets WHERE phone=?',
      phone
    );

    if (!r || r.exp < Date.now() || r.tries >= 5) {
      return res.status(400).json({
        error: 'Mã hết hạn, hãy gửi lại mã'
      });
    }

    if (r.hash !== sha(phone + code)) {
      await run(
        'UPDATE resets SET tries=tries+1 WHERE phone=?',
        phone
      );

      return res.status(400).json({ error: 'Mã không đúng' });
    }

    const u = await q1(
      'SELECT * FROM users WHERE phone=?',
      phone
    );

    if (!u) {
      return res.status(400).json({
        error: 'Mã hết hạn, hãy gửi lại mã'
      });
    }

    await run('UPDATE resets SET exp=0 WHERE phone=?', phone);
    await run(
      'UPDATE users SET pass=? WHERE id=?',
      await hashPw(password), u.id
    );

    await run('DELETE FROM sessions WHERE user_id=?', u.id);
    tries.delete(phone + '|' + req.ip);

    await issue(u, res);
  }));

  app.put('/api/me/email', auth, wrap(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const u = await q1(
      'SELECT * FROM users WHERE id=?',
      req.uid
    );

    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Email không hợp lệ' });
    }

    if (!u.pass || !(await checkPw(String(req.body.password || ''), u.pass))) {
      return res.status(400).json({
        error: 'Mật khẩu hiện tại không đúng'
      });
    }

    await run(
      'UPDATE users SET email=? WHERE id=?',
      email, req.uid
    );

    res.json({ ok: true, email });
  }));

  app.get('/api/me', auth, wrap(async (req, res) => {
    const u = await q1('SELECT * FROM users WHERE id=?', req.uid);
    res.json({ ...pub(u), email: u.email || '' });
  }));

  app.put('/api/me', auth, wrap(async (req, res) => {
    const name = String(req.body.name || '').trim().slice(0, 40);

    if (!name) {
      return res.status(400).json({
        error: 'Tên không được để trống'
      });
    }

    await run(
      'UPDATE users SET name=? WHERE id=?',
      name, req.uid
    );

    res.json(pub(await q1('SELECT * FROM users WHERE id=?', req.uid)));
  }));

  app.post('/api/logout', auth, wrap(async (req, res) => {
    await run(
      'DELETE FROM sessions WHERE hash=?',
      sha(req.get('Authorization').replace('Bearer ', ''))
    );

    res.json({ ok: true });
  }));

  // Cuộc trò chuyện.
  async function convView(c, uid) {
    const members = (
      await q(
        'SELECT u.* FROM members m JOIN users u ON u.id=m.user_id WHERE m.conv_id=?',
        c.id
      )
    ).map(pub);

    const last = await q1(
      'SELECT m.*,u.name sname FROM messages m LEFT JOIN users u ON u.id=m.sender_id WHERE conv_id=? ORDER BY m.id DESC LIMIT 1',
      c.id
    );

    const lr = (
      await q1(
        'SELECT last_read FROM members WHERE conv_id=? AND user_id=?',
        c.id, uid
      )
    )?.last_read || 0;

    const unread = (
      await q1(
        'SELECT COUNT(*) n FROM messages WHERE conv_id=? AND id>? AND sender_id!=?',
        c.id, lr, uid
      )
    ).n;

    const other = c.type === 'dm'
      ? members.find(m => m.id !== uid)
      : null;

    return {
      id: c.id,
      type: c.type,
      title: c.type === 'dm'
        ? (other ? other.name : 'Tôi')
        : c.title,
      members,
      unread,
      last: last && {
        id: last.id,
        text: last.text,
        image: !!last.image,
        created: last.created,
        sender: last.sender_id === uid ? 'Bạn' : last.sname
      }
    };
  }

  const broadcastConv = async cid =>
    (await q('SELECT user_id FROM members WHERE conv_id=?', cid))
      .forEach(m => toUser(m.user_id, { type: 'conv', id: cid }));

  app.get('/api/convs', auth, wrap(async (req, res) => {
    const rows = await q(
      'SELECT c.* FROM convs c JOIN members m ON m.conv_id=c.id WHERE m.user_id=?',
      req.uid
    );

    const out = await Promise.all(
      rows.map(c => convView(c, req.uid))
    );

    res.json(out.sort(
      (a, b) => (b.last?.created || 0) - (a.last?.created || 0)
    ));
  }));

  app.post('/api/convs', auth, wrap(async (req, res) => {
    const phones = (req.body.phones || [])
      .map(normPhone)
      .filter(Boolean);

    const uniq = [...new Set(phones)];

    const users = await Promise.all(
      uniq.map(p => q1('SELECT * FROM users WHERE phone=?', p))
    );

    const missing = uniq.filter((p, i) => !users[i]);

    if (missing.length) {
      return res.status(404).json({
        error: 'Chưa có tài khoản: +' + missing.join(', +') + '. Hãy mời họ cài ứng dụng.'
      });
    }

    const ids = [...new Set([req.uid, ...users.map(u => u.id)])];

    if (req.body.type === 'group') {
      const title = String(req.body.title || '').trim().slice(0, 40);

      if (!title || ids.length < 2) {
        return res.status(400).json({
          error: 'Nhóm cần tên và ít nhất 1 thành viên khác'
        });
      }

      const r = await run(
        'INSERT INTO convs(type,title,created_by,created) VALUES(?,?,?,?)',
        'group', title, req.uid, Date.now()
      );

      for (const i of ids) {
        await run(
          'INSERT INTO members(conv_id,user_id) VALUES(?,?)',
          r.lastInsertRowid, i
        );
      }

      const c = await q1(
        'SELECT * FROM convs WHERE id=?',
        r.lastInsertRowid
      );

      broadcastConv(c.id);
      return res.json(await convView(c, req.uid));
    }

    const other = ids.find(i => i !== req.uid) || req.uid;
    const key = [req.uid, other].sort((a, b) => a - b).join('-');

    let c = await q1(
      'SELECT * FROM convs WHERE dm_key=?',
      key
    );

    if (!c) {
      const r = await run(
        'INSERT INTO convs(type,dm_key,created_by,created) VALUES(?,?,?,?)',
        'dm', key, req.uid, Date.now()
      );

      for (const i of new Set([req.uid, other])) {
        await run(
          'INSERT INTO members(conv_id,user_id) VALUES(?,?)',
          r.lastInsertRowid, i
        );
      }

      c = await q1(
        'SELECT * FROM convs WHERE id=?',
        r.lastInsertRowid
      );
    }

    res.json(await convView(c, req.uid));
  }));

  const msgView = m => ({
    id: m.id,
    conv: m.conv_id,
    sender: m.sender_id,
    text: m.text,
    image: m.image,
    created: m.created
  });

  app.get('/api/convs/:id/messages', auth, wrap(async (req, res) => {
    const cid = +req.params.id;

    if (!(await isMember(cid, req.uid))) {
      return res.status(403).json({ error: 'Không có quyền' });
    }

    const before = +req.query.before || 9e15;

    const rows = (
      await q(
        'SELECT * FROM messages WHERE conv_id=? AND id<? ORDER BY id DESC LIMIT 50',
        cid, before
      )
    ).reverse();

    res.json(rows.map(msgView));
  }));

  app.post('/api/convs/:id/read', auth, wrap(async (req, res) => {
    const cid = +req.params.id;

    if (!(await isMember(cid, req.uid))) {
      return res.status(403).json({});
    }

    const m = await q1(
      'SELECT MAX(id) id FROM messages WHERE conv_id=?',
      cid
    );

    await run(
      'UPDATE members SET last_read=? WHERE conv_id=? AND user_id=?',
      m.id || 0, cid, req.uid
    );

    res.json({ ok: true });
  }));

  // WEB PUSH: GỬI VÀ GHI LOG CHI TIẾT.
  async function pushTo(uid, payload) {
    const subscriptions = await q(
      'SELECT * FROM push WHERE user_id=?',
      uid
    );

    console.log(
      `[PUSH] Người nhận ${uid}: ${subscriptions.length} thiết bị`
    );

    if (!subscriptions.length) {
      console.log('[PUSH] Người nhận chưa đăng ký thiết bị.');
      return;
    }

    for (const s of subscriptions) {
      try {
        const subscription = JSON.parse(s.sub);

        if (
          !subscription.endpoint ||
          !subscription.keys?.p256dh ||
          !subscription.keys?.auth
        ) {
          console.error('[PUSH] Subscription không hợp lệ:', s.endpoint);
          await run('DELETE FROM push WHERE endpoint=?', s.endpoint);
          continue;
        }

        const result = await webpush.sendNotification(
          subscription,
          JSON.stringify(payload),
          { TTL: 60 * 60 }
        );

        console.log(
          '[PUSH] Gửi thành công:',
          result.statusCode,
          'Người nhận:',
          uid
        );

      } catch (e) {
        console.error('[PUSH] Gửi thất bại:', {
          statusCode: e.statusCode,
          message: e.message,
          body: e.body
        });

        if ([404, 410].includes(e.statusCode)) {
          await run(
            'DELETE FROM push WHERE endpoint=?',
            s.endpoint
          );
          console.log('[PUSH] Đã xóa subscription hết hạn.');
        }
      }
    }
  }

  // Gửi tin nhắn.
  app.post('/api/convs/:id/messages', auth, wrap(async (req, res) => {
    const cid = +req.params.id;

    if (!(await isMember(cid, req.uid))) {
      return res.status(403).json({ error: 'Không có quyền' });
    }

    const text = String(req.body.text || '').slice(0, 4000).trim();

    const image = /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp|gif)$/.test(
      req.body.image || ''
    ) ? req.body.image : null;

    if (!text && !image) {
      return res.status(400).json({ error: 'Tin nhắn trống' });
    }

    const r = await run(
      'INSERT INTO messages(conv_id,sender_id,text,image,created) VALUES(?,?,?,?,?)',
      cid, req.uid, text, image, Date.now()
    );

    const msg = msgView(
      await q1('SELECT * FROM messages WHERE id=?', r.lastInsertRowid)
    );

    const sender = await q1(
      'SELECT * FROM users WHERE id=?',
      req.uid
    );

    const conv = await q1(
      'SELECT * FROM convs WHERE id=?',
      cid
    );

    const members = await q(
      'SELECT user_id FROM members WHERE conv_id=?',
      cid
    );

    for (const m of members) {
      // Cập nhật tin nhắn realtime.
      toUser(m.user_id, { type: 'message', msg });

      // Không gửi Push cho chính người gửi.
      if (m.user_id !== req.uid) {
        pushTo(m.user_id, {
          title: conv.type === 'group'
            ? `${pub(sender).name} · ${conv.title}`
            : pub(sender).name,
          body: text || '📷 Ảnh',
          conv: cid
        }).catch(e => {
          console.error('[PUSH] Lỗi xử lý gửi thông báo:', e);
        });
      }
    }

    res.json(msg);
  }));

  // Lấy khóa VAPID công khai.
  app.get('/api/vapid', (req, res) => {
    res.json({ key: VAPID.publicKey });
  });

  // Đăng ký thiết bị nhận Push.
  app.post('/api/push', auth, wrap(async (req, res) => {
    const s = req.body.subscription;

    if (
      !s?.endpoint ||
      !s?.keys?.p256dh ||
      !s?.keys?.auth
    ) {
      return res.status(400).json({
        error: 'Đăng ký thông báo không hợp lệ'
      });
    }

    await run(
      'INSERT OR REPLACE INTO push(endpoint,user_id,sub) VALUES(?,?,?)',
      s.endpoint,
      req.uid,
      JSON.stringify(s)
    );

    console.log(
      `[PUSH] Đã đăng ký thiết bị cho tài khoản ${req.uid}`
    );

    res.json({ ok: true });
  }));

  // Kiểm tra số thiết bị Push đã đăng ký của tài khoản đang đăng nhập.
  app.get('/api/push/status', auth, wrap(async (req, res) => {
    const rows = await q(
      'SELECT endpoint FROM push WHERE user_id=?',
      req.uid
    );

    res.json({
      ok: true,
      devices: rows.length
    });
  }));

  // WebSocket.
  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws'
  });

  wss.on('connection', async (ws, req) => {
    try {
      const t = new URL(
        req.url,
        'http://x'
      ).searchParams.get('token');

      const s = t && await q1(
        'SELECT user_id FROM sessions WHERE hash=?',
        sha(t)
      );

      if (!s) return ws.close(4401);

      const uid = s.user_id;

      if (!clients.has(uid)) {
        clients.set(uid, new Set());
      }

      clients.get(uid).add(ws);

      ws.isAlive = true;
      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('message', async d => {
        try {
          const m = JSON.parse(d);

          if (
            m.type === 'typing' &&
            await isMember(+m.conv, uid)
          ) {
            (
              await q(
                'SELECT user_id FROM members WHERE conv_id=? AND user_id!=?',
                +m.conv,
                uid
              )
            ).forEach(x => toUser(
              x.user_id,
              { type: 'typing', conv: +m.conv, user: uid }
            ));
          }
        } catch (e) {
          console.error('WebSocket message error:', e);
        }
      });

      ws.on('close', () => {
        clients.get(uid)?.delete(ws);

        if (clients.get(uid)?.size === 0) {
          clients.delete(uid);
        }
      });

    } catch (e) {
      console.error('WebSocket connection error:', e);
      ws.close();
    }
  });

  setInterval(() => {
    wss.clients.forEach(ws => {
      if (!ws.isAlive) {
        return ws.terminate();
      }

      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  server.listen(PORT, () => {
    console.log(
      `Trò chuyện chạy tại cổng ${PORT} – dữ liệu: ${
        REMOTE ? 'Turso (bền vững)' : 'tệp cục bộ (chỉ để thử)'
      }`
    );
  });
}

// Khởi động máy chủ.
main().catch(e => {
  console.error('Không khởi động được:', e);
  process.exit(1);
});
