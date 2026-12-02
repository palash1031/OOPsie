// Earth's side of nav-pulse-sequence (#183). Earth fires each thruster pulse Helm
// asks for: it needs the pulse's id, which thruster, and how many milliseconds.
ground.incident('nav-pulse-sequence', {
  'POST /api/nav/pulse': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.thruster !== 'string' || !Number.isFinite(body.ms) || body.ms <= 0) {
      return g.json(422, { error: 'pulse needs a thruster and a duration' });
    }
    if (typeof body.id !== 'string') return g.json(422, { error: 'pulse needs an id' });
    if (body.ms > 2000) return g.json(422, { error: 'a pulse is at most 2000 ms; that is a burn' });
    g.accept('pulse', body.id, { thruster: body.thruster, ms: body.ms });
    return g.json(200, { fired: body.id, thruster: body.thruster }, { 'X-MCC-Coffee': 'braced for impact' });
  },
});
