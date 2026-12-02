// Earth's side of comms-inbox (#153). Earth delivers three messages to Ground
// Link's inbox. For each delivery it records one read receipt per message and
// one copy of the crew's drafts, and answers each with 204 No Content: done,
// nothing to send back. A second copy is a duplicate: 409, and logged as one.
ground.incident('comms-inbox', (() => {
  const MESSAGES = [
    { id: 'm-1', from: 'Mission Control', time: '13:58', subject: 'Weather window for Mule C-9', preview: 'Launch window opens Tuesday 06:10 UTC. Winds are calm.' },
    { id: 'm-2', from: 'Mom', time: '14:01', subject: 'Happy birthday back, from Mom', preview: 'Thank you sweetie! Are you eating vegetables up there?' },
    { id: 'm-3', from: 'Earth Logistics', time: '14:03', subject: 'Coffee filters shipped', preview: 'One (1) coffee filter, on Mule C-9. Tracking CF-1.' },
  ];

  /** Whether Earth already recorded this since it last delivered the inbox. */
  const recorded = (g, kind, id) => {
    const delivered = g.entries('inbox').at(-1)?.at ?? 0;
    return g.entries(kind).some((entry) => entry.id === id && entry.at >= delivered);
  };

  return {
    'GET /api/comms/inbox': (req, g) => {
      const since = g.query.get('since');
      if (since === null) {
        g.accept('inbox', 'delivery', { messages: MESSAGES.length });
        return g.json(200, { messages: MESSAGES });
      }
      const after = MESSAGES.findIndex((message) => message.id === since);
      if (after < 0) return g.json(404, { error: 'No message ' + since + ' in this inbox' });
      g.accept('sync', since, { since });
      return g.json(200, { messages: MESSAGES.slice(after + 1) });
    },

    'POST /api/comms/receipts': async (req, g) => {
      const body = await g.body(req);
      if (body instanceof Response) return body;
      if (!body || !MESSAGES.some((message) => message.id === body.id)) {
        return g.json(422, { error: 'A read receipt needs the id of a message in the inbox' });
      }
      if (recorded(g, 'receipt', body.id)) {
        g.accept('duplicate', body.id, { of: 'receipt' });
        return g.json(409, { error: 'Receipt for ' + body.id + ' already recorded' }, { 'X-MCC-Note': "Kip's mom is counting" });
      }
      g.accept('receipt', body.id);
      return g.json(204);
    },

    'PUT /api/comms/drafts': async (req, g) => {
      const body = await g.body(req);
      if (body instanceof Response) return body;
      if (!body || !Array.isArray(body.drafts)) return g.json(422, { error: 'Drafts need a list of drafts' });
      if (recorded(g, 'drafts', 'drafts')) {
        g.accept('duplicate', 'drafts', { of: 'drafts' });
        return g.json(409, { error: 'Drafts already recorded' });
      }
      g.accept('drafts', 'drafts', { count: body.drafts.length });
      return g.json(204);
    },
  };
})());
