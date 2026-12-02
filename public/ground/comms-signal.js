// Earth's side of comms-signal (#187). Earth's signal meter allows Ground Link
// one reading every 5 s. A poll sooner than that is throttled: 429, Retry-After: 5.
// Once Ground Link is over the limit, the uplink is throttled too, until 10 s
// after its last throttled poll. Each time the station boots it tunes the meter
// to its band, and Earth counts afresh from there.
ground.incident('comms-signal', (() => {
  const POLL_MS = 5000;
  const PENALTY_MS = 10000;
  const BANDS = ['S', 'X', 'Ka'];

  /** Entries of a kind since the station last tuned in. */
  const session = (g, kind) => {
    const tuned = g.entries('tune').at(-1)?.at ?? 0;
    return g.entries(kind).filter((entry) => entry.at >= tuned);
  };

  return {
    'PUT /api/comms/band': async (req, g) => {
      const body = await g.body(req);
      if (body instanceof Response) return body;
      if (!body || !BANDS.includes(body.band)) return g.json(422, { error: 'Earth listens on S, X or Ka band' });
      g.accept('tune', body.band);
      return g.json(200, { band: body.band, readings: 'one every 5 s' });
    },

    'GET /api/comms/signal': (req, g) => {
      const last = session(g, 'signal').at(-1);
      if (last && Date.now() - last.at < POLL_MS) {
        g.accept('throttled', 'signal');
        return g.json(429, { error: 'Too Many Requests: one signal reading per 5 s' }, { 'Retry-After': '5' });
      }
      const band = session(g, 'tune').at(-1)?.id ?? 'S';
      g.accept('signal', 'reading', { band });
      return g.json(200, { band, dbm: -87, lock: true }, { 'X-MCC-Note': 'Same as a second ago' });
    },

    'POST /uplink': async (req, g) => {
      const throttled = session(g, 'throttled').at(-1);
      if (throttled && Date.now() - throttled.at < PENALTY_MS) {
        const wait = Math.ceil((throttled.at + PENALTY_MS - Date.now()) / 1000);
        return g.json(429, { error: 'Too Many Requests: Ground Link is over its limit' }, { 'Retry-After': String(wait) });
      }
      const body = await g.body(req);
      if (body instanceof Response) return body;
      if (!body || typeof body.id !== 'string') return g.json(422, { error: 'Message needs a string id' });
      g.accept('uplink', body.id, body);
      return g.json(200, { ack: body.id });
    },
  };
})());
