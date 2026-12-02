// Earth's side of nav-orbit-trim (#151). Mission Control clears every firing
// against the flight rules before the thrusters go. Fine mode is for trims and
// station-keeping, and tops out at 10%. Coarse mode goes up to full thrust.
ground.incident('nav-orbit-trim', {
  'GET /api/nav/orbit': (req, g) =>
    g.json(200, { generatedAt: '2026-12-10T09:12:30.000Z', periapsisKm: 411.6, apoapsisKm: 418.3 }, { 'X-Tracking': 'two dishes and a very patient intern' }),

  'POST /api/nav/thrust': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || (body.kind !== 'burn' && body.kind !== 'nudge')) {
      return g.json(422, { error: 'A firing needs an id, and a kind: burn or nudge' });
    }
    if (body.mode !== 'fine' && body.mode !== 'coarse') {
      return g.json(422, { error: 'Thrust mode must be fine or coarse' });
    }
    if (!Number.isFinite(body.power) || body.power <= 0 || body.power > 100) {
      return g.json(422, { error: 'Thrust must be more than 0% and at most 100%' });
    }
    if (body.mode === 'fine' && body.power > 10) {
      return g.json(422, { error: 'Thrust ' + body.power + '% exceeds the fine-mode limit of 10%' });
    }
    g.accept(body.kind, body.id, { mode: body.mode, power: body.power });
    return g.json(200, { fired: body.id, mode: body.mode, power: body.power }, { 'X-MCC-Coffee': 'lid on' });
  },
});
