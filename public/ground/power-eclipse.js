// Earth's side of power-eclipse (#162). Station time is 14:18, and the next three
// eclipses start at 14:58, 16:30 and 18:02. Earth serves the schedule with an ETag,
// so a station that already has this version gets a 304 and uses its own copy.
// The battery's charge plan needs the schedule.
ground.incident('power-eclipse', {
  'GET /api/power/state': (req, g) => g.json(200, { battery: 72, solarKw: 3.1, at: '14:18' }),

  'GET /api/power/eclipses': (req, g) => {
    if (g.header(req, 'If-None-Match') === '"ecl-77"') return g.json(304, null, { ETag: '"ecl-77"' });
    const eclipses = [
      { id: 'E-212', starts: '14:58', ends: '15:34' },
      { id: 'E-213', starts: '16:30', ends: '17:06' },
      { id: 'E-214', starts: '18:02', ends: '18:38' },
    ];
    // The hidden checks read this: Earth sent the whole schedule.
    g.accept('sent', 'ecl-77', { eclipses: eclipses.length });
    return g.json(200, { version: 'ecl-77', eclipses }, { ETag: '"ecl-77"', 'X-MCC-Note': 'Night falls every 92 minutes. Plan accordingly.' });
  },

  'POST /api/power/charge-plan': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string') return g.json(422, { error: 'A charge plan needs an id' });
    if (!Array.isArray(body.eclipses) || body.eclipses.length === 0) {
      return g.json(422, { error: 'charge plan needs the eclipse schedule' });
    }
    const ids = body.eclipses.map((eclipse) => eclipse && eclipse.id).join(', ');
    if (ids !== 'E-212, E-213, E-214') return g.json(422, { error: 'charge plan is for the wrong eclipses: ' + ids });
    g.accept('plan', body.id, { eclipses: body.eclipses.length });
    return g.json(200, { id: body.id, fullBy: '14:52' });
  },
});
