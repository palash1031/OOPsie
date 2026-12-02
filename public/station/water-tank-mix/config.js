// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  const cups = JSON.parse(localStorage.getItem('water.cups') || '{}');
  return {
    water: {
      // Earth reads the bladder's sensors, takes the daily water report, and logs every cup poured.
      tanks: '/api/water/tanks',
      report: '/api/water/report',
      dispense: '/api/water/dispense',
      reportId: 'WR-1211',
      crew: { RUIZ: 'Cmdr. Ruiz', OSEI: 'Dr. Osei', TOLL: 'Eng. Toll', KIP: 'Kip' },
      // The urine processor, in litres an hour: what goes in comes out as water or brine.
      processor: { inflow: 2.4, water: 2.2, brine: 0.2 },
      // This morning's queue at the dispenser.
      queue: [{ id: 'T-2', crew: 'OSEI', drink: 'tea', ml: cups.tea }],
    },
  };
};
