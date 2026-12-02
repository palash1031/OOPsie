// Comms: the station's line to Earth. Every Ground Link request to Earth's comms
// API goes through request(): it sends JSON, and hands back Earth's reply.
station.comms = {
  async request(method, url, body) {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error(reply.error + ' (' + response.status + ')');
    }
    return response.json();
  },
};
