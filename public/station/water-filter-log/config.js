// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    water: {
      // Earth keeps a copy of the filter log, and plans the filter changes.
      filters: '/api/water/filters',
      next: '/api/water/filters/next',
      schedule: '/api/water/filters/schedule',
      tanks: [
        { id: 'potable', label: 'Potable', litres: 312, capacity: 400 },
        { id: 'grey', label: 'Grey water', litres: 141, capacity: 300 },
        { id: 'brine', label: 'Brine', litres: 38, capacity: 120 },
      ],
      // The dispenser's coffee rations, as the crew set them.
      rations: JSON.parse(localStorage.getItem('water.rations') || '{}'),
    },
  };
};
