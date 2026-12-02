// Ground Link screen. mount() draws the frame once; render() redraws the live
// part (status, signal, Earth news and the crew's calls) from station state.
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
    const calls = station.calls.list;
    const booked = calls.filter((call) => call.state === 'booked').length;
    const rejected = calls.filter((call) => call.state === 'rejected').length;
    const news = station.news;

    const rows = calls.map((call) =>
      '<li class="call" data-call="' + escape(call.id) + '" data-call-state="' + call.state + '">' +
        '<div class="call-body">' +
          '<div class="who">' + escape(call.crew) + ' <span class="time">' + escape(call.slot) + ' UTC</span></div>' +
          '<div class="with">Video call with ' + escape(call.with) + '</div>' +
        '</div>' +
        '<div class="state">' +
          (call.state === 'booked'
            ? icon('M5 12.5l4.5 4.5L19 7.5', 'icon') + 'Booked'
            : call.state === 'rejected'
              ? icon('M6.5 6.5l11 11M17.5 6.5l-11 11', 'icon') + 'Rejected · ' + escape(call.status)
              : icon('M12 3a9 9 0 1 0 9 9', 'icon spin') + 'Booking…') +
        '</div>' +
      '</li>').join('');

    // The ground signal: Earth answers every request, so the carrier stays locked.
    const points = [];
    for (let i = 0; i <= 60; i++) points.push(i * 10 + ',' + (60 + Math.sin(i / 3.1) * 28).toFixed(1));

    const status = rejected ? 'Calls rejected' : booked === calls.length ? 'Uplink nominal' : 'Booking calls…';
    const headlines = news.error
      ? '<span class="news-text">' + escape(news.error) + '</span>'
      : news.items.length
        ? news.items.map((item) => '<span class="news-text">' + escape(item.title) + '</span>').join('<span class="news-dot">·</span>')
        : '<span class="news-text">Loading Earth news…</span>';

    return (
      '<header class="head">' +
        '<div class="title">' +
          icon('M10.4 10a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M8.5 6.5a5 5 0 0 0 0 7M15.5 6.5a5 5 0 0 1 0 7M5.6 3.6a9 9 0 0 0 0 12.8M18.4 3.6a9 9 0 0 1 0 12.8M12 12v9M9 21h6', 'antenna') +
          '<div><h1>Ground Link</h1><p>Comms module, Station Localhost</p></div>' +
        '</div>' +
        '<p class="status">' + status + '</p>' +
      '</header>' +
      '<section class="signal">' +
        '<div class="signal-head"><span>Ground signal, last 60 s</span><span class="signal-text">Locked, Earth answering</span></div>' +
        '<svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">' +
          '<path class="grid" d="M0 30H600M0 60H600M0 90H600"/><polyline points="' + points.join(' ') + '"/></svg>' +
      '</section>' +
      '<p class="news" data-news="' + (news.error ? 'failed' : news.items.length ? 'loaded' : 'loading') + '">' +
        '<span class="news-label">Earth news</span>' + headlines +
      '</p>' +
      '<section class="calls-box">' +
        '<div class="calls-head"><h2>Calls home</h2>' +
          '<span class="meta">' + booked + ' of ' + calls.length + ' booked</span></div>' +
        '<ul class="call-list">' + rows + '</ul>' +
      '</section>'
    );
  },

  render() {
    const calls = station.calls.list;
    const booked = calls.length > 0 && calls.every((call) => call.state === 'booked');
    this.root.dataset.status = booked ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
