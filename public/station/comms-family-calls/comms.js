// Comms: the station's line to Earth. Earth's comms API wants the station's
// token on every request, so everything that talks to it gets its headers here.
station.comms = {
  // The Authorization header for Earth's comms API, with the station's bearer token.
  authHeaders() {
    const { token } = station.config.comms.auth;
    return { Authorization: 'Bearer' + token };
  },
};
