// Earth's side of water-tank-mix (#152). Earth reads the bladder's sensors, checks
// the station's calibration with its own tolerance (1e-9), and logs every cup the
// dispenser pours.
ground.incident('water-tank-mix', {
  'GET /api/water/tanks': (req, g) =>
    g.json(200, {
      litres: 400,
      tanks: [
        { id: 'A', label: 'Potable', fraction: 0.7 },
        { id: 'B', label: 'Grey water', fraction: 0.2 },
        { id: 'C', label: 'Brine', fraction: 0.1 },
      ],
    }),

  'POST /api/water/report': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.fractions) || !body.fractions.every(Number.isFinite) || typeof body.calibrated !== 'boolean') {
      return g.json(422, { error: 'A water report needs an id, the tank fractions and a calibration result' });
    }
    const sum = body.fractions.reduce((total, fraction) => total + fraction, 0);
    const calibrated = Math.abs(sum - 1) < 1e-9;
    if (body.calibrated !== calibrated) {
      return g.json(409, { error: 'Calibration says ' + body.calibrated + ' but the tanks sum to ' + (calibrated ? '1 (within 1e-9)' : sum) });
    }
    g.accept('report', body.id, { calibrated: body.calibrated, fractions: body.fractions });
    return g.json(200, { filed: body.id }, { 'X-MCC-Note': 'Your tanks add up' });
  },

  'POST /api/water/dispense': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.crew !== 'string' || !(body.ml > 0)) {
      return g.json(422, { error: 'A cup needs an id, a crew member and a volume in ml' });
    }
    g.accept('dispense', body.id, { crew: body.crew, drink: body.drink, ml: body.ml });
    return g.json(200, { poured: body.id });
  },
});
