// Earth's side of airlock-hatch-command (#192). Earth's hatch controller was updated
// this week: it reads the hatches and the suits, and takes partial updates to them
// as PATCH only. Any other method gets the ground station's 405, with
// Allow: GET, PATCH (from the routes below, in that order).
ground.incident('airlock-hatch-command', {
  'GET /api/airlock/hatches': (req, g) =>
    g.json(200, {
      hatches: [
        { id: 'A', side: 'Docking port', open: false },
        { id: 'B', side: 'Inner', open: true },
        { id: 'C', side: 'Outer', open: false },
      ],
    }),

  'GET /api/airlock/hatches/:id': (req, g) => {
    const hatches = { A: { side: 'Docking port', open: false }, B: { side: 'Inner', open: true }, C: { side: 'Outer', open: false } };
    const hatch = hatches[g.params.id];
    if (!hatch) return g.json(404, { error: 'No hatch ' + g.params.id });
    return g.json(200, { id: g.params.id, ...hatch });
  },

  'PATCH /api/airlock/hatches/:id': async (req, g) => {
    if (!['A', 'B', 'C'].includes(g.params.id)) return g.json(404, { error: 'No hatch ' + g.params.id });
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.open !== 'boolean') return g.json(422, { error: 'A hatch update needs open: true or false' });
    g.accept('hatch', g.params.id, { open: body.open, probe: body.probe === undefined ? null : body.probe });
    return g.json(200, { id: g.params.id, open: body.open }, { 'X-MCC-Note': 'Partial updates only. We read the RFC.' });
  },

  'GET /api/airlock/suits/:id': (req, g) => {
    if (g.params.id !== 'EMU-2' && g.params.id !== 'EMU-4') return g.json(404, { error: 'No suit ' + g.params.id });
    return g.json(200, { id: g.params.id, status: 'in the locker' });
  },

  'PATCH /api/airlock/suits/:id': async (req, g) => {
    if (g.params.id !== 'EMU-2' && g.params.id !== 'EMU-4') return g.json(404, { error: 'No suit ' + g.params.id });
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.status !== 'string') return g.json(422, { error: 'A suit update needs a status' });
    g.accept('suit', g.params.id, { status: body.status, crew: body.crew });
    return g.json(200, { id: g.params.id, status: body.status });
  },
});
