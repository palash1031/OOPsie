// Earth's side of nav-gps-lock (#175). Earth sends the nav sensors' status as one
// number, a bit per sensor: 1 thrusters armed, 2 star tracker, 4 GPS lock. Status 6
// is GPS and star tracker, both up. A health report must agree with the status it's for.
ground.incident('nav-gps-lock', {
  'GET /api/nav/status': (req, g) =>
    g.json(200, { asOf: '2027-01-03T11:20:15.000Z', status: 6, bits: { 1: 'thrusters armed', 2: 'star tracker', 4: 'gps lock' } }, { 'X-MCC-Note': 'six is a perfectly normal number' }),

  'POST /api/nav/plot': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.to !== 'string') return g.json(422, { error: 'A plot needs a leg id and where it goes' });
    g.accept('plot', body.id, { to: body.to });
    return g.json(200, { plotted: body.id, to: body.to });
  },

  'POST /api/nav/health': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Number.isInteger(body.status) || body.status < 0 || body.status > 7) {
      return g.json(422, { error: 'A health report needs an id and a status from 0 to 7' });
    }
    const gps = (body.status & 4) !== 0;
    const star = (body.status & 2) !== 0;
    if (Boolean(body.gps) !== gps || Boolean(body.star) !== star) {
      const seen =
        gps && star ? 'gps and star tracker are both up'
        : gps ? 'gps is up and star tracker is down'
        : star ? 'star tracker is up and gps is down'
        : 'gps and star tracker are both down';
      return g.json(409, { error: 'Health report disagrees with status ' + body.status + ': ' + seen });
    }
    g.accept('health', body.id, { status: body.status, gps, star });
    return g.json(200, { agreed: body.id }, { 'X-MCC-Coffee': 'binary, black' });
  },
});
