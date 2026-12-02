// Dockmaster: the docking ports. Earth keeps the port map; Dockmaster asks Earth
// to clear each arriving vehicle for the port picked in the docking form.
station.dock = {
  /** Earth's port map: [{ id, berth, occupant }]. */
  ports: [],
  /** The last docking request: { id, vehicle, port, state: 'pending' | 'cleared' | 'rejected', error }. */
  clearance: null,
  requests: 0,

  async loadPorts() {
    const response = await fetch(station.config.dock.ports);
    if (!response.ok) {
      throw new Error('port map unavailable (' + response.status + ')');
    }
    this.ports = (await response.json()).ports;
  },

  // What the docking form says: the vehicle, and the port picked for it.
  readForm() {
    return {
      vehicle: document.getElementById('vehicle').value,
      port: document.getElementById('port').value,
    };
  },

  // Asks Earth to clear the vehicle in the form for the port in the form.
  async request(id = 'REQ-' + (this.requests + 1)) {
    this.requests += 1;
    const { vehicle, port } = this.readForm();
    this.clearance = { id, vehicle, port, state: 'pending', error: null };
    station.ui.render();
    const response = await fetch(station.config.dock.requests, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, vehicle, port }),
    });
    const reply = await response.json();
    if (response.ok) {
      this.clearance = { id, vehicle, port, state: 'cleared', error: null };
    } else {
      this.clearance = { id, vehicle, port, state: 'rejected', error: reply.error };
      console.warn('dockmaster › docking request rejected (' + response.status + '): ' + reply.error);
    }
    station.ui.render();
    return this.clearance;
  },

  // What Request docking does: ask Earth for the port, then prep it for the arrival.
  async submit() {
    await this.request();
    await station.checklist.prepare();
  },

  // At boot: Earth's port map, then the docking form, then the request and the prep.
  async sync() {
    try {
      await this.loadPorts();
    } catch (error) {
      console.warn('dockmaster › ' + error.message);
      return;
    }
    station.ui.renderForm();
    await this.submit();
  },
};
