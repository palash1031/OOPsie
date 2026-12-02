// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences for Stowage.
  const prefs = JSON.parse(localStorage.getItem('cargo.prefs') || '{}');
  // The families' parcel, as Earth described it when it was packed.
  const parcel = JSON.parse(localStorage.getItem('cargo.parcel') || '{}');

  // Earth's logistics desk takes each item first, then the manifest that lists them.
  const resupply = [
    { id: 'I-701', item: parcel.label || 'Parcel', qty: 1, kg: 4.5, note: 'from ' + (parcel.from || 'Earth') },
    { id: 'I-702', item: 'Coffee filters', qty: 12, kg: 0.6 },
    { id: 'I-703', item: 'Scrubber cartridges', qty: 4, kg: 9 },
    { id: 'I-704', item: 'Socks', qty: 30, kg: 1.8 },
  ];
  const downmass = [
    { id: 'I-301', item: 'Blood samples', qty: 6, kg: 0.4, note: 'keep cold' },
    { id: 'I-302', item: 'Trash bags', qty: 9, kg: 13 },
    { id: 'I-303', item: 'Broken drill', qty: 1, kg: 2.2 },
  ];

  return {
    cargo: {
      sort: prefs.sort === 'name' ? 'name' : 'bin',
      ship: { craft: 'Mule C-11', due: '26 Dec 10:00 UTC' },
      manifestItems: 1216,
      unaccounted: 3,
      bins: [
        { id: 'C-12', holds: 'Coffee filters', left: '4 left' },
        { id: 'A-03', holds: 'Scrubber cartridges', left: '2 left' },
        { id: 'F-09', holds: 'Socks', left: '37 pairs' },
        { id: 'B-77', holds: 'Spare rubber duck', left: '1, just in case' },
      ],
      // The two manifests for the next ship: what comes up, and what goes home.
      resupply: { items: resupply, manifest: { id: 'M-7', ship: 'Mule C-11', items: resupply.map((item) => item.id) } },
      downmass: { items: downmass, manifest: { id: 'D-3', ship: 'Mule C-11', items: downmass.map((item) => item.id) } },
    },
  };
};
