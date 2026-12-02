// Earth's side of comms-ask-earth (#169). One search for the crew's questions and
// the message archive, with a single parameter, q. Earth answers what it heard,
// and turns down any parameter it doesn't know.
ground.incident('comms-ask-earth', {
  'GET /api/comms/search': (req, g) => {
    const unknown = [...g.query.keys()].find((key) => key !== 'q');
    if (unknown !== undefined) return g.json(400, { error: "Unknown parameter '" + unknown + "'" });
    const q = g.query.get('q');
    if (q === null || !q.trim()) return g.json(400, { error: 'A search needs a question, q' });
    g.accept('search', q, { q });
    const answers = {
      'Coffee #1 supplier': [
        { title: 'Torra Lisboa, Lisbon', detail: 'rated #1 by three space agencies' },
        { title: 'Mule C-9 manifest', detail: 'two bags of Torra Lisboa, for Station Localhost' },
      ],
      'happy birthday mom & dad': [{ title: 'happy birthday mom & dad!!', detail: 'Kip, 1 Dec 2025, delivered' }],
    };
    return g.json(200, { q, results: answers[q] || [] }, { 'X-MCC-Note': 'Whole questions only' });
  },
});
