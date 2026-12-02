// Earth's side of life-night-cycle (#191). Earth relays the air and the station
// clock (night). It keeps a copy of the crew's night profile, bypass 0 and fans
// 30, and holds the valve setting and the quiet-hours report to it. A profile it
// doesn't keep, it takes as given.
ground.incident('life-night-cycle', {
  'GET /api/atmo/readings': (req, g) =>
    g.json(200, { at: '23:12', cycle: 'night', o2: 20.9, co2: 0.38, humidity: 40, tempC: 19.5, crew: 6 }, { 'X-Sensor-Relay': 'Lights out, mostly' }),

  'POST /api/atmo/valves': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.profile !== 'string' || typeof body.bypass !== 'number' || typeof body.fans !== 'number') {
      return g.json(422, { error: 'A valve setting needs an id, a profile, the bypass and the fans' });
    }
    if (body.profile === 'night' && body.bypass !== 0) {
      return g.json(409, { error: 'Night profile says bypass 0; you opened it to ' + body.bypass });
    }
    if (body.profile === 'night' && body.fans !== 30) {
      return g.json(409, { error: 'Night profile says fans 30; you set them to ' + body.fans });
    }
    g.accept('valves', body.id, { profile: body.profile, bypass: body.bypass, fans: body.fans });
    return g.json(200, { set: body.profile });
  },

  'POST /api/crew/noise': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.bypassOpen !== 'boolean') {
      return g.json(422, { error: 'A quiet-hours report needs an id, and whether the bypass is open' });
    }
    if (body.bypassOpen) {
      return g.json(409, { error: 'Night profile says bypass 0, so it is shut; your report has it open' });
    }
    g.accept('noise', body.id, { bypassOpen: body.bypassOpen, fans: body.fans });
    return g.json(200, { filed: body.id }, { 'X-MCC-Note': 'Sweet dreams, Localhost' });
  },
});
