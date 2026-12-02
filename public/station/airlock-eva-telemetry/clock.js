// The station clock. Station time is UTC: the computer's clock, plus a correction
// for when the station's clock drifts from Earth's. Every request to Earth is
// stamped with it, in its X-Station-Time header and its at field.
station.clock = {
  // Station time, in milliseconds since 1970.
  now() {
    return Date.now() + station.config.clock.offsetMs;
  },
};
