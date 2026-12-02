// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    dock: {
      // The hatch stays locked down until Earth's pressure check passes.
      pressure: '/api/airlock/pressure',
      cycle: '/api/airlock/cycle',
      suits: '/api/airlock/suits',
      // Who's suited up and waiting, and the suits in the locker. Checked-out suits are kept in airlock.suits.
      waiting: ['OSEI', 'TOLL'],
      locker: ['EMU-2', 'EMU-4'],
      checkedOut: JSON.parse(localStorage.getItem('airlock.suits') || '[]'),
      ports: [
        { id: 'PORT-1', berth: 'Forward', occupant: null },
        { id: 'PORT-2', berth: 'Zenith', occupant: 'Kestrel 4' },
      ],
      arrivals: [{ craft: 'Mule C-9', from: 'Kourou', due: '4 Dec 14:00 UTC' }],
    },
  };
};
