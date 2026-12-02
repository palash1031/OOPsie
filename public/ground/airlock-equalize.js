// Earth's side of airlock-equalize (#178). Earth's gauge reads 101.3 kPa in the
// airlock and in the cabin: equalized. Earth's hatch controller opens the outer
// hatch at cabin pressure, and EVA prep wants the station's word on whether the
// airlock is equalized to match the pressure: an honest "not yet" is fine.
ground.incident('airlock-equalize', {
  'GET /api/airlock/pressure': (req, g) => g.json(200, { airlock: 101.3, cabin: 101.3, unit: 'kPa' }),

  'POST /api/airlock/hatch': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || body.hatch !== 'outer' || body.action !== 'open' || typeof body.pressure !== 'number') {
      return g.json(422, { error: 'The hatch controller needs the outer hatch, open, and the airlock pressure' });
    }
    if (body.pressure < 101) return g.json(409, { error: 'Pressure ' + body.pressure + ' kPa: the outer hatch stays shut' });
    g.accept('hatch', body.hatch, { action: 'open', pressure: body.pressure });
    return g.json(200, { hatch: 'outer', state: 'open' }, { 'X-MCC-Note': 'Mind the step, Toll' });
  },

  'POST /api/airlock/eva-prep': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.pressure !== 'number' || typeof body.equalized !== 'boolean') {
      return g.json(422, { error: 'EVA prep needs an id, the airlock pressure and whether it is equalized' });
    }
    if (body.pressure >= 101 && !body.equalized) {
      return g.json(409, { error: 'Pressure ' + body.pressure + ' kPa is equalized; prep refused for no reason' });
    }
    if (body.pressure < 101 && body.equalized) {
      return g.json(409, { error: 'Pressure ' + body.pressure + ' kPa is not equalized; the hatch must stay shut' });
    }
    g.accept('eva-prep', body.id, { crew: body.crew, suit: body.suit, pressure: body.pressure, equalized: body.equalized });
    return g.json(200, body.equalized ? { approved: true } : { approved: false, hold: 'Wait for cabin pressure' });
  },
});
