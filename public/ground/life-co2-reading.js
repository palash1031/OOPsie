// Earth's side of life-co2-reading (#158). Earth relays the cabin sensors, and
// takes Atmo's telemetry and scrubber rate. Cabin 3's sensor is offline for
// calibration, so it reads '--'. Earth only takes numbers it can believe.
ground.incident('life-co2-reading', {
  'GET /api/atmo/sensors': (req, g) => {
    const air = { o2: 20.9, pressureKpa: 101.3, humidity: 43, tempC: 21.2, crew: 6 };
    // The hidden checks ask for a fresh sweep: three more cabins, one of them offline.
    if (g.query.get('probe')) {
      return g.json(200, {
        at: '14:23',
        ...air,
        cabins: [
          { cabin: 4, co2: 0.5, status: 'ok' },
          { cabin: 5, co2: '--', status: 'offline' },
          { cabin: 6, co2: 0.3, status: 'ok' },
        ],
      });
    }
    return g.json(
      200,
      {
        at: '14:22',
        ...air,
        cabins: [
          { cabin: 1, co2: 0.42, status: 'ok' },
          { cabin: 2, co2: 0.39, status: 'ok' },
          { cabin: 3, co2: '--', status: 'offline' },
        ],
      },
      { 'X-Sensor-Relay': 'Cabin 3 calibrating. Back by teatime.' },
    );
  },

  'POST /api/telemetry': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string') return g.json(422, { error: 'Telemetry needs an id' });
    if (typeof body.co2 !== 'number') return g.json(422, { error: 'co2 must be a number' });
    if (body.co2 < 0 || body.co2 > 5) return g.json(422, { error: 'co2 of ' + body.co2 + '% is not a reading Earth believes' });
    g.accept('telemetry', body.id, { co2: body.co2 });
    return g.json(200, { received: body.id });
  },

  'POST /api/atmo/scrubbers': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.rate !== 'number') return g.json(422, { error: 'rate must be a number' });
    if (body.rate < 0 || body.rate > 100) return g.json(422, { error: 'rate must be between 0 and 100%' });
    g.accept('scrubber', 'rate', { rate: body.rate });
    return g.json(200, { rate: body.rate }, { 'X-MCC-Note': 'Breathe easy' });
  },
});
