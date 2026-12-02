// Earth's side of crew-roster (#188). Earth's crew service moved to version 2 last
// night: every answer now wraps its list in data, with meta beside it, and says
// X-API-Version: 2. The muster has to count all six crew aboard.
ground.incident('crew-roster', {
  'GET /api/crew/roster': (req, g) => {
    const crew = [
      { id: 'RUIZ', name: 'Cmdr. Ruiz', role: 'Commander' },
      { id: 'OSEI', name: 'Dr. Osei', role: 'Medical officer' },
      { id: 'TOLL', name: 'Eng. Toll', role: 'Engineer' },
      { id: 'KIP', name: 'Kip', role: 'Intern' },
      { id: 'LINDQVIST', name: 'Spc. Lindqvist', role: 'Payload specialist' },
      { id: 'YOU', name: 'You', role: 'On-call engineer' },
    ];
    // The hidden checks ask for a roster with one more name on it, to see a fresh one read.
    const probe = g.query.get('probe');
    if (probe) crew.push({ id: probe, name: 'Visiting inspector', role: 'Visitor' });
    return g.json(200, { data: { crew }, meta: { version: 2, generatedAt: '2027-01-16T09:40:00Z' } }, { 'X-API-Version': '2' });
  },

  'GET /api/crew/schedule': (req, g) =>
    g.json(
      200,
      {
        data: {
          schedule: [
            { id: 'apt-1', crew: 'OSEI', what: 'Bloodwork', at: '08:30', done: true },
            { id: 'apt-2', crew: 'KIP', what: 'Eye test', at: '09:15', done: true },
            { id: 'apt-3', crew: 'RUIZ', what: 'Recheck', at: '11:00', done: false },
            { id: 'apt-4', crew: 'TOLL', what: 'Treadmill test', at: '14:30', done: false },
          ],
        },
        meta: { version: 2, generatedAt: '2027-01-16T09:40:00Z' },
      },
      { 'X-API-Version': '2' },
    ),

  'POST /api/crew/muster': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.present)) {
      return g.json(422, { error: 'A muster needs an id and a list of who is present' });
    }
    if (body.id === 'muster-0116') {
      const aboard = ['RUIZ', 'OSEI', 'TOLL', 'KIP', 'LINDQVIST', 'YOU'];
      const counted = aboard.filter((id) => body.present.includes(id)).length;
      if (counted < aboard.length) return g.json(422, { error: 'Muster lists ' + counted + ' of ' + aboard.length + ' crew' });
    }
    g.accept('muster', body.id, { present: body.present });
    return g.json(200, { mustered: body.id, present: body.present.length }, { 'X-API-Version': '2' });
  },

  'POST /api/med/appointments/ack': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string') return g.json(422, { error: 'An acknowledgement needs an appointment id' });
    g.accept('appointment-ack', body.id);
    return g.json(200, { acknowledged: body.id });
  },
});
