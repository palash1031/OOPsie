// The pharmacy. Sickbay orders the week's restock from Earth: a week's supply
// for each prescription with a valid dose. Lines with an invalid dose stay off.
station.pharmacy = {
  /** The last order sent: null until Earth answers, then { id, items, ok, status }. */
  order: null,

  async restock(id = station.config.med.order, lines = station.med.prescriptions()) {
    const items = lines.filter((p) => station.med.validDose(p.dose)).map((p) => ({ item: p.item, dose: p.dose, qty: p.perDay * 7 }));
    const response = await fetch(station.config.med.restock, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, items }),
    });
    const reply = await response.json();
    this.order = { id, items, ok: response.ok, status: response.status };
    if (!response.ok) {
      throw new Error('restock rejected (' + response.status + '): ' + reply.error);
    }
    return reply;
  },
};
