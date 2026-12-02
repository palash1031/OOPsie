// Earth's side of cargo-manifest (#165). Logistics stores each item it's sent,
// which takes 200 ms (a bulky one, 20 kg or more, takes 1.5 s), and takes a
// manifest only once every item it lists is in the store. An item that's still
// being stored isn't in yet.
ground.incident('cargo-manifest', {
  'POST /api/cargo/items': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || typeof body.item !== 'string' || !Number.isInteger(body.qty) || body.qty <= 0) {
      return g.json(422, { error: 'An item needs an id, a name and a quantity' });
    }
    const storing = g.memory.storing || (g.memory.storing = {});
    storing[body.id] = (storing[body.id] || 0) + 1;
    try {
      await g.delay(Number(body.kg) >= 20 ? 1500 : 200);
    } finally {
      storing[body.id] -= 1;
    }
    g.accept('item', body.id, { item: body.item, qty: body.qty });
    return g.json(200, { stored: body.id });
  },

  'POST /api/cargo/manifests': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !Array.isArray(body.items) || !body.items.length || !body.items.every((id) => typeof id === 'string')) {
      return g.json(422, { error: 'A manifest needs an id and the ids of the items it lists' });
    }
    // Logistics checks the manifest against the store, which takes a moment of its own.
    await g.delay(120);
    const storing = g.memory.storing || {};
    const stored = new Set(g.entries('item').map((entry) => entry.id));
    const received = body.items.filter((id) => stored.has(id) && !storing[id]).length;
    if (received < body.items.length) {
      return g.json(409, { error: 'Manifest ' + body.id + ' references ' + body.items.length + ' items, received ' + received });
    }
    g.accept('manifest', body.id, { items: body.items });
    return g.json(200, { accepted: body.id }, { 'X-Logistics': 'Merry Christmas from Earth' });
  },
});
