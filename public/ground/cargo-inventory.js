// Earth's side of cargo-inventory (#181). Logistics retired inventory API v1
// overnight. Every v1 call answers 410 Gone, with a Sunset header (when it was
// retired) and a Link header naming its v2 successor. v2 has the same shape.
ground.incident('cargo-inventory', {
  'GET /api/v1/cargo/:what': (req, g) =>
    g.json(
      410,
      { error: 'API v1 was retired on 2027-01-09. Use /api/v2/cargo.' },
      {
        Sunset: 'Sat, 09 Jan 2027 00:00:00 GMT',
        Link: '</api/v2/cargo/' + g.params.what + '>; rel="successor-version"',
        'X-Logistics-Memo': 'Sent to Localhost on 1 Dec 2026',
      },
    ),

  'POST /api/v1/cargo/:what': (req, g) =>
    g.json(
      410,
      { error: 'API v1 was retired on 2027-01-09. Use /api/v2/cargo.' },
      {
        Sunset: 'Sat, 09 Jan 2027 00:00:00 GMT',
        Link: '</api/v2/cargo/' + g.params.what + '>; rel="successor-version"',
        'X-Logistics-Memo': 'Sent to Localhost on 1 Dec 2026',
      },
    ),

  'GET /api/v2/cargo/items': (req, g) => {
    const items = [
      { item: 'Coffee filters', count: 12, bin: 'C-12' },
      { item: 'Scrubber cartridges', count: 2, bin: 'A-03' },
      { item: 'Socks', count: 37, bin: 'F-09' },
      { item: 'Spare rubber duck', count: 1, bin: 'B-77' },
      { item: 'Tea', count: 40, bin: 'G-02' },
    ];
    g.accept('items', 'inventory', { count: items.length });
    return g.json(200, { items });
  },

  'GET /api/v2/cargo/picks': (req, g) => {
    const picks = [
      { id: 'P-4', for: 'KIP', lines: [{ item: 'Socks', qty: 2, bin: 'F-09' }] },
      { id: 'P-5', for: 'RUIZ', lines: [{ item: 'Coffee filters', qty: 1, bin: 'C-12' }] },
    ];
    g.accept('picks', 'picks', { count: picks.length });
    return g.json(200, { picks });
  },

  'POST /api/v2/cargo/stock': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.item !== 'string' || !Number.isInteger(body.count) || body.count < 0) {
      return g.json(422, { error: 'A stock update needs an id, an item and a count' });
    }
    if (!['A-03', 'B-77', 'C-12', 'F-09', 'G-02'].includes(body.bin)) {
      return g.json(422, { error: "No bin '" + body.bin + "' in the inventory" });
    }
    g.accept('stock', body.id, { bin: body.bin, item: body.item, count: body.count });
    return g.json(200, { updated: body.bin, count: body.count });
  },
});
