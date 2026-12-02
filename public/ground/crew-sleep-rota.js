// Earth's side of crew-sleep-rota (#172). Earth keeps the station's sleep rota:
// one crew member to a bunk. Mission Control planned tonight's night watch for
// Toll, who sleeps last.
ground.incident('crew-sleep-rota', {
  'POST /api/crew/rota': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.bunks)) {
      return g.json(422, { error: 'A rota needs an id and a list of bunks' });
    }
    const names = { RUIZ: 'Cmdr. Ruiz', OSEI: 'Dr. Osei', TOLL: 'Eng. Toll', KIP: 'Kip' };
    const name = (id) => names[id] || id;
    const crew = body.bunks.map((bunk) => bunk && bunk.crew).filter(Boolean);
    const repeated = crew.find((id, i) => crew.indexOf(id) !== i);
    if (repeated) {
      // Tonight's rota should have all four; a probe rota only its own names.
      const missing = body.id === 'rota-1231' ? ['OSEI', 'TOLL', 'KIP', 'RUIZ'].filter((id) => !crew.includes(id)) : [];
      const list = missing.map(name);
      const unassigned = list.length ? '; ' + (list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : list[0]) + ' unassigned' : '';
      const count = crew.filter((id) => id === repeated).length;
      return g.json(422, { error: name(repeated) + ' assigned to ' + count + ' bunks' + unassigned });
    }
    g.accept('rota', body.id, { crew });
    return g.json(200, { saved: body.id, crew: crew.length }, { 'X-MCC-Note': 'Happy New Year from the ground' });
  },

  'POST /api/crew/watch': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.awake !== 'string') {
      return g.json(422, { error: 'A night watch needs an id and who is awake' });
    }
    if (body.awake !== 'TOLL') {
      const names = { RUIZ: 'Cmdr. Ruiz', OSEI: 'Dr. Osei', TOLL: 'Eng. Toll', KIP: 'Kip' };
      return g.json(409, { error: 'Tonight’s night watch is planned for Eng. Toll, not ' + (names[body.awake] || body.awake) });
    }
    g.accept('watch', body.id, { awake: body.awake, until: body.until });
    return g.json(200, { watch: body.awake, until: body.until });
  },
});
