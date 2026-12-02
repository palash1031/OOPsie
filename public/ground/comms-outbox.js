// Earth's side of comms-outbox (#161). In deep-space packet mode, Ground Link
// sends everything as base64. Earth decodes the bytes as UTF-8, and turns down
// a packet whose text comes out mangled. Messages, the crew status line and
// telemetry all come in on the same route.
ground.incident('comms-outbox', {
  'POST /api/comms/packets': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    const kinds = { message: 'packet', status: 'status', telemetry: 'telemetry' };
    if (!body || typeof body.id !== 'string' || !kinds[body.type] || typeof body.data !== 'string') {
      return g.json(422, { error: 'A packet needs an id, a type and its data in base64' });
    }
    let bytes;
    try {
      bytes = Uint8Array.from(atob(body.data), (c) => c.charCodeAt(0));
    } catch {
      return g.json(422, { error: 'Packet ' + body.id + ' is not valid base64' });
    }
    const text = new TextDecoder().decode(bytes);
    if (text.includes('�')) {
      return g.json(422, { error: 'Packet ' + body.id + ' arrived mangled: its bytes are not UTF-8 text' });
    }
    g.accept(kinds[body.type], body.id, { from: body.from, text });
    return g.json(200, { received: body.id, text }, { 'X-MCC-Note': 'Feelings received' });
  },
});
