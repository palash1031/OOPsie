// Ground Link screen. mount() draws the frame once; render() redraws the live
// part (status, signal, the outbox and telemetry) from station state.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.innerHTML = '<div class="live"></div>';
    this.render();
  },

  renderHTML() {
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const icon = (path, className) => '<svg class="' + className + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
    const { outbox } = station.comms;
    const telemetry = station.telemetry.last;
    const delivered = outbox.filter((message) => message.state === 'delivered').length;
    const rejected = outbox.filter((message) => message.state === 'rejected');
    const duplicates = rejected.some((message) => message.status === 409);

    const rows = outbox.map((message) =>
      '<li class="msg" data-msg="' + escape(message.id) + '" data-msg-state="' + message.state + '">' +
        '<div class="msg-body">' +
          '<div class="from">' + escape(message.from) + ' <span class="time">' + escape(message.time) + ' UTC</span></div>' +
          '<div class="text">' + escape(message.text) + '</div>' +
        '</div>' +
        '<div class="state">' +
          (message.state === 'delivered'
            ? icon('M5 12.5l4.5 4.5L19 7.5', 'icon') + 'Delivered'
            : message.state === 'rejected'
              ? icon('M6.5 6.5l11 11M17.5 6.5l-11 11', 'icon') + 'Rejected · ' + (message.status === 409 ? 'duplicate' : escape(message.status)) +
                ' <span class="detail">try ' + message.tries + '</span>'
              : icon('M12 3a9 9 0 1 0 9 9', 'icon spin') + 'Sending…') +
        '</div>' +
      '</li>').join('');

    // The ground signal: Earth answers every request, so the carrier stays locked.
    const points = [];
    for (let i = 0; i <= 60; i++) points.push(i * 10 + ',' + (60 + Math.sin(i / 3.1) * 28).toFixed(1));
    const forever = station.config.comms.retries === Infinity;

    return (
      '<header class="head">' +
        '<div class="title">' +
          icon('M10.4 10a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M8.5 6.5a5 5 0 0 0 0 7M15.5 6.5a5 5 0 0 1 0 7M5.6 3.6a9 9 0 0 0 0 12.8M18.4 3.6a9 9 0 0 1 0 12.8M12 12v9M9 21h6', 'antenna') +
          '<div><h1>Ground Link</h1><p>Comms module, Station Localhost</p></div>' +
        '</div>' +
        '<p class="status">' + (duplicates ? 'Messages deduplicated' : rejected.length ? 'Messages rejected' : delivered === outbox.length ? 'Uplink nominal' : 'Sending…') + '</p>' +
      '</header>' +
      '<section class="signal">' +
        '<div class="signal-head"><span>Ground signal, last 60 s</span><span class="signal-text">Locked, Earth answering</span></div>' +
        '<svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">' +
          '<path class="grid" d="M0 30H600M0 60H600M0 90H600"/><polyline points="' + points.join(' ') + '"/></svg>' +
      '</section>' +
      '<section class="outbox-box">' +
        '<div class="outbox-head"><h2>Outbox</h2>' +
          '<span class="meta">' + delivered + ' of ' + outbox.length + ' delivered</span></div>' +
        '<ul class="outbox">' + rows + '</ul>' +
      '</section>' +
      '<p class="link-line" data-sent="' + (telemetry ? telemetry.state : 'pending') + '">' +
        '<span class="link-label">Telemetry</span>' +
        '<span class="link-text">' + (telemetry ? escape(telemetry.text) : 'Waiting for the outbox') + '</span>' +
        '<span class="link-state">' + (!telemetry ? '…' : telemetry.state === 'sent' ? 'Sent' : telemetry.state === 'rejected' ? 'Rejected' : 'Sending…') + '</span>' +
      '</p>' +
      (rejected.length
        ? '<p class="alert" role="alert">' + icon('M12 3.5l9.5 17h-19zM12 10v4.5M12 17.6v.4', 'icon') +
          'Earth turned down ' + rejected.length + (rejected.length === 1 ? ' message' : ' messages') + '. Retrying every 6 s' + (forever ? ', forever.' : '.') + '</p>'
        : '')
    );
  },

  render() {
    const outbox = station.comms.outbox;
    this.root.dataset.status = outbox.length && outbox.every((message) => message.state === 'delivered') ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
