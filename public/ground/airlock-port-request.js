// Earth's side of airlock-port-request (#149). Earth keeps the station's port map:
// Kestrel, the crew vehicle, is docked at PORT-1, and PORT-2 to PORT-4 are free.
// A docking request or an arrival prep is cleared for a free port only.
ground.incident('airlock-port-request', {
  'GET /api/dock/ports': (req, g) =>
    g.json(200, {
      ports: [
        { id: 'PORT-1', berth: 'Forward', occupant: 'Kestrel' },
        { id: 'PORT-2', berth: 'Zenith', occupant: null },
        { id: 'PORT-3', berth: 'Nadir', occupant: null },
        { id: 'PORT-4', berth: 'Aft', occupant: null },
      ],
    }),

  'POST /api/dock/requests': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.vehicle !== 'string' || typeof body.port !== 'string') {
      return g.json(422, { error: 'A docking request needs an id, a vehicle and a port' });
    }
    if (body.port === 'PORT-1') return g.json(409, { error: 'PORT-1 is occupied by Kestrel' });
    if (!['PORT-2', 'PORT-3', 'PORT-4'].includes(body.port)) {
      return g.json(422, { error: "No port '" + body.port + "'. Ports are PORT-1 to PORT-4." });
    }
    g.accept('dock', body.id, { vehicle: body.vehicle, port: body.port });
    return g.json(200, { cleared: body.vehicle, port: body.port }, { 'X-MCC-Note': 'Kestrel says hi' });
  },

  'POST /api/dock/prep': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.vehicle !== 'string' || typeof body.port !== 'string') {
      return g.json(422, { error: 'An arrival prep needs a vehicle and a port' });
    }
    if (body.port === 'PORT-1') return g.json(409, { error: 'PORT-1 is occupied by Kestrel' });
    if (!['PORT-2', 'PORT-3', 'PORT-4'].includes(body.port)) {
      return g.json(422, { error: "No port '" + body.port + "'. Ports are PORT-1 to PORT-4." });
    }
    g.accept('prep', body.vehicle, { vehicle: body.vehicle, port: body.port });
    return g.json(200, { prepped: body.port, for: body.vehicle });
  },
});
