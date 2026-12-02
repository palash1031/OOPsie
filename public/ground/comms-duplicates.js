// Earth's side of comms-duplicates (#177). Every message needs an
// Idempotency-Key. Earth delivers a key's message once: the same key with the
// same message again is a retry, answered 200 and not delivered twice; the
// same key with a different message is refused, 409.
ground.incident('comms-duplicates', {
  'POST /api/comms/messages': async (req, g) => {
    const key = g.header(req, 'Idempotency-Key');
    if (!key) return g.json(428, { error: 'Messages need an Idempotency-Key header' });
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.text !== 'string') {
      return g.json(422, { error: 'A message needs an id and its text' });
    }
    // Earth remembers every key it has delivered under, in the ground log.
    const used = [...g.entries('message'), ...g.entries('telemetry')].find((entry) => entry.data?.key === key);
    if (used) {
      if (used.id === body.id && used.data.text === body.text) {
        g.accept('replay', body.id, { key });
        return g.json(200, { delivered: body.id, replay: true }, { 'Idempotent-Replayed': 'true' });
      }
      return g.json(409, { error: 'Idempotency-Key ' + key + ' was already used for ' + used.id });
    }
    g.accept(body.from === 'Telemetry' ? 'telemetry' : 'message', body.id, { key, from: body.from, text: body.text });
    return g.json(200, { delivered: body.id }, { 'X-MCC-Note': 'One key, one message' });
  },
});
