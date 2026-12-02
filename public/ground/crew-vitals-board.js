// Earth's side of crew-vitals-board (#180). Earth's medical feed has everyone's
// latest vitals. The flight surgeon reads the shift handoff as HTML, the way a
// browser would: a comment hides everything after it, closed or not. Each crew
// member's acknowledgement is logged.
ground.incident('crew-vitals-board', {
  'GET /api/crew/vitals': (req, g) =>
    g.json(200, {
      at: '2027-01-08T07:45:00Z',
      crew: [
        { id: 'RUIZ', name: 'Cmdr. Ruiz', hr: 91, spo2: 96 },
        { id: 'OSEI', name: 'Dr. Osei', hr: 58, spo2: 99 },
        { id: 'TOLL', name: 'Eng. Toll', hr: 64, spo2: 98 },
        { id: 'KIP', name: 'Kip', hr: 96, spo2: 98 },
      ],
    }),

  'POST /api/med/ack': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || !['RUIZ', 'OSEI', 'TOLL', 'KIP'].includes(body.crew)) return g.json(422, { error: 'An acknowledgement needs a crew member' });
    g.accept('ack', body.crew);
    return g.json(200, { acknowledged: body.crew });
  },

  'POST /api/med/handoff': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.html !== 'string') {
      return g.json(422, { error: 'A handoff needs an id and its HTML' });
    }
    // What the flight surgeon can see: everything outside comments.
    const visible = body.html.replace(/<!--[\s\S]*?(?:-->|$)/g, '');
    const crew = ['RUIZ', 'OSEI', 'TOLL', 'KIP'].filter((id) => visible.includes('data-crew="' + id + '"'));
    if (crew.length < 4) return g.json(422, { error: 'Handoff mentions ' + crew.length + ' of 4 crew' });
    g.accept('handoff', body.id, { crew: crew.length });
    return g.json(200, { received: body.id, crew: crew.length }, { 'X-Flight-Surgeon': 'Notes noted' });
  },
});
