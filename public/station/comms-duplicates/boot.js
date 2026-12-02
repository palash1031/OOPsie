// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();

  station.comms.queue({ id: 'msg-ruiz-1771', from: 'Cmdr. Ruiz', time: '17:21', text: 'Coffee filter ETA? Asking for a friend. The friend is me.' });
  station.comms.queue({ id: 'msg-osei-1772', from: 'Dr. Osei', time: '17:22', text: 'Vitals attached. The Commander’s caffeine level is now a vital sign.' });
  station.comms.queue({ id: 'msg-toll-1773', from: 'Eng. Toll', time: '17:23', text: 'Array B logs for the ground team, as promised.' });
  station.comms.queue({ id: 'msg-kip-1774', from: 'Kip (intern)', time: '17:24', text: 'testing my idempotency keys!! this should arrive exactly once' });

  station.ui.mount(document.getElementById('ground-link'));

  // The outbox first, then the latest life-support reading.
  station.comms.flush().then(() => station.telemetry.report({ id: 'tlm-1775', o2: 20.9, co2: 0.04 }));
  setInterval(() => station.comms.flush(), station.config.comms.retryMs);
};
