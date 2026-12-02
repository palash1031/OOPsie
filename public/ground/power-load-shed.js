// Earth's side of power-load-shed (#147). The station is in eclipse on 41% battery.
// Earth signs off Gridline's shedding plan and its eclipse breaker locks. It refuses
// a plan that sheds a critical load, and locks that leave one out.
ground.incident('power-load-shed', {
  'GET /api/power/state': (req, g) => {
    const loads = [
      { id: 'life', name: 'Life Support', kw: 4.2 },
      { id: 'comms', name: 'Comms', kw: 1.1 },
      { id: 'nav', name: 'Nav', kw: 0.8 },
      { id: 'galley', name: 'Galley and wardroom', kw: 2.4 },
      { id: 'lab', name: 'Science lab racks', kw: 3.0 },
    ];
    // The hidden checks ask for one more load, to see a fresh plan shed it.
    const probe = g.query.get('probe');
    if (probe) loads.push({ id: probe, name: 'Test heater', kw: 0.3 });
    return g.json(200, { battery: 41, eclipse: true, sunrise: '14:52', solarKw: 0, loads }, { 'X-MCC-Note': 'Night side. Bring a jumper.' });
  },

  'POST /api/power/shed': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.shed)) {
      return g.json(422, { error: 'A shedding plan needs an id and a list of loads to shed' });
    }
    const critical = body.shed.find((load) => ['life', 'comms', 'nav'].includes(load));
    if (critical) return g.json(422, { error: 'refusing to shed a critical load: ' + critical });
    g.accept('shed', body.id, { shed: body.shed });
    return g.json(200, { id: body.id, shed: body.shed });
  },

  'POST /api/power/locks': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.locks)) {
      return g.json(422, { error: 'Breaker locks need an id and a list of loads' });
    }
    const names = { life: 'life support', comms: 'comms', nav: 'nav' };
    const missing = Object.keys(names).find((load) => !body.locks.includes(load));
    if (missing) return g.json(409, { error: names[missing] + ' breaker must be locked during eclipse' });
    g.accept('locks', body.id, { locks: body.locks });
    return g.json(200, { id: body.id, locked: body.locks });
  },
});
