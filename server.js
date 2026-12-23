  // Tìm tài khoản để chọn tạo DM / nhóm / thêm thành viên
  app.get('/api/users/search', auth, asyncRoute(async (req, res) => {
    const qStr = String(req.query.q || '').trim().toLowerCase();
    const digits = qStr.replace(/\D/g, '');
    const all = await q(
      `SELECT id, name, phone, avatar
       FROM users
       WHERE phone IS NOT NULL AND id != ?
       ORDER BY name ASC LIMIT 200`,
      req.uid
    );
    const filtered = !qStr
      ? all.slice(0, 50)
      : all.filter(u =>
          String(u.name || '').toLowerCase().includes(qStr) ||
          (digits && String(u.phone || '').includes(digits))
        ).slice(0, 50);

    res.json(filtered.map(publicUser));
  }));

  // Tạo cuộc trò chuyện (ưu tiên userIds, vẫn hỗ trợ phones cũ)
  app.post('/api/convs', auth, asyncRoute(async (req, res) => {
    const rawUserIds = Array.isArray(req.body.userIds)
      ? req.body.userIds.map(Number).filter(n => Number.isSafeInteger(n) && n > 0)
      : [];

    let users = [];
    if (rawUserIds.length) {
      const uniq = [...new Set(rawUserIds)];
      const placeholders = uniq.map(() => '?').join(',');
      users = await q(`SELECT * FROM users WHERE id IN (${placeholders})`, ...uniq);
      if (users.length !== uniq.length) {
        return res.status(404).json({ error: 'Một số tài khoản không tồn tại' });
      }
    } else {
      const phones = [...new Set(
        (req.body.phones || []).map(normPhone).filter(Boolean)
      )];
      users = await Promise.all(
        phones.map(phone => q1('SELECT * FROM users WHERE phone=?', phone))
      );
      if (users.some(u => !u)) {
        return res.status(404).json({ error: 'Một số thành viên chưa có tài khoản' });
      }
    }

    const ids = [...new Set([req.uid, ...users.map(u => u.id)])];

    if (req.body.type === 'group') {
      const title = String(req.body.title || '').trim().slice(0, 40);
      if (!title || ids.length < 2) {
        return res.status(400).json({ error: 'Nhóm cần có tên và ít nhất 1 thành viên' });
      }
      const r = await run(
        `INSERT INTO convs(type,title,created_by,created) VALUES('group',?,?,?)`,
        title, req.uid, Date.now()
      );
      const cid = Number(r.lastInsertRowid);
      for (const uid of new Set([...ids, BOT_ID, BANK_ID])) {
        await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', cid, uid);
      }
      return res.json({ id: cid, type: 'group', title });
    }

    const other = ids.find(id => id !== req.uid) || req.uid;
    const key = [req.uid, other].sort((a, b) => a - b).join('-');
    let conv = await q1('SELECT * FROM convs WHERE dm_key=?', key);

    if (!conv) {
      const r = await run(
        `INSERT INTO convs(type,dm_key,created_by,created) VALUES('dm',?,?,?)`,
        key, req.uid, Date.now()
      );
      const cid = Number(r.lastInsertRowid);
      for (const uid of new Set([req.uid, other])) {
        await run('INSERT INTO members(conv_id,user_id) VALUES(?,?)', cid, uid);
      }
      conv = await q1('SELECT * FROM convs WHERE id=?', cid);
    }

    await run('UPDATE conv_hidden SET hidden=0 WHERE conv_id=? AND user_id=?', conv.id, req.uid);
    res.json(conv);
  }));

  // Thêm thành viên vào nhóm bằng userId (ưu tiên) hoặc phone (tương thích cũ)
  app.post('/api/convs/:id/add', auth, asyncRoute(async (req, res) => {
    const cid = Number(req.params.id);
    if (!(await isGroupAdmin(cid, req.uid))) {
      return res.status(403).json({ error: 'Chỉ chủ nhóm mới được thêm thành viên' });
    }
    const targetUserId = Number(req.body.userId);
    let targetId = null;
    if (Number.isSafeInteger(targetUserId) && targetUserId > 0) {
      const u = await q1('SELECT id FROM users WHERE id=?', targetUserId);
      if (!u) return res.status(404).json({ error: 'Không tìm thấy tài khoản này' });
      targetId = Number(u.id);
    } else {
      const digits = String(req.body.phone || '').replace(/\D/g, '');
      const found = digits.length >= 9
        ? await q('SELECT id FROM users WHERE phone LIKE ?', '%' + digits.slice(-9))
        : [];
      if (found.length !== 1) return res.status(404).json({ error: 'Không tìm thấy tài khoản này' });
      targetId = Number(found[0].id);
    }
    await run('INSERT OR IGNORE INTO members(conv_id,user_id) VALUES(?,?)', cid, targetId);
    for (const m of await q('SELECT user_id FROM members WHERE conv_id=?', cid)) {
      sendUser(m.user_id, { type: 'conv' });
    }
    res.json({ ok: true });
  }));
