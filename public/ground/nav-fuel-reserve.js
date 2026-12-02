// Earth's side of nav-fuel-reserve (#159). Earth's fuel books send decimals as
// strings, the way the old accounting system always has. Burn plans and the daily
// fuel report must count fuel as a number of kilograms, and the tank holds 500.
ground.incident('nav-fuel-reserve', {
  'GET /api/nav/fuel': (req, g) => {
    // The hidden checks ask for a fresh set of books, to see a new transfer add up.
    if (g.query.get('probe')) return g.json(200, { asOf: '2026-12-18T06:52:00.000Z', reserve: '12', transfer: 3 });
    return g.json(200, { asOf: '2026-12-18T06:41:10.000Z', reserve: '40', transfer: 10 }, { 'X-Books': 'kept since 1998' });
  },

  'POST /api/nav/plan': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string') return g.json(422, { error: 'A burn plan needs a burn id' });
    if (Number(body.fuel) > 500) return g.json(422, { error: 'fuel ' + body.fuel + ' kg exceeds tank capacity of 500 kg' });
    if (typeof body.fuel !== 'number' || !(body.fuel >= 0)) {
      return g.json(422, { error: 'fuel must be a number of kilograms, got ' + JSON.stringify(body.fuel) });
    }
    g.accept('plan', body.id, { fuel: body.fuel, dv: body.dv });
    return g.json(200, { planned: body.id, fuel: body.fuel });
  },

  'POST /api/nav/fuel-report': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.day !== 'string') return g.json(422, { error: 'A fuel report needs its day' });
    if (Number(body.total) > 500) return g.json(422, { error: 'fuel ' + body.total + ' kg exceeds tank capacity of 500 kg' });
    if (typeof body.total !== 'number' || !(body.total >= 0)) {
      return g.json(422, { error: 'fuel must be a number of kilograms, got ' + JSON.stringify(body.total) });
    }
    g.accept('fuel-report', body.day, { total: body.total });
    return g.json(200, { filed: body.day }, { 'X-MCC-Coffee': 'reheated' });
  },
});
