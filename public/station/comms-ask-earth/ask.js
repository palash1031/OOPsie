// Ask Earth: the crew's questions for Mission Control's search, with Earth's answers.
station.ask = {
  questions: [],

  // Asks Earth one question, and keeps the answer for the panel.
  async submit(q, crew) {
    const question = { q, crew, state: 'asking', results: [] };
    this.questions.push(question);
    station.ui.render();
    try {
      const response = await fetch(station.comms.searchUrl(q));
      const reply = await response.json();
      if (!response.ok) throw new Error('search failed (' + response.status + '): ' + reply.error);
      question.results = reply.results;
      question.state = 'answered';
      if (!reply.results.length) console.warn('comms › Ask Earth: 0 results for "' + q + '"');
    } catch (error) {
      question.state = 'failed';
      console.warn('comms › Ask Earth ' + error.message);
    }
    station.ui.render();
  },
};
