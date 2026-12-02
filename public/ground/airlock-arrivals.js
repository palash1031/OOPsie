// Earth's side of airlock-arrivals (#164). Mule C-9 is booked to dock at PORT-3 on
// 4 December 2026, at 09:30 UTC like every arrival. Earth confirms an arrival only
// at its booked date and time, and preps the hatch only two hours before that.
ground.incident('airlock-arrivals', {
  'GET /api/dock/arrivals': (req, g) =>
    g.json(200, {
      arrivals: [
        {
          id: 'ARR-C9',
          vehicle: 'Mule C-9',
          from: 'Kourou',
          date: '2026-12-04',
          port: 'PORT-3',
          cargo: 'coffee filters ×12 (the Commander’s), scrubber cartridges ×4, socks ×30',
        },
      ],
    }),

  'POST /api/dock/confirm': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.at !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
      return g.json(422, { error: 'A confirmation needs an arrival id, its date and a docking time' });
    }
    if (body.id === 'ARR-C9' && body.date !== '2026-12-04') {
      return g.json(409, { error: 'Mule C-9 is booked for 2026-12-04, not ' + body.date });
    }
    const arrival = body.id === 'ARR-C9' ? 'Mule C-9’s arrival' : 'arrival ' + body.id;
    if (body.at !== body.date + 'T09:30:00.000Z') {
      return g.json(409, { error: 'Docking time ' + body.at + ' doesn’t match ' + arrival + ' on ' + body.date });
    }
    g.accept('confirm', body.id, { date: body.date, at: body.at });
    return g.json(200, { confirmed: body.id, at: body.at });
  },

  'POST /api/dock/prep': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.at !== 'string') {
      return g.json(422, { error: 'A hatch prep needs an arrival id and a time' });
    }
    if (body.id !== 'ARR-C9') return g.json(404, { error: 'No arrival ' + body.id + ' on Earth’s board' });
    if (body.at !== '2026-12-04T07:30:00.000Z') {
      return g.json(409, { error: 'Prep window ' + body.at.slice(0, 10) + ' doesn’t match Mule C-9’s arrival on 2026-12-04' });
    }
    g.accept('prep', body.id, { port: body.port, at: body.at });
    return g.json(200, { prepped: body.port, at: body.at }, { 'X-MCC-Note': 'Filters inbound. Brace the Commander.' });
  },
});
