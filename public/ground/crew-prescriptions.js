// Earth's side of crew-prescriptions (#154). The flight surgeon keeps a copy of
// the crew's prescriptions, as Sickbay checked them. Earth's pharmacy fills the
// weekly restock, RS-1213, which has to cover all four of this week's medicines.
ground.incident('crew-prescriptions', {
  'POST /api/med/rx': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || !Array.isArray(body.rx)) return g.json(422, { error: 'A prescription sync needs a list of prescriptions' });
    g.accept('rx', 'sickbay', { total: body.rx.length, valid: body.rx.filter((p) => p && p.valid === true).length });
    return g.json(200, { synced: body.rx.length }, { 'X-Flight-Surgeon': 'Take with water' });
  },

  'POST /api/med/restock': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.items)) {
      return g.json(422, { error: 'A restock order needs an id and a list of items' });
    }
    const items = body.items.map((line) => line && line.item);
    if (body.id === 'RS-1213') {
      const weekly = ['caffeine', 'melatonin', 'ibuprofen', 'vitamin-d'];
      const missing = weekly.filter((item) => !items.includes(item));
      if (missing.length) {
        return g.json(409, { error: 'Restock is missing ' + missing.length + ' of ' + weekly.length + ' items: ' + missing.join(', ') });
      }
    }
    g.accept('restock', body.id, { items });
    return g.json(200, { ordered: body.id, items: items.length });
  },
});
