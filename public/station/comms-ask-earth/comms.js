// Comms: the station's line to Earth. Earth's search answers the crew's
// questions (Ask Earth) and searches the message archive, on one route.
station.comms = {
  // The URL for a search on Earth.
  searchUrl(q) {
    return '/api/comms/search?q=' + q;
  },
};
