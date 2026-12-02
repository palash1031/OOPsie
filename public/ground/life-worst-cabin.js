// Earth's side of life-worst-cabin (#166). Earth relays the cabin sensors, and
// signs off on the worst-cabin alarm and the fan boost, but only for the cabin
// that really has the most CO2. It knows two sweeps: the cabins now, and a fresh
// set of three more that the hidden checks ask for.
ground.incident('life-worst-cabin', (() => {
  const air = { o2: 20.9, pressureKpa: 101.3, humidity: 46, tempC: 22.1, crew: 6 };
  const sweeps = [
    { at: '14:31', cabins: [{ cabin: 1, ppm: 950 }, { cabin: 2, ppm: 1200 }, { cabin: 3, ppm: 4800 }] },
    { at: '14:32', probe: true, cabins: [{ cabin: 5, ppm: 700 }, { cabin: 6, ppm: 10000 }, { cabin: 7, ppm: 999 }] },
  ];
  // The reading with the most CO2 in the sweep this cabin is in, or null for a cabin Earth doesn't know.
  const worstWith = (cabin) => {
    const sweep = sweeps.find((s) => s.cabins.some((c) => c.cabin === cabin));
    return sweep ? sweep.cabins.reduce((a, b) => (b.ppm > a.ppm ? b : a)) : null;
  };

  return {
    'GET /api/atmo/cabins': (req, g) => {
      const sweep = sweeps.find((s) => !!s.probe === !!g.query.get('probe'));
      return g.json(200, { at: sweep.at, ...air, cabins: sweep.cabins }, { 'X-Sensor-Relay': 'Cabin 3 smells of cinnamon' });
    },

    'POST /api/atmo/worst': async (req, g) => {
      const body = await g.body(req);
      if (body instanceof Response) return body;
      if (!body || typeof body.id !== 'string' || !Number.isInteger(body.cabin)) {
        return g.json(422, { error: 'A worst-cabin report needs an id and a cabin number' });
      }
      const worst = worstWith(body.cabin);
      if (!worst) return g.json(422, { error: 'No cabin ' + body.cabin + ' on this station' });
      if (worst.cabin !== body.cabin || worst.ppm !== body.ppm) {
        return g.json(409, { error: 'Worst cabin is cabin ' + worst.cabin + ' at ' + worst.ppm + ' ppm, not cabin ' + body.cabin + ' at ' + body.ppm });
      }
      g.accept('worst', body.id, { cabin: body.cabin, ppm: body.ppm });
      return g.json(200, { acknowledged: body.cabin });
    },

    'POST /api/atmo/fans': async (req, g) => {
      const body = await g.body(req);
      if (body instanceof Response) return body;
      if (!body || !Number.isInteger(body.cabin)) return g.json(422, { error: 'A fan boost needs a cabin number' });
      const worst = worstWith(body.cabin);
      if (!worst) return g.json(422, { error: 'No cabin ' + body.cabin + ' on this station' });
      if (worst.cabin !== body.cabin) {
        return g.json(409, { error: 'The boost goes to the worst cabin: cabin ' + worst.cabin + ' at ' + worst.ppm + ' ppm, not cabin ' + body.cabin });
      }
      g.accept('fans', 'cabin-' + body.cabin, { cabin: body.cabin });
      return g.json(200, { boosting: body.cabin }, { 'X-MCC-Note': 'Save us a cookie' });
    },
  };
})());
