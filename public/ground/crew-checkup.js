// Earth's side of crew-checkup (#163). Earth's crew roster numbers the crew 1 to 4.
// The flight surgeon books checkups by those ids, and keeps track of who's in
// each sickbay room.
ground.incident('crew-checkup', {
  'GET /api/crew': (req, g) =>
    g.json(200, {
      crew: [
        { id: 1, name: 'Cmdr. Ruiz', role: 'Commander' },
        { id: 2, name: 'Dr. Osei', role: 'Medical officer' },
        { id: 3, name: 'Eng. Toll', role: 'Engineer' },
        { id: 4, name: 'Kip', role: 'Intern' },
      ],
    }),

  'POST /api/med/checkups': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.crew)) {
      return g.json(422, { error: 'A checkup needs an id and a list of crew' });
    }
    if (!body.crew.length) return g.json(422, { error: 'A checkup needs at least one crew member' });
    const unknown = body.crew.filter((id) => ![1, 2, 3, 4].includes(id));
    if (unknown.length) return g.json(422, { error: 'No crew member with id ' + unknown.map((id) => JSON.stringify(id)).join(', ') });
    g.accept('checkup', body.id, { crew: body.crew, room: body.room });
    return g.json(200, { booked: body.id, at: '10:30' }, { 'X-Flight-Surgeon': 'Bring a sleeve you can roll up' });
  },

  'POST /api/med/room': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.room !== 'string' || !Array.isArray(body.crew)) {
      return g.json(422, { error: 'A room report needs a room and a list of crew' });
    }
    if (body.use === 'checkup' && !body.crew.length) {
      return g.json(409, { error: 'Room ' + body.room + ' is in use for a checkup, with nobody in it' });
    }
    const unknown = body.crew.filter((id) => ![1, 2, 3, 4].includes(id));
    if (unknown.length) return g.json(422, { error: 'No crew member with id ' + unknown.map((id) => JSON.stringify(id)).join(', ') });
    g.accept('room', body.room, { crew: body.crew, use: body.use });
    return g.json(200, { room: body.room, crew: body.crew.length });
  },
});
