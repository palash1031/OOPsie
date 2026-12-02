// Earth's side of water-eva-packs (#184). Earth plans each spacewalk's water: a
// pack with ml null gets the standard fill, 500 ml. It logs every pack and bottle
// Reclaim fills, and turns down a fill of nothing.
ground.incident('water-eva-packs', {
  'GET /api/water/eva-plan': (req, g) =>
    g.json(200, {
      eva: 'EVA-14',
      starts: '2027-01-12T10:20:00.000Z',
      packs: [{ crew: 'TOLL', ml: null }],
      note: 'ml null means the standard fill',
    }),

  'POST /api/water/fill': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.crew !== 'string' || typeof body.ml !== 'number') {
      return g.json(422, { error: 'A fill needs an id, who it is for and a volume in ml' });
    }
    if (!(body.ml > 0)) return g.json(422, { error: 'fill volume must be more than 0 ml' });
    if (body.ml > 750) return g.json(422, { error: 'fill volume must be at most 750 ml' });
    g.accept('fill', body.id, { crew: body.crew, ml: body.ml });
    return g.json(200, { filled: body.id, ml: body.ml }, { 'X-Flight-Surgeon': 'Hydrate before you go' });
  },
});
