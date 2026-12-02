// Earth's side of life-leak-check (#174). Earth relays the air and hatch
// sensors: all six hatches are sealed, for the first time this year. Earth logs
// every leak check and every hourly pressure report it gets.
ground.incident('life-leak-check', {
  'GET /api/atmo/hatches': (req, g) =>
    g.json(
      200,
      {
        at: '15:05',
        o2: 20.9,
        pressureKpa: 101.3,
        humidity: 41,
        tempC: 21.0,
        crew: 6,
        hatches: ['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].map((id) => ({ id, open: false })),
      },
      { 'X-Sensor-Relay': 'Six of six sealed. A first.' },
    ),

  'POST /api/atmo/leak': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.rate !== 'number' || !(body.rate >= 0)) {
      return g.json(422, { error: 'A leak check needs an id and a leak rate in kPa an hour' });
    }
    g.accept('leak', body.id, { rate: body.rate });
    return g.json(200, { logged: body.id });
  },

  'POST /api/atmo/pressure': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.pressureKpa !== 'number' || typeof body.leakRate !== 'number' || !(body.leakRate >= 0)) {
      return g.json(422, { error: 'A pressure report needs an id, the cabin pressure and the leak rate' });
    }
    g.accept('pressure', body.id, { pressureKpa: body.pressureKpa, leakRate: body.leakRate });
    return g.json(200, { filed: body.id }, { 'X-MCC-Note': 'Toll, we see it. Nice hatches.' });
  },
});
