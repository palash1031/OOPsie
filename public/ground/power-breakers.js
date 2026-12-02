// Earth's side of power-breakers (#171). Earth reads the station's breakers. LS-1,
// LS-3 and LS-4 are closed. LS-2, the life support backup, is open until the station
// closes it. Each station boot reads the grid first, and LS-2 is open again from
// there, as it was when the incident began. The next eclipse, E-301, starts at 14:30.
ground.incident('power-breakers', {
  'GET /api/power/state': (req, g) => {
    // A station boot starts here.
    g.accept('boot', 'grid');
    return g.json(200, { battery: 88, solarKw: 3.1, at: '14:08', eclipse: { id: 'E-301', starts: '14:30' } });
  },

  'GET /api/power/breakers/:id': (req, g) => {
    const id = g.params.id;
    const breaker = { 'LS-1': ['Life support main', 31], 'LS-2': ['Life support backup', 9], 'LS-3': ['Galley', 18], 'LS-4': ['Comms backup', 12] }[id];
    if (!breaker) return g.json(404, { error: 'No breaker called ' + id });
    // Only LS-2 is ever open: from each station boot until the station closes it.
    const last = g.entries().filter((entry) => entry.kind === 'boot' || (entry.kind === 'close' && entry.id === id)).pop();
    const closed = id !== 'LS-2' || (!!last && last.kind === 'close');
    return g.json(200, { id, closed, feed: breaker[0], amps: closed ? breaker[1] : 0 }, { 'X-MCC-Note': 'Read at the breaker, not at the screen.' });
  },

  'POST /api/power/breakers/:id/close': (req, g) => {
    const id = g.params.id;
    const breaker = { 'LS-1': ['Life support main', 31], 'LS-2': ['Life support backup', 9], 'LS-3': ['Galley', 18], 'LS-4': ['Comms backup', 12] }[id];
    if (!breaker) return g.json(404, { error: 'No breaker called ' + id });
    // Every close is logged, even one on a breaker that was already closed: closing it cycles it.
    g.accept('close', id);
    return g.json(200, { id, closed: true, feed: breaker[0], amps: breaker[1] });
  },

  'POST /api/power/eclipse-ready': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string') return g.json(422, { error: 'Eclipse readiness needs the eclipse id' });
    const last = g.entries().filter((entry) => entry.kind === 'boot' || (entry.kind === 'close' && entry.id === 'LS-2')).pop();
    if (!last || last.kind !== 'close') return g.json(409, { error: 'LS-2 is open: life support has no backup feed' });
    g.accept('ready', body.id, { breakers: body.breakers });
    return g.json(200, { ready: body.id });
  },
});
