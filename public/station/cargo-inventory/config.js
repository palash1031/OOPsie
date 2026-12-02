// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // Which items the crew wants the inventory to show: all of them, or only the ones running low.
  const filters = JSON.parse(localStorage.getItem('cargo.filters') || '{}');

  return {
    cargo: {
      // Earth's inventory service: every item in the hold, the crew's pick lists, and stock updates.
      inventoryApi: '/api/v1/cargo',
      show: filters.show === 'low' ? 'low' : 'all',
      lowBelow: 5,
      ship: { craft: 'Mule C-12', due: '15 Jan 08:00 UTC' },
      unaccounted: 3,
      crew: { RUIZ: 'Cmdr. Ruiz', OSEI: 'Dr. Osei', TOLL: 'Eng. Toll', KIP: 'Kip' },
    },
  };
};
