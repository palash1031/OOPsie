// Earth's side of comms-family-calls (#145). Earth's comms API wants the
// station's token on every request, as the standard bearer header:
// Authorization: Bearer EC-7f3a9c. Earth books the crew's calls home and sends
// the news digest only to requests that carry it.
ground.incident('comms-family-calls', (() => {
  const TOKEN = 'EC-7f3a9c';

  /** Earth's 401 for a request without the station's token, or null if it has it. */
  const refuse = (req, g) => {
    const header = g.header(req, 'Authorization') || '';
    const bearer = /^Bearer ([^\s]+)$/.exec(header);
    if (bearer && bearer[1] === TOKEN) return null;
    // A missing header can't be read either: Earth answers both the same way.
    const [error, detail] = bearer ? ['invalid_token', 'Token not recognised'] : ['invalid_request', 'Could not read a Bearer token'];
    return g.json(401, { error, detail }, { 'WWW-Authenticate': 'Bearer error="' + error + '"' });
  };

  return {
    'POST /api/comms/calls': async (req, g) => {
      const refused = refuse(req, g);
      if (refused) return refused;
      const body = await g.body(req);
      if (body instanceof Response) return body;
      if (!body || typeof body.id !== 'string' || typeof body.crew !== 'string' || typeof body.with !== 'string') {
        return g.json(422, { error: 'A call needs an id, a crew member and who they are calling' });
      }
      g.accept('call', body.id, { crew: body.crew, with: body.with, slot: body.slot });
      return g.json(200, { booked: body.id, slot: body.slot, antenna: 'DSN Madrid' }, { 'X-MCC-Note': 'Keep it under an hour' });
    },

    'GET /api/comms/news': (req, g) => {
      const refused = refuse(req, g);
      if (refused) return refused;
      g.accept('news', g.query.get('probe') || 'digest');
      return g.json(200, {
        at: '14:00 UTC',
        items: [
          { id: 'n-301', title: 'Mule C-9 cleared for launch on Tuesday' },
          { id: 'n-302', title: 'Lisbon roasters report a record harvest' },
          { id: 'n-303', title: 'Mission Control’s coffee machine fixed, briefly' },
        ],
      });
    },
  };
})());
