// Earth's side of cargo-resupply (#148). Earth's logistics desk reads resupply
// orders and downmass lists as JSON objects: an id and the lines, each an item
// and a quantity. Anything else bounces with a 422.
ground.incident('cargo-resupply', {
  'POST /api/cargo/orders': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (typeof body === 'string') {
      return g.json(422, { error: 'Expected an order object, got a string' }, { 'X-Logistics-Mood': 'confused' });
    }
    const lines = body && typeof body === 'object' && Array.isArray(body.lines) ? body.lines : [];
    if (typeof body?.id !== 'string' || !lines.length || !lines.every((line) => typeof line?.item === 'string' && Number.isInteger(line.qty) && line.qty > 0)) {
      return g.json(422, { error: 'An order needs an id and at least one line, each an item and a quantity' });
    }
    g.accept('order', body.id, { lines: lines.map((line) => ({ item: line.item, qty: line.qty })) });
    return g.json(200, { accepted: body.id, ship: 'Mule C-9' }, { 'X-Logistics': 'Coffee filters are a priority item' });
  },

  'POST /api/cargo/downmass': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (typeof body === 'string') {
      return g.json(422, { error: 'Expected a list object, got a string' }, { 'X-Logistics-Mood': 'confused' });
    }
    const lines = body && typeof body === 'object' && Array.isArray(body.lines) ? body.lines : [];
    if (typeof body?.id !== 'string' || !lines.length || !lines.every((line) => typeof line?.item === 'string' && Number.isInteger(line.qty) && line.qty > 0)) {
      return g.json(422, { error: 'A downmass list needs an id and at least one line, each an item and a quantity' });
    }
    g.accept('downmass', body.id, { lines: lines.map((line) => ({ item: line.item, qty: line.qty })) });
    return g.json(200, { accepted: body.id, ship: 'Mule C-9' });
  },
});
