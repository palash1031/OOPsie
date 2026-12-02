// Earth's side of airlock-lockdown (#156). Earth's pressure check passed at 14:05.
// Every airlock cycle and suit checkout is logged for the hidden checks.
ground.incident('airlock-lockdown', {
  'GET /api/airlock/pressure': (req, g) => g.json(200, { ok: true, at: '14:05' }),

  'POST /api/airlock/cycle': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string') return g.json(422, { error: 'A cycle needs an id' });
    g.accept('cycle', body.id, { hatch: body.hatch });
    return g.json(200, { cycled: body.id, at: '14:06' }, { 'X-MCC-Note': 'Mind the gap' });
  },

  'POST /api/airlock/suits': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.crew !== 'string') {
      return g.json(422, { error: 'A suit checkout needs a suit id and a crew name' });
    }
    g.accept('suit', body.id, { crew: body.crew });
    return g.json(200, { issued: body.id, to: body.crew });
  },
});
