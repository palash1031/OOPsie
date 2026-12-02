// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  const cups = JSON.parse(localStorage.getItem('water.cups') || '{}');
  return {
    water: {
      // Earth keeps the count of what everyone drinks, and the flight surgeon signs off EVA plans.
      usage: '/api/water/usage',
      dispense: '/api/water/dispense',
      hydration: '/api/water/hydration',
      tanks: [
        { id: 'potable', label: 'Potable', litres: 312, capacity: 400 },
        { id: 'grey', label: 'Grey water', litres: 141, capacity: 300 },
        { id: 'brine', label: 'Brine', litres: 38, capacity: 120 },
      ],
      crew: { RUIZ: 'Cmdr. Ruiz', OSEI: 'Dr. Osei', TOLL: 'Eng. Toll', KIP: 'Kip' },
      // Each crew member's daily water ration in ml, as Dr. Osei set them.
      rations: JSON.parse(localStorage.getItem('water.rations') || '{}'),
      // This morning's queue at the dispenser.
      queue: [{ id: 'CUP-0741', crew: 'RUIZ', drink: 'coffee', ml: cups.coffee }],
      // Today's spacewalk: who goes out, and how much water their suit's drink bag needs.
      eva: { id: 'EVA-12', crew: [{ crew: 'TOLL', ml: 500 }] },
    },
  };
};
