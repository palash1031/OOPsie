// Station-keeping. Once an orbit, Helm nudges the station back into its box with
// a short pulse in fine mode, so the arrays and antennas stay where Earth expects.
station.keeping = {
  async nudge() {
    const next = station.config.nav.keeping;
    return station.helm.send({ id: next.id, kind: 'nudge', mode: 'fine', power: station.helm.thrustFor('fine') });
  },
};
