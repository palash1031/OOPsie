// Earth's side of comms-uplink (#142). Earth only takes JSON messages with a string id.
ground.incident('comms-uplink', {
  'POST /uplink': async (req, g) => {
    const body = await g.body(req); // 415 for anything but JSON
    if (body instanceof Response) return body;
    if (!body || typeof body !== 'object' || typeof body.id !== 'string') {
      return g.json(422, { error: 'Message needs a string id' });
    }
    g.accept('uplink', body.id, body);
    return g.json(200, { ack: body.id });
  },
});
