// Earth's side of nav-attitude (#190). Earth sends azimuths in degrees: the Sun at
// 150°, Earth at 240°. Helm answers with pointing vectors. Earth turns each {x, y}
// back into an angle and turns down anything more than 1° off what it's meant to face.
ground.incident('nav-attitude', {
  'GET /api/nav/sun': (req, g) =>
    g.json(200, { asOf: '2027-01-18T10:05:40.000Z', sunAzimuth: 150, earthAzimuth: 240 }, { 'X-Units': 'degrees, as Earth has always done it' }),

  'POST /api/nav/attitude': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Number.isFinite(body.azimuth) || !Number.isFinite(body.x) || !Number.isFinite(body.y)) {
      return g.json(422, { error: 'An attitude needs an id, an azimuth in degrees, and a pointing x and y' });
    }
    const angle = (Math.atan2(body.y, body.x) * 180) / Math.PI;
    const off = Math.abs(((((angle - body.azimuth) % 360) + 540) % 360) - 180);
    if (off > 1) {
      const goal = body.azimuth === 150 ? 'the Sun' : 'its target, ' + body.azimuth + '°';
      return g.json(409, { error: 'Attitude points ' + Math.round(off) + '° off ' + goal });
    }
    g.accept('attitude', body.id, { azimuth: body.azimuth, x: body.x, y: body.y });
    return g.json(200, { facing: body.azimuth }, { 'X-MCC-Coffee': 'solar-heated' });
  },

  'POST /api/nav/antenna': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Number.isFinite(body.azimuth) || !Number.isFinite(body.x) || !Number.isFinite(body.y)) {
      return g.json(422, { error: 'An antenna pointing needs an id, an azimuth in degrees, and a pointing x and y' });
    }
    const angle = (Math.atan2(body.y, body.x) * 180) / Math.PI;
    const off = Math.abs(((((angle - body.azimuth) % 360) + 540) % 360) - 180);
    if (off > 1) {
      const goal = body.azimuth === 240 ? 'Earth' : 'its target, ' + body.azimuth + '°';
      return g.json(409, { error: 'Antenna points ' + Math.round(off) + '° off ' + goal });
    }
    g.accept('antenna', body.id, { azimuth: body.azimuth, x: body.x, y: body.y });
    return g.json(200, { locked: body.id });
  },
});
