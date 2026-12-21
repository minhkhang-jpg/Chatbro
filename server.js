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

      const result = await webpush.sendNotification(
        subscription,
        JSON.stringify(payload),
        { TTL: 60 * 60 }
      );

      console.log(
        '[PUSH] Gửi thành công:',
        result.statusCode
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
      }
    }
  }
}
