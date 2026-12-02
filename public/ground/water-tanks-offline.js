// Earth's side of water-tanks-offline (#176). Earth reads Reclaim's tank sensors,
// plans the filter changes, and logs every cup the dispenser pours. Its 404s name
// the path that has no route, so the caller can see what it asked for.
ground.incident('water-tanks-offline', {
  'GET /api/water/tanks': (req, g) => {
    const tanks = [
      { id: 'potable', litres: 312, capacity: 400 },
      { id: 'grey', litres: 141, capacity: 300 },
      { id: 'brine', litres: 38, capacity: 120 },
    ];
    g.accept('tanks', 'levels', { tanks });
    return g.json(200, { loop: { recovered: 93 }, tanks });
  },

  'GET /api/water/filters/next': (req, g) => {
    g.accept('filters', 'C-4', { due: '2027-01-05' });
    return g.json(200, { filter: 'C-4', due: '2027-01-05' });
  },

  'POST /api/water/dispense': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.crew !== 'string' || !(body.ml > 0)) {
      return g.json(422, { error: 'A cup needs an id, a crew member and a volume in ml' });
    }
    g.accept('dispense', body.id, { crew: body.crew, drink: body.drink, ml: body.ml });
    return g.json(200, { poured: body.id }, { 'X-MCC-Coffee': 'cold' });
  },

  // Paths Earth has no route for, answered with a 404 that names them.
  'GET /api/water//tanks': (req, g) => g.json(404, { error: 'No such route on Earth: ' + g.url.pathname }),
  'GET /api/water//filters/next': (req, g) => g.json(404, { error: 'No such route on Earth: ' + g.url.pathname }),
  'POST /api/water//dispense': (req, g) => g.json(404, { error: 'No such route on Earth: ' + g.url.pathname }),
});
