// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // How the crew like their temperatures.
  const units = JSON.parse(localStorage.getItem('sickbay.units') || '{}');

  return {
    med: {
      // Earth's medical feed has each crew member's latest vitals; the flight surgeon takes the daily report.
      vitals: '/api/crew/vitals',
      report: '/api/med/report',
      temp: units.temp === 'F' ? 'F' : 'C',
      // The crew Sickbay knows, by crew id.
      crew: {
        RUIZ: { name: 'Cmdr. Ruiz', role: 'Commander' },
        OSEI: { name: 'Dr. Osei', role: 'Medical officer' },
        TOLL: { name: 'Eng. Toll', role: 'Engineer' },
        KIP: { name: 'Kip', role: 'Intern' },
      },
    },
  };
};
