// Earth news: Mission Control's short digest, shown in a strip across Ground Link.
station.news = {
  items: [],
  error: null,

  // Reads a digest from Earth.
  async load(url = station.config.comms.news) {
    const response = await fetch(url, { headers: station.comms.authHeaders() });
    if (!response.ok) {
      throw new Error('Couldn’t load Earth news (' + response.status + ')');
    }
    return response.json();
  },

  async refresh() {
    try {
      const digest = await this.load();
      this.items = digest.items;
      this.error = null;
    } catch (error) {
      this.error = error.message;
    }
    station.ui.render();
  },
};
