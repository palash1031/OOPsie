// Dockmaster: the docking ports. The crew assigns each arriving vehicle a port;
// Dockmaster looks that port up on Earth's port map, then assigns the berth with Earth.
station.dock = {
  /** Earth's port map: [{ id, berth, occupant }]. */
  ports: [],
  /** Which port each vehicle docks at. */
  assignments: {},
  /** The next arrival's port, as Earth's map has it, once looked up. */
  port: null,
  /** 'pending', then 'found' or 'failed'. */
  lookup: 'pending',
  /** 'pending', then 'assigned' or 'rejected'. */
  berth: 'pending',
  lookups: 0,

  async loadPorts() {
    const response = await fetch(station.config.dock.ports);
    if (!response.ok) {
      throw new Error('port map unavailable (' + response.status + ')');
    }
    this.ports = (await response.json()).ports;
  },

  // Looks an arrival's port up on Earth's port map, and returns Earth's record of it.
  async portFor(arrival, id = 'LOOKUP-' + (this.lookups + 1)) {
    this.lookups += 1;
    const response = await fetch(station.config.dock.ports + '/' + encodeURIComponent(arrival.port), {
      headers: { 'X-Request-Id': id },
    });
    const reply = await response.json();
    if (!response.ok) {
      throw new Error('port lookup failed (' + response.status + '): ' + reply.error);
    }
    return reply;
  },

  // Assigns a vehicle's berth with Earth.
  async assignBerth(vehicle, port) {
    const response = await fetch(station.config.dock.berth, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vehicle, port }),
    });
    const reply = await response.json();
    if (!response.ok) {
      if (this.berth !== 'rejected') console.warn('dockmaster › berth assignment rejected (' + response.status + '): ' + reply.error);
      this.berth = 'rejected';
      return;
    }
    this.berth = 'assigned';
  },

  // Looks up the next arrival's port, then assigns its berth: at the port as Earth's map has it, or else as assigned.
  async resolve() {
    const vehicle = station.config.dock.arriving;
    const arrival = { vehicle, port: this.assignments[vehicle] };
    try {
      this.port = await this.portFor(arrival);
      this.lookup = 'found';
    } catch (error) {
      if (this.lookup !== 'failed') console.warn('dockmaster › ' + error.message);
      this.lookup = 'failed';
    }
    await this.assignBerth(vehicle, this.port ? this.port.id : arrival.port);
    station.ui.render();
  },

  // At boot: Earth's port map, then the next arrival's port and berth, tried again every 6 s until both go through.
  async sync() {
    this.assignments = station.config.dock.assignments;
    station.ui.render();
    try {
      await this.loadPorts();
    } catch (error) {
      console.warn('dockmaster › ' + error.message);
    }
    station.ui.render();
    await this.resolve();
    setInterval(() => {
      if (this.lookup !== 'found' || this.berth !== 'assigned') this.resolve();
    }, station.config.dock.retryMs);
  },
};
