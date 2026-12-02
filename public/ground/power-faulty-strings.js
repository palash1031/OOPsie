// Earth's side of power-faulty-strings (#189). Earth reads every solar string:
// B2 and B3 faulted at 14:10. Earth won't have a faulty string on the bus, or in the
// power budget. For the hidden checks it also reads a probe array, P, whose middle
// three strings are faulty.
ground.incident('power-faulty-strings', {
  'GET /api/power/strings': (req, g) => {
    if (g.query.get('probe')) {
      return g.json(200, {
        at: '14:13',
        strings: [
          { id: 'P1', kw: 1.0, fault: false },
          { id: 'P2', kw: 1.0, fault: true, faultAt: '14:12' },
          { id: 'P3', kw: 1.0, fault: true, faultAt: '14:12' },
          { id: 'P4', kw: 1.0, fault: true, faultAt: '14:12' },
          { id: 'P5', kw: 1.0, fault: false },
        ],
      });
    }
    return g.json(
      200,
      {
        at: '14:13',
        strings: [
          { id: 'A1', kw: 1.6, fault: false },
          { id: 'A2', kw: 1.5, fault: false },
          { id: 'B1', kw: 1.4, fault: false },
          { id: 'B2', kw: 1.5, fault: true, faultAt: '14:10' },
          { id: 'B3', kw: 1.4, fault: true, faultAt: '14:10' },
          { id: 'B4', kw: 1.5, fault: false },
        ],
      },
      { 'X-MCC-Note': 'Smells fine from here.' },
    );
  },

  'POST /api/power/active': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.active)) {
      return g.json(422, { error: 'An active list needs an id and the strings that are live' });
    }
    const faulty = body.active.find((id) => ['B2', 'B3', 'P2', 'P3', 'P4'].includes(id));
    if (faulty) return g.json(409, { error: 'String ' + faulty + ' is faulty and still connected' });
    g.accept('active', body.id, { active: body.active });
    return g.json(200, { id: body.id, live: body.active.length });
  },

  'POST /api/power/budget': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Number.isFinite(body.kw) || !Array.isArray(body.strings)) {
      return g.json(422, { error: 'A power budget needs an id, its kW and the strings it counts' });
    }
    const faulty = body.strings.find((id) => ['B2', 'B3', 'P2', 'P3', 'P4'].includes(id));
    if (faulty) return g.json(409, { error: 'The budget counts ' + faulty + ', which is faulty' });
    g.accept('budget', body.id, { kw: body.kw, strings: body.strings });
    return g.json(200, { id: body.id, kw: body.kw });
  },
});
