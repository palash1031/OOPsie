// Earth's side of airlock-port-lookup (#186). Earth knows the station's four ports
// by name, matched letter for letter: PORT-1 (Kestrel is docked there) to PORT-4.
ground.incident('airlock-port-lookup', {
  'GET /api/dock/ports': (req, g) =>
    g.json(200, {
      ports: [
        { id: 'PORT-1', berth: 'Forward', occupant: 'Kestrel' },
        { id: 'PORT-2', berth: 'Zenith', occupant: null },
        { id: 'PORT-3', berth: 'Nadir', occupant: null },
        { id: 'PORT-4', berth: 'Aft', occupant: null },
      ],
    }),

  'GET /api/dock/ports/:name': (req, g) => {
    const ports = [
      { id: 'PORT-1', berth: 'Forward', occupant: 'Kestrel' },
      { id: 'PORT-2', berth: 'Zenith', occupant: null },
      { id: 'PORT-3', berth: 'Nadir', occupant: null },
      { id: 'PORT-4', berth: 'Aft', occupant: null },
    ];
    const port = ports.find((p) => p.id === g.params.name);
    if (!port) return g.json(404, { error: "No port '" + g.params.name + "'. Ports are PORT-1 to PORT-4." });
    g.accept('port', g.header(req, 'X-Request-Id') || port.id, { port: port.id });
    return g.json(200, port);
  },

  'POST /api/dock/berth': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.vehicle !== 'string' || typeof body.port !== 'string') {
      return g.json(422, { error: 'A berth needs a vehicle and a port' });
    }
    if (!['PORT-1', 'PORT-2', 'PORT-3', 'PORT-4'].includes(body.port)) {
      return g.json(422, { error: "No port '" + body.port + "' to berth " + body.vehicle + ' at' });
    }
    if (body.port === 'PORT-1') return g.json(409, { error: 'PORT-1 is occupied by Kestrel' });
    g.accept('berth', body.vehicle, { vehicle: body.vehicle, port: body.port });
    return g.json(200, { berthed: body.vehicle, port: body.port }, { 'X-MCC-Note': 'Spelled like a local' });
  },
});
