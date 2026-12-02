// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    water: {
      // Earth takes a water report every day, and the crew digest is what Dr. Osei reads each night.
      report: '/api/water/report',
      digest: '/api/crew/digest',
      reportId: 'WR-1227',
      digestId: 'DG-1227',
      tanks: [
        { id: 'potable', label: 'Potable', litres: 328, capacity: 400 },
        { id: 'grey', label: 'Grey water', litres: 141, capacity: 300 },
        { id: 'brine', label: 'Brine', litres: 38, capacity: 120 },
      ],
      // Whether Reclaim files the daily water report, as the crew set it.
      daily: JSON.parse(localStorage.getItem('water.report') || '{}').daily === true,
    },
  };
};
