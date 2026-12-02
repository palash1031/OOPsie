// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  const cups = JSON.parse(localStorage.getItem('water.cups') || '{}');
  return {
    water: {
      // Earth's water API. Every endpoint Reclaim calls is built on this base.
      api: '/api/water/',
      // Earth reads the levels from the tanks' sensors.
      tanks: [
        { id: 'potable', label: 'Potable' },
        { id: 'grey', label: 'Grey water' },
        { id: 'brine', label: 'Brine' },
      ],
      crew: { RUIZ: 'Cmdr. Ruiz', OSEI: 'Dr. Osei', TOLL: 'Eng. Toll', KIP: 'Kip' },
      // This morning's queue at the dispenser.
      queue: [{ id: 'CUP-0104', crew: 'RUIZ', drink: 'coffee', ml: cups.coffee }],
    },
  };
};
