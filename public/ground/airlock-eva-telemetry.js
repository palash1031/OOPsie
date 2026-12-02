// Earth's side of airlock-eva-telemetry (#170). Earth checks every time the station
// stamps on a request against its own clock, and turns down anything more than
// 30 s off as from the future (or the past). Every reply carries Earth's Date header.
ground.incident('airlock-eva-telemetry', {
  'POST /api/airlock/suits/telemetry': async (req, g) => {
    const date = { Date: new Date().toUTCString() };
    const body = await g.body(req);
    if (body instanceof Response) return body;
    const at = Date.parse(body && body.at);
    if (!body || typeof body.id !== 'string' || typeof body.suit !== 'string' || !Number.isFinite(at)) {
      return g.json(422, { error: 'A suit reading needs an id, a suit and a time' }, date);
    }
    const skew = Math.round((at - Date.now()) / 1000);
    if (Math.abs(skew) > 30) {
      const when = skew > 0 ? 'future' : 'past';
      return g.json(409, { error: 'Reading from the ' + when + ': clock skew ' + skew + ' s exceeds 30 s', earthTime: new Date().toISOString() }, date);
    }
    g.accept('suit', body.id, { suit: body.suit, crew: body.crew, at: body.at });
    return g.json(200, { received: body.id }, { ...date, 'X-MCC-Note': 'Wave at the camera, Toll' });
  },

  'POST /api/airlock/hatch-log': async (req, g) => {
    const date = { Date: new Date().toUTCString() };
    const body = await g.body(req);
    if (body instanceof Response) return body;
    const at = Date.parse(body && body.at);
    if (!body || !Array.isArray(body.events) || !Number.isFinite(at)) {
      return g.json(422, { error: 'A hatch log needs its events and a time' }, date);
    }
    const skew = Math.round((at - Date.now()) / 1000);
    if (Math.abs(skew) > 30) {
      const when = skew > 0 ? 'future' : 'past';
      return g.json(409, { error: 'Hatch log from the ' + when + ': clock skew ' + skew + ' s exceeds 30 s', earthTime: new Date().toISOString() }, date);
    }
    g.accept('hatch', 'outer', { events: body.events, at: body.at });
    return g.json(200, { logged: body.events.length }, date);
  },
});
