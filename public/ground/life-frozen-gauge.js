// Earth's side of life-frozen-gauge (#182). Earth relays a fresh air reading every
// time Atmo asks: O2 20.9%, CO2 0.41%. Earth's live view takes whatever state Atmo
// sends it, and the Commander's acknowledgement has to match the reading.
ground.incident('life-frozen-gauge', {
  'GET /api/atmo/readings': (req, g) => g.json(200, { id: 'r-1406', at: '14:06', o2: 20.9, co2: 0.41 }, { 'X-Sensor-Relay': 'Fresh every time' }),

  'POST /api/atmo/state': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.o2 !== 'number' || typeof body.co2 !== 'number') {
      return g.json(422, { error: 'A live-view update needs an id, o2 and co2' });
    }
    g.accept('state', body.id, { o2: body.o2, co2: body.co2, at: body.at });
    return g.json(200, { showing: body.id });
  },

  'POST /api/atmo/ack': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.o2 !== 'number') return g.json(422, { error: 'An acknowledgement needs the O2 the crew sees' });
    if (Math.abs(body.o2 - 20.9) > 0.05) return g.json(409, { error: 'Acknowledging ' + body.o2 + '% but O2 is 20.9%' });
    g.accept('ack', 'ack-' + body.at, { o2: body.o2 });
    return g.json(200, { acknowledged: body.o2 }, { 'X-MCC-Note': 'Breathe normally, Commander' });
  },
});
