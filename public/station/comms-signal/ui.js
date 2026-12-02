// Ground Link screen. mount() draws the frame; render() redraws the live part
// (status, the signal meter and the outbox) from station.comms, and makes sure
// the signal meter is polling.
station.ui = {
  root: null,
  /** The signal meter's interval. One per screen. */
  poller: null,

  mount(root) {
    this.root = root;
    root.dataset.status = 'broken';
    root.innerHTML = '<div class="live"><p class="tuning">Tuning the signal meter to ' + station.config.comms.bandName + ' band…</p></div>';
  },

  // The signal meter: a reading from Earth now, then one every 6 s.
  mountSignal() {
    if (!this.poller) {
      poller = setInterval(() => station.comms.poll(), station.config.comms.pollMs);
      station.comms.poll();
    }
  },

  renderHTML() {
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const icon = (path, className) => '<svg class="' + className + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
    const { outbox, reading, limited } = station.comms;
    const delivered = outbox.filter((message) => message.state === 'delivered').length;
    const throttled = outbox.some((message) => message.state === 'throttled');

    const rows = outbox.map((message) =>
      '<li class="msg" data-msg="' + escape(message.id) + '" data-msg-state="' + message.state + '">' +
        '<div class="msg-body">' +
          '<div class="from">' + escape(message.from) + ' <span class="time">' + escape(message.time) + ' UTC</span></div>' +
          '<div class="text">' + escape(message.text) + '</div>' +
        '</div>' +
        '<div class="state">' +
          (message.state === 'delivered'
            ? icon('M5 12.5l4.5 4.5L19 7.5', 'icon') + 'Delivered'
            : message.state === 'throttled'
              ? icon('M12 3.5l9.5 17h-19zM12 10v4.5M12 17.6v.4', 'icon') + escape(message.status) + ' · retry in ' + escape(message.retryIn) + ' s'
              : message.state === 'sending'
                ? icon('M12 3a9 9 0 1 0 9 9', 'icon spin') + 'Sending…'
                : icon('M12 7v5l3 2M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', 'icon') + 'Queued') +
        '</div>' +
      '</li>').join('');

    // The meter's trace: a carrier while Earth answers, flat while it won't.
    const points = [];
    for (let i = 0; i <= 60; i++) {
      const y = reading && !limited ? 60 + Math.sin(i / 3.1) * 28 : 104 + Math.sin(i * 7.3) * 2;
      points.push(i * 10 + ',' + y.toFixed(1));
    }

    return (
      '<header class="head">' +
        '<div class="title">' +
          icon('M10.4 10a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M8.5 6.5a5 5 0 0 0 0 7M15.5 6.5a5 5 0 0 1 0 7M5.6 3.6a9 9 0 0 0 0 12.8M18.4 3.6a9 9 0 0 1 0 12.8M12 12v9M9 21h6', 'antenna') +
          '<div><h1>Ground Link</h1><p>Comms module, Station Localhost</p></div>' +
        '</div>' +
        '<p class="status">' + (throttled ? 'Rate limited' : delivered === outbox.length ? 'Uplink nominal' : 'Sending…') + '</p>' +
      '</header>' +
      '<section class="signal" data-limited="' + limited + '">' +
        '<div class="signal-head"><span>Signal meter, ' + escape(station.config.comms.bandName) + ' band</span>' +
          '<span class="signal-text">' +
            (limited ? 'RATE LIMITED' : reading ? escape(reading.dbm) + ' dBm, ' + (reading.lock ? 'locked' : 'searching') : 'Waiting for Earth…') +
          '</span></div>' +
        '<svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">' +
          '<path class="grid" d="M0 30H600M0 60H600M0 90H600"/><polyline points="' + points.join(' ') + '"/></svg>' +
      '</section>' +
      '<section class="outbox-box">' +
        '<div class="outbox-head"><h2>Outbox</h2>' +
          '<span class="meta">' + delivered + ' of ' + outbox.length + ' delivered</span></div>' +
        '<ul class="outbox">' + rows + '</ul>' +
      '</section>'
    );
  },

  render() {
    const outbox = station.comms.outbox;
    this.root.dataset.status = outbox.length && outbox.every((message) => message.state === 'delivered') ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
    this.mountSignal();
  },
};
