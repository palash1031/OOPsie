// Earth's side of life-scrubbers-paused (#150). Earth relays the cabin air
// sensors, and keeps Life Support's maintenance calendar. No maintenance window
// is scheduled, so Earth turns down any scrubber pause, and any telemetry that
// says the scrubbers are paused.
ground.incident('life-scrubbers-paused', {
  'GET /api/atmo/readings': (req, g) =>
    g.json(200, {
      at: '14:06',
      o2: 20.9,
      co2: 0.71,
      co2History: [
        { at: '14:02', co2: 0.62 },
        { at: '14:03', co2: 0.64 },
        { at: '14:04', co2: 0.66 },
        { at: '14:05', co2: 0.69 },
        { at: '14:06', co2: 0.71 },
      ],
      pressureKpa: 101.3,
      humidity: 44,
      tempC: 21.4,
      crew: 6,
    }),

  'POST /api/atmo/scrubbers': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (body && body.action === 'pause') {
      return g.json(409, { error: 'No maintenance window is scheduled. Pausing scrubbers needs one.' });
    }
    if (!body || body.action !== 'start') return g.json(422, { error: 'A scrubber command is start or pause' });
    g.accept('scrubber', 'scrubbers', { action: 'start' });
    return g.json(200, { scrubbers: 'running' }, { 'X-MCC-Note': 'Breathe easy' });
  },

  'POST /api/telemetry': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Number.isFinite(body.o2) || !Number.isFinite(body.co2)) {
      return g.json(422, { error: 'Telemetry needs an id, o2 and co2' });
    }
    if (body.scrubbers === 'paused') {
      return g.json(409, { error: 'Scrubbers paused with CO2 at ' + body.co2 + '%: no maintenance window is scheduled' });
    }
    if (body.scrubbers !== 'running') return g.json(422, { error: 'Telemetry says whether the scrubbers are running or paused' });
    g.accept('telemetry', body.id, { o2: body.o2, co2: body.co2, scrubbers: body.scrubbers });
    return g.json(200, { received: body.id });
  },
});
