// Earth's side of cargo-pick-list (#185). Today's pick list names each pick's bin
// in a field spelled binID. Bins are looked up by exact id, and the route plan
// needs a real bin for every stop.
ground.incident('cargo-pick-list', {
  'GET /api/cargo/picks': (req, g) => {
    const picks = [
      { item: 'Coffee filters', qty: 12, binID: 'C-12' },
      { item: 'Socks', qty: 30, binID: 'F-09' },
      { item: 'Tea', qty: 4, binID: 'G-02' },
    ];
    // The hidden checks ask for one more pick, to see a new one resolve.
    if (g.query.get('probe')) picks.push({ item: 'Probe', qty: 1, binID: 'B-77' });
    return g.json(200, { list: 'P-13', picks });
  },

  'GET /api/cargo/bins/:id': (req, g) => {
    const bins = {
      'A-03': { holds: 'Scrubber cartridges', rack: 'fore rack' },
      'B-77': { holds: 'Spare rubber duck', rack: 'locker' },
      'C-12': { holds: 'Coffee filters', rack: 'aft rack' },
      'F-09': { holds: 'Socks', rack: 'aft rack' },
      'G-02': { holds: 'Tea', rack: 'galley rack' },
    };
    const id = g.params.id;
    if (!bins[id]) return g.json(404, { error: "No bin '" + id + "'" });
    g.accept('bin', id, { ref: g.query.get('ref') });
    return g.json(200, { id, ...bins[id] });
  },

  'POST /api/cargo/route': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.stops) || !body.stops.length) {
      return g.json(422, { error: 'A route needs an id and its stops' });
    }
    const missing = body.stops.findIndex((stop) => typeof stop !== 'string');
    if (missing >= 0) {
      return g.json(422, { error: 'Stop ' + (missing + 1) + ' has no bin (' + JSON.stringify(body.stops[missing]) + ')' }, { 'X-Logistics-Mood': 'lost' });
    }
    const unknown = body.stops.find((stop) => !['A-03', 'B-77', 'C-12', 'F-09', 'G-02'].includes(stop));
    if (unknown) return g.json(422, { error: "No bin '" + unknown + "' to stop at" });
    g.accept('route', body.id, { stops: body.stops });
    return g.json(200, { route: body.id, stops: body.stops });
  },
});
