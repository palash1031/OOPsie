// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    water: {
      // Earth plans each spacewalk's water, and logs every pack and bottle Reclaim fills.
      evaPlan: '/api/water/eva-plan',
      fill: '/api/water/fill',
      tanks: [
        { id: 'potable', label: 'Potable', litres: 296, capacity: 400 },
        { id: 'grey', label: 'Grey water', litres: 152, capacity: 300 },
        { id: 'brine', label: 'Brine', litres: 41, capacity: 120 },
      ],
      crew: { RUIZ: 'Cmdr. Ruiz', OSEI: 'Dr. Osei', TOLL: 'Eng. Toll', KIP: 'Kip' },
    },
  };
};
