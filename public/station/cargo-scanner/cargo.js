// Stowage: the cargo hold. The crew scans a bin's label with the handheld
// scanner, and Stowage asks Earth what's in that bin.
station.cargo = {
  /** This shift's scans, oldest first: { code, bin, found }. */
  scans: [],

  // A scanned code, as the bin id Earth knows it. The SK-2 puts BIN: in front of every code.
  parseBin(scan) {
    return scan.slice(3);
  },

  // Asks Earth what's in a bin. `ref` is the scanner's reference for the scan, if it has one.
  async lookup(id, ref) {
    const response = await fetch(station.config.cargo.bins + '/' + id + (ref ? '?scan=' + encodeURIComponent(ref) : ''));
    const reply = await response.json();
    if (!response.ok) {
      throw Object.assign(new Error('bin lookup failed (' + response.status + '): ' + reply.error), { status: response.status });
    }
    return reply;
  },

  // One scan: which bin it is, and what's in it.
  async scan(code, ref) {
    const entry = { code, bin: null, found: null };
    this.scans.push(entry);
    station.ui.render();
    try {
      entry.bin = await this.lookup(this.parseBin(code), ref);
      entry.found = true;
    } catch (error) {
      entry.found = false;
      console.warn('stowage › scan ' + code + ': ' + error.message);
    }
    station.ui.render();
    return entry;
  },
};
