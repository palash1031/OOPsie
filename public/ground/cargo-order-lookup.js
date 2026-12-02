// Earth's side of cargo-order-lookup (#157). Logistics' order ids grew past 2^53
// this quarter. Earth writes each id as a JSON number, digit for digit, and again
// as a string, idStr. Tracking and delivery confirmation look an order up by its
// exact id, and a miss names the nearest order Earth has.
ground.incident('cargo-order-lookup', {
  'GET /api/cargo/orders': (req, g) => {
    // Hand-built JSON text, so every digit of each id goes out exactly as Earth has it.
    const rows = [
      '{ "id": 9007199254740990, "idStr": "9007199254740990", "item": "Socks", "qty": 30, "for": "KIP" }',
      '{ "id": 9007199254740993, "idStr": "9007199254740993", "item": "Coffee filters", "qty": 12, "for": "RUIZ" }',
      '{ "id": 9007199254740997, "idStr": "9007199254740997", "item": "Scrubber cartridges", "qty": 4, "for": "TOLL" }',
    ];
    // The hidden checks ask for one more order, to see a new one track.
    if (g.query.get('probe')) rows.push('{ "id": 9007199254740995, "idStr": "9007199254740995", "item": "Tea", "qty": 2, "for": "OSEI" }');
    return g.text(200, '{ "orders": [' + rows.join(', ') + '] }', { 'Content-Type': 'application/json' });
  },

  'GET /api/cargo/orders/:id': (req, g) => {
    const tracking = {
      '9007199254740990': { status: 'Delivered', ship: 'Mule C-9', on: '4 Dec 14:40 UTC', bin: 'F-09' },
      '9007199254740993': { status: 'Delivered', ship: 'Mule C-9', on: '4 Dec 14:40 UTC', bin: 'C-12' },
      '9007199254740995': { status: 'Packed', ship: 'Mule C-10', on: '18 Dec 09:30 UTC', bin: 'G-02' },
      '9007199254740997': { status: 'Packed', ship: 'Mule C-10', on: '18 Dec 09:30 UTC', bin: 'A-03' },
    };
    const id = g.params.id;
    if (!tracking[id]) {
      // The nearest order Earth has, for a client that's a digit or two out.
      const gap = (k) => {
        const d = BigInt(k) - BigInt(id);
        return d < 0n ? -d : d;
      };
      const nearest = /^\d+$/.test(id) ? Object.keys(tracking).reduce((best, k) => (gap(k) < gap(best) ? k : best)) : null;
      return g.json(404, { error: 'No order ' + id + '.' + (nearest ? ' Did you mean ' + nearest + '?' : '') });
    }
    g.accept('track', id);
    return g.json(200, { idStr: id, ...tracking[id] });
  },

  'POST /api/cargo/orders/:id/confirm': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    const known = ['9007199254740990', '9007199254740993', '9007199254740995', '9007199254740997'];
    const id = g.params.id;
    if (!known.includes(id)) {
      const gap = (k) => {
        const d = BigInt(k) - BigInt(id);
        return d < 0n ? -d : d;
      };
      const nearest = /^\d+$/.test(id) ? known.reduce((best, k) => (gap(k) < gap(best) ? k : best)) : null;
      return g.json(404, { error: 'No order ' + id + '.' + (nearest ? ' Did you mean ' + nearest + '?' : '') });
    }
    if (!body || !Number.isInteger(body.received) || body.received <= 0) {
      return g.json(422, { error: 'A delivery confirmation needs the quantity received' });
    }
    g.accept('confirm', id, { received: body.received });
    return g.json(200, { confirmed: id, closed: true }, { 'X-Logistics': 'Order closed. Enjoy the coffee.' });
  },
});
