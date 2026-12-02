// Ground Link screen. mount() draws the frame once; render() redraws the live
// part (status, signal, Ask Earth and the message archive) from station state.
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
    const { questions } = station.ask;
    const { search } = station.archive;
    const unanswered = questions.some((question) => question.state !== 'answered' || !question.results.length);
    const results = (list) =>
      '<ul class="results">' +
        list.map((result) => '<li><span class="result-title">' + escape(result.title) + '</span> <span class="result-detail">' + escape(result.detail) + '</span></li>').join('') +
      '</ul>';

    const asked = questions.map((question) =>
      '<li class="question" data-state="' + question.state + '" data-results="' + question.results.length + '">' +
        '<div class="asked"><span class="who">' + escape(question.crew) + ' asked</span> <q>' + escape(question.q) + '</q></div>' +
        (question.state === 'asking'
          ? '<p class="answer">' + icon('M12 3a9 9 0 1 0 9 9', 'icon spin') + 'Asking Earth…</p>'
          : question.state === 'failed'
            ? '<p class="answer">' + icon('M6.5 6.5l11 11M17.5 6.5l-11 11', 'icon') + 'Search failed</p>'
            : question.results.length
              ? '<p class="answer found">' + icon('M5 12.5l4.5 4.5L19 7.5', 'icon') + question.results.length + (question.results.length === 1 ? ' result' : ' results') + '</p>' + results(question.results)
              : '<p class="answer">' + icon('M12 3.5l9.5 17h-19zM12 10v4.5M12 17.6v.4', 'icon') + '0 results</p>') +
      '</li>').join('');

    const archive = !search
      ? ''
      : '<div class="question" data-state="' + search.state + '">' +
          '<div class="asked"><span class="who">' + escape(search.crew) + ' searched for</span> <q>' + escape(search.q) + '</q></div>' +
          (search.state === 'searching'
            ? '<p class="answer">' + icon('M12 3a9 9 0 1 0 9 9', 'icon spin') + 'Searching…</p>'
            : search.state === 'failed'
              ? '<p class="answer">' + icon('M6.5 6.5l11 11M17.5 6.5l-11 11', 'icon') + 'Search failed (' + escape(search.status) + ')</p>'
              : '<p class="answer found">' + icon('M5 12.5l4.5 4.5L19 7.5', 'icon') + search.results.length + (search.results.length === 1 ? ' message' : ' messages') + '</p>' + results(search.results)) +
        '</div>';

    // The ground signal: Earth answers every request, so the carrier stays locked.
    const points = [];
    for (let i = 0; i <= 60; i++) points.push(i * 10 + ',' + (60 + Math.sin(i / 3.1) * 28).toFixed(1));

    return (
      '<header class="head">' +
        '<div class="title">' +
          icon('M10.4 10a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M8.5 6.5a5 5 0 0 0 0 7M15.5 6.5a5 5 0 0 1 0 7M5.6 3.6a9 9 0 0 0 0 12.8M18.4 3.6a9 9 0 0 1 0 12.8M12 12v9M9 21h6', 'antenna') +
          '<div><h1>Ground Link</h1><p>Comms module, Station Localhost</p></div>' +
        '</div>' +
        '<p class="status">' + (unanswered ? 'Search broken' : 'Uplink nominal') + '</p>' +
      '</header>' +
      '<section class="signal">' +
        '<div class="signal-head"><span>Ground signal, last 60 s</span><span class="signal-text">Locked, Earth answering</span></div>' +
        '<svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">' +
          '<path class="grid" d="M0 30H600M0 60H600M0 90H600"/><polyline points="' + points.join(' ') + '"/></svg>' +
      '</section>' +
      '<section class="panel ask-earth">' +
        '<div class="panel-head"><h2>Ask Earth</h2><span class="meta">Mission Control’s search</span></div>' +
        '<ul class="questions">' + asked + '</ul>' +
      '</section>' +
      '<section class="panel archive">' +
        '<div class="panel-head"><h2>Message archive</h2><span class="meta">Kept on Earth</span></div>' +
        archive +
      '</section>'
    );
  },

  render() {
    const { questions } = station.ask;
    const answered = questions.length > 0 && questions.every((question) => question.state === 'answered' && question.results.length > 0);
    this.root.dataset.status = answered ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
