// Earth's side of nav-burn-clock (#143). Earth's new scheduler sends burn times
// in Unix seconds. Arming takes milliseconds, and Mission Control's calendar takes
// ISO times. Earth turns down anything before 2026.
ground.incident('nav-burn-clock', {
  'GET /api/nav/burns': (req, g) => {
    const burns = [{ id: 'B-77', kind: 'prograde', at: 1796266800, dv: 1.8 }];
    // The hidden checks ask for one more burn, to see a new one arm on time.
    const probe = g.query.get('probe');
    if (probe) burns.push({ id: probe, kind: 'radial', at: 1796270400, dv: 0.4 });
    return g.json(200, { generatedAt: '2026-12-02T14:02:40.000Z', burns }, { 'X-Scheduler': 'v2, live since Monday' });
  },

  'POST /api/nav/arm': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Number.isFinite(body.at)) {
      return g.json(422, { error: 'Arming needs a burn id and its time in milliseconds' });
    }
    if (body.at < Date.UTC(2026, 0, 1)) {
      return g.json(409, { error: 'Burn ' + body.id + ' armed for ' + g.iso(body.at) + ': that is in the past' });
    }
    if (body.at > Date.UTC(2100, 0, 1)) {
      return g.json(422, { error: 'Burn ' + body.id + ' armed for ' + g.iso(body.at) + ': Mission Control does not plan that far ahead' });
    }
    g.accept('arm', body.id, { at: body.at });
    return g.json(200, { armed: body.id, at: body.at }, { 'X-MCC-Coffee': 'cold' });
  },

  'POST /api/nav/windows': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    const opens = body && typeof body.opens === 'string' ? new Date(body.opens) : null;
    if (!body || typeof body.id !== 'string' || !opens || Number.isNaN(opens.getTime())) {
      return g.json(422, { error: 'A window needs a burn id and an ISO opening time' });
    }
    const year = opens.getUTCFullYear();
    if (year < 2026) {
      return g.json(422, { error: 'Window opens in ' + year + ". Mission Control's calendar doesn't go back that far." });
    }
    if (year >= 2100) {
      return g.json(422, { error: 'Window opens in ' + year + ". Mission Control's calendar doesn't go that far ahead." });
    }
    g.accept('window', body.id, { opens: opens.toISOString(), minutes: body.minutes });
    return g.json(200, { scheduled: body.id });
  },
});
