// Ground Link screen. mount() draws the screen once; render() redraws the live
// part (status, signal, outbox) from station.comms state after every flush.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.innerHTML =
      '<div class="live"></div>' +
      '<form class="compose">' +
        '<label for="compose-text">New message to Earth</label>' +
        '<div class="compose-row">' +
          '<input id="compose-text" type="text" autocomplete="off" placeholder="Is anyone down there?">' +
          '<button type="submit">Send</button>' +
        '</div>' +
      '</form>';
    root.addEventListener('submit', (event) => this.submit(event));
    this.render();
  },

  renderHTML(outbox, lastStatus) {
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const icon = (path, className) => '<svg class="' + className + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
    const stuck = outbox.filter((m) => m.state === 'sending').length;
    const ok = stuck === 0;

    const rows = outbox.map((m) =>
      '<li class="msg" data-msg-state="' + m.state + '">' +
        '<div class="msg-body">' +
          '<div class="from">' + escape(m.from) + ' <span class="time">' + escape(m.time || '') + '</span></div>' +
          '<div class="text">' + escape(m.text) + '</div>' +
        '</div>' +
        '<div class="state">' +
          (m.state === 'delivered'
            ? icon('M5 12.5l4.5 4.5L19 7.5', 'icon') + 'Delivered <span class="detail">' + escape(m.deliveredAt) + '</span>'
            : icon('M12 3a9 9 0 1 0 9 9', 'icon spin') + 'Sending… <span class="detail">retry ' + m.retries + '</span>') +
        '</div>' +
      '</li>').join('');

    // The ground signal: a carrier wave while Earth answers, a flat line while it doesn't.
    const points = [];
    for (let i = 0; i <= 60; i++) {
      const y = ok ? 60 + Math.sin(i / 3.1) * 28 : 104 + Math.sin(i * 7.3) * 2;
      points.push(i * 10 + ',' + y.toFixed(1));
    }

    return (
      '<header class="head">' +
        '<div class="title">' +
          icon('M10.4 10a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M8.5 6.5a5 5 0 0 0 0 7M15.5 6.5a5 5 0 0 1 0 7M5.6 3.6a9 9 0 0 0 0 12.8M18.4 3.6a9 9 0 0 1 0 12.8M12 12v9M9 21h6', 'antenna') +
          '<div><h1>Ground Link</h1><p>Comms module, Station Localhost</p></div>' +
        '</div>' +
        '<p class="status">' + (ok ? 'Uplink nominal' : 'Uplink lost') + '</p>' +
      '</header>' +
      '<section class="signal">' +
        '<div class="signal-head"><span>Ground signal, last 60 s</span>' +
          '<span class="signal-text">' + (ok ? 'Locked, ' + outbox.length + ' of ' + outbox.length + ' acked' : 'No response') + '</span></div>' +
        '<svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">' +
          '<path class="grid" d="M0 30H600M0 60H600M0 90H600"/><polyline points="' + points.join(' ') + '"/></svg>' +
      '</section>' +
      '<section class="outbox-box">' +
        '<div class="outbox-head"><h2>Outbox</h2>' +
          '<span class="meta">' + stuck + ' queued' + (lastStatus ? ', last reply ' + lastStatus : '') + '</span></div>' +
        '<ul class="outbox">' + rows + '</ul>' +
      '</section>' +
      (ok ? '' : '<p class="alert" role="alert">' + icon('M12 3.5l9.5 17h-19zM12 10v4.5M12 17.6v.4', 'icon') +
        'Uplink rejected by ground. Retrying every 6 s, forever.</p>')
    );
  },

  render() {
    const outbox = station.comms.outbox;
    const stuck = outbox.some((m) => m.state === 'sending');
    this.root.dataset.status = stuck ? 'lost' : 'ok';
    this.root.querySelector('.live').innerHTML = this.renderHTML(outbox, station.comms.lastStatus);
    const send = this.root.querySelector('.compose button');
    send.disabled = stuck;
    send.textContent = stuck ? 'Outbox full' : 'Send';
  },

  submit(event) {
    event.preventDefault();
    const input = this.root.querySelector('.compose input');
    const text = input.value.trim();
    if (!text) return;
    station.comms.queue({ id: 'msg-you-' + Date.now(), from: 'You', time: new Date().toTimeString().slice(0, 5), text: text });
    input.value = '';
    this.render();
    station.comms.flush();
  },
};
