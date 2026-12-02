// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    comms: {
      // Earth's comms API: the inbox, read receipts, and Earth's copy of the crew's drafts.
      inbox: '/api/comms/inbox',
      receipts: '/api/comms/receipts',
      drafts: '/api/comms/drafts',
      // After a failure, try again soon, then every 6 s.
      retry: { firstMs: 2000, everyMs: 6000 },
      // The crew's unsent drafts, and how they like their inbox sorted.
      unsent: JSON.parse(localStorage.getItem('comms.drafts') || '[]'),
      inboxPrefs: JSON.parse(localStorage.getItem('comms.inbox.prefs') || '{}'),
    },
  };
};
