// Earth's side of water-filter-log (#160). Earth keeps a copy of Reclaim's filter
// log for the maintenance plan, and plans the next filter change: C-4, due 20 December.
ground.incident('water-filter-log', {
  'GET /api/water/filters/next': (req, g) => g.json(200, { filter: 'C-4', due: '2026-12-20' }),

  'POST /api/water/filters': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.entries)) {
      return g.json(422, { error: 'A filter log needs an id and a list of entries' });
    }
    g.accept('filters', body.id, { entries: body.entries });
    return g.json(200, { synced: body.entries.length }, { 'X-MCC-Note': 'Filters are a team sport' });
  },

  'POST /api/water/filters/schedule': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.filter !== 'string') return g.json(422, { error: 'A filter change needs a filter id' });
    g.accept('schedule', body.filter, { due: body.due });
    return g.json(200, { confirmed: body.filter });
  },
});
