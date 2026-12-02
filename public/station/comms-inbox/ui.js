// Ground Link screen. mount() draws the frame once; render() redraws the live
// part (status, signal, the inbox and the drafts) from station state.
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
    const { inbox, drafts } = station;
    const { unsent, inboxPrefs } = station.config.comms;
    const unread = inbox.messages.filter((message) => !message.read).length;
    const failing = inbox.messages.some((message) => !message.read && message.failed);

    // Newest first unless the crew asked otherwise; times are Earth's, from the messages.
    const shown = [...inbox.messages];
    if (inboxPrefs.sort !== 'oldest') shown.reverse();
    const rows = shown.map((message) => {
      const receipt = message.read ? 'sent' : message.failed ? 'failed' : 'sending';
      return (
        '<li class="mail" data-mail="' + escape(message.id) + '" data-receipt="' + receipt + '">' +
          '<div class="mail-body">' +
            '<div class="from">' + escape(message.from) + ' <span class="time">' + escape(message.time) + ' UTC</span></div>' +
            '<div class="subject">' + escape(message.subject) + '</div>' +
            '<div class="preview">' + escape(message.preview) + '</div>' +
          '</div>' +
          '<div class="state">' +
            (receipt === 'sent'
              ? icon('M5 12.5l4.5 4.5L19 7.5', 'icon') + 'Read'
              : receipt === 'failed'
                ? icon('M12 3.5l9.5 17h-19zM12 10v4.5M12 17.6v.4', 'icon') + 'Receipt failed · retrying'
                : icon('M12 3a9 9 0 1 0 9 9', 'icon spin') + 'Sending receipt…') +
          '</div>' +
        '</li>'
      );
    }).join('');

    // The ground signal: Earth answers every request, so the carrier stays locked.
    const points = [];
    for (let i = 0; i <= 60; i++) points.push(i * 10 + ',' + (60 + Math.sin(i / 3.1) * 28).toFixed(1));

    const status = failing ? 'Receipts failing' : !inbox.messages.length || unread ? 'Reading inbox…' : 'Uplink nominal';
    const draftLine = unsent.length
      ? unsent.map((draft) => escape(draft.text) + ' <span class="muted">to ' + escape(draft.to) + '</span>').join(', ')
      : 'No drafts';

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
      '<section class="inbox-box">' +
        '<div class="inbox-head"><h2>Inbox</h2>' +
          '<span class="meta">' + inbox.messages.length + ' from Earth, ' + unread + ' unread</span></div>' +
        '<ul class="mail-list">' + rows + '</ul>' +
        (inbox.syncedSince ? '<p class="synced">Asked Earth for anything newer than ' + escape(inbox.syncedSince) + ': nothing yet</p>' : '') +
      '</section>' +
      '<p class="drafts" data-drafts="' + (drafts.saved ? 'saved' : drafts.failed ? 'failed' : 'saving') + '">' +
        '<span class="drafts-label">Drafts</span>' + draftLine +
        '<span class="drafts-state">' + (drafts.saved ? 'Saved on Earth' : drafts.failed ? 'Sync failed · retrying' : 'Saving…') + '</span>' +
      '</p>'
    );
  },

  render() {
    const messages = station.inbox.messages;
    this.root.dataset.status = messages.length && messages.every((message) => message.read) ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
