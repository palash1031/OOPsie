// Earth's side of water-coffee (#144). Earth keeps the count of what the crew
// drinks each day and logs every cup the dispenser pours. The flight surgeon signs
// off EVA hydration plans: Toll goes out today, and his suit needs 500 ml.
ground.incident('water-coffee', {
  'GET /api/water/usage': (req, g) =>
    g.json(200, { day: '2026-12-03', used: { RUIZ: 1750, TOLL: 1500, OSEI: 900, KIP: 2200 }, notes: { KIP: 'iced tea' } }),

  'POST /api/water/dispense': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.crew !== 'string' || !(body.ml > 0)) {
      return g.json(422, { error: 'A cup needs an id, a crew member and a volume in ml' });
    }
    g.accept('dispense', body.id, { crew: body.crew, drink: body.drink, ml: body.ml });
    return g.json(200, { poured: body.id }, { 'X-MCC-Coffee': 'cold' });
  },

  'POST /api/water/hydration': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.plan)) {
      return g.json(422, { error: 'A hydration plan needs an id and a line for each crew member going out' });
    }
    const toll = body.plan.find((line) => line && line.crew === 'TOLL');
    const ml = toll && Number.isFinite(toll.ml) ? toll.ml : 0;
    if (ml < 500) return g.json(409, { error: 'Toll is under-hydrated for EVA: plan gives ' + ml + ' of 500 ml' });
    g.accept('hydration', body.id, { plan: body.plan });
    return g.json(200, { approved: body.id }, { 'X-Flight-Surgeon': 'Drink up' });
  },
});
