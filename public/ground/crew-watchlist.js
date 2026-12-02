// Earth's side of crew-watchlist (#146). Earth's medical feed has the latest
// vitals for each crew member, by crew id, and the flight surgeon takes
// Sickbay's daily report. An id Earth doesn't know is quoted back as it came.
ground.incident('crew-watchlist', {
  'GET /api/crew/vitals/:id': (req, g) => {
    const latest = {
      RUIZ: { hr: 88, spo2: 97, temp: 36.9, at: '2026-12-05T08:02:00Z' },
      OSEI: { hr: 58, spo2: 99, temp: 36.5, at: '2026-12-05T07:56:00Z' },
      TOLL: { hr: 64, spo2: 98, temp: 36.6, at: '2026-12-05T07:59:00Z' },
      KIP: { hr: 96, spo2: 98, temp: 36.8, at: '2026-12-05T08:04:00Z' },
    };
    const id = g.params.id;
    if (!Object.hasOwn(latest, id)) return g.json(404, { error: "No crew member '" + id + "'" });
    g.accept('vitals', id, { hr: latest[id].hr, spo2: latest[id].spo2 });
    return g.json(200, { id, ...latest[id] }, { 'X-Flight-Surgeon': 'Drink more water' });
  },

  'POST /api/med/report': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || !Array.isArray(body.crew) || !body.crew.length) {
      return g.json(422, { error: 'A daily report needs at least one crew member' });
    }
    const unknown = body.crew.filter((id) => !['RUIZ', 'OSEI', 'TOLL', 'KIP'].includes(id));
    if (unknown.length) {
      return g.json(422, { error: 'Unknown crew: ' + unknown.map((id) => "'" + id + "'").join(', ') });
    }
    g.accept('report', 'daily', { crew: body.crew });
    return g.json(200, { filed: 'daily', crew: body.crew.length });
  },
});
