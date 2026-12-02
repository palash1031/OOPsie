// The arrival checklist. Before a vehicle docks, Earth preps the port it's coming
// to: the vestibule pressurized, the capture latches armed, the lights on.
station.checklist = {
  /** The last prep: { vehicle, port, state: 'pending' | 'ready' | 'rejected', error }. */
  prep: null,

  // Preps the port picked in the docking form for its arrival.
  async prepare() {
    const vehicle = document.getElementById('vehicle').value;
    const port = document.getElementById('port').value;
    this.prep = { vehicle, port, state: 'pending', error: null };
    station.ui.render();
    const response = await fetch(station.config.dock.prep, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vehicle, port, items: station.config.dock.checklist }),
    });
    const reply = await response.json();
    if (response.ok) {
      this.prep = { vehicle, port, state: 'ready', error: null };
    } else {
      this.prep = { vehicle, port, state: 'rejected', error: reply.error };
      console.warn('dockmaster › arrival prep rejected (' + response.status + '): ' + reply.error);
    }
    station.ui.render();
  },
};
