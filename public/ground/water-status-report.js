// Earth's side of water-status-report (#168). Mission Control files Reclaim's daily
// water report, and the crew digest goes to Dr. Osei. Neither takes a line with a
// placeholder still in it.
ground.incident('water-status-report', {
  'POST /api/water/report': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.text !== 'string') {
      return g.json(422, { error: 'A water report needs an id and its text' });
    }
    const placeholder = /\$\{[^}]*\}?/.exec(body.text);
    if (placeholder) return g.json(422, { error: 'Report contains an unfilled placeholder: ' + placeholder[0] });
    g.accept('report', body.id, { text: body.text, level: body.level });
    return g.json(200, { filed: body.id });
  },

  'POST /api/crew/digest': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.lines) || !body.lines.every((line) => typeof line === 'string')) {
      return g.json(422, { error: 'A digest needs an id and its lines' });
    }
    const placeholder = /\$\{[^}]*\}?/.exec(body.lines.join('\n'));
    if (placeholder) return g.json(422, { error: 'Digest contains an unfilled placeholder: ' + placeholder[0] });
    g.accept('digest', body.id, { from: body.from, lines: body.lines });
    return g.json(200, { queued: body.id }, { 'X-Flight-Surgeon': 'Reading it tonight' });
  },
});
