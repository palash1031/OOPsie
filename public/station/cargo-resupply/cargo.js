// Stowage: the cargo hold, and its paperwork with Earth. Everything Stowage
// sends to Earth's logistics desk is encoded and posted from here.
station.cargo = {
  // An order or a list as Earth's logistics desk reads it: JSON text with the id,
  // the station, and each line's item and quantity. Notes and bins stay aboard.
  encode(data) {
    return JSON.stringify({
      id: data.id,
      station: 'Localhost',
      lines: data.lines.map((line) => ({ item: line.item, qty: line.qty })),
    });
  },

  // Posts an order or a list to Earth, and returns Earth's answer.
  async send(path, data) {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(this.encode(data)),
    });
    const reply = await response.json();
    if (!response.ok) {
      throw Object.assign(new Error(data.id + ' rejected by Earth (' + response.status + '): ' + reply.error), { status: response.status });
    }
    return reply;
  },
};
