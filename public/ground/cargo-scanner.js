// Earth's side of cargo-scanner (#173). Earth keeps the map of the hold, and
// looks a bin up by its exact id. A bin it doesn't know gets a 404 that quotes
// the id it was asked for, and a restock into one gets a 422.
ground.incident('cargo-scanner', {
  'GET /api/cargo/bins/:id': (req, g) => {
    const bins = {
      'A-03': { holds: 'Scrubber cartridges', count: 2, rack: 'fore rack' },
      'B-77': { holds: 'Spare rubber duck', count: 1, rack: 'locker' },
      'C-12': { holds: 'Coffee filters', count: 12, rack: 'aft rack' },
      'F-09': { holds: 'Socks', count: 37, rack: 'aft rack' },
    };
    const id = g.params.id;
    if (!bins[id]) return g.json(404, { error: "No bin '" + id + "'" });
    g.accept('bin', id, { scan: g.query.get('scan') });
    return g.json(200, { id, ...bins[id] });
  },

  'POST /api/cargo/restock': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.bin !== 'string' || typeof body.item !== 'string' || !Number.isInteger(body.qty) || body.qty <= 0) {
      return g.json(422, { error: 'A restock needs a bin, an item and a quantity' });
    }
    if (!['A-03', 'B-77', 'C-12', 'F-09'].includes(body.bin)) {
      return g.json(422, { error: "No bin '" + body.bin + "' to restock" });
    }
    g.accept('restock', body.bin, { item: body.item, qty: body.qty });
    return g.json(200, { restocked: body.bin }, { 'X-Logistics': 'Happy New Year from the hold' });
  },
});
