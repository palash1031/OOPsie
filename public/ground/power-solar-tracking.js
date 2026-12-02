// Earth's side of power-solar-tracking (#155). The station is in full sun, with the
// Sun at 132°. Arrays A and B stopped where they were left twelve minutes ago, at
// 70° and 67°. Earth keeps the arrays' angles and the battery's charge plan.
ground.incident('power-solar-tracking', {
  'GET /api/power/state': (req, g) =>
    g.json(200, {
      battery: 64,
      eclipse: false,
      arrays: [
        { id: 'A', angle: 70, peakKw: 1.6 },
        { id: 'B', angle: 67, peakKw: 1.5 },
      ],
    }),

  'GET /api/power/sun': (req, g) => g.json(200, { angle: 132, at: '14:12' }, { 'X-MCC-Note': 'Still there. Still bright.' }),

  'POST /api/power/arrays': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !body.angles || typeof body.angles !== 'object') {
      return g.json(422, { error: 'An array report needs an id and the angle of each array' });
    }
    g.accept('arrays', body.id, { source: body.source, angles: body.angles });
    return g.json(200, { received: body.id });
  },

  'POST /api/power/charge-plan': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Number.isFinite(body.solarKw)) {
      return g.json(422, { error: 'A charge plan needs an id and the solar power it counts on' });
    }
    g.accept('plan', body.id, { source: body.source, solarKw: body.solarKw });
    // At full output the battery tops up by 15:40. On arrays that face away, not until 17:05.
    return g.json(200, { id: body.id, fullBy: body.solarKw >= 3 ? '15:40' : '17:05' });
  },
});
