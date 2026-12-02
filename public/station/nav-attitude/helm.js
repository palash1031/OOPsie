// Helm: which way the station faces. Earth sends the Sun's and Earth's azimuths in
// degrees. Helm turns the solar arrays to face the Sun and the antenna to face
// Earth, as x and y pointing vectors, and Earth checks both.
station.helm = {
  /** Where Earth says the Sun and Earth are, in degrees, and when it said so. */
  bearings: null,
  /** The last pointing Helm sent for the arrays and for the antenna. */
  arrays: null,
  antenna: null,
  aligned: false,
  locked: false,
  /** Why Earth turned down the arrays' attitude, or the antenna's. */
  attitudeError: null,
  antennaError: null,

  // Degrees to radians.
  toRad(deg) {
    return (deg * Math.PI) / 180;
  },

  // A unit vector along an azimuth in degrees: x to the right, y up.
  pointing(deg) {
    const a = deg;
    return { x: Math.cos(a), y: Math.sin(a) };
  },

  // Reads where the Sun and Earth are.
  async loadBearings() {
    const response = await fetch(station.config.nav.sun);
    if (!response.ok) {
      throw new Error('bearings unavailable (' + response.status + ')');
    }
    const data = await response.json();
    return { asOf: new Date(data.asOf), sunAzimuth: data.sunAzimuth, earthAzimuth: data.earthAzimuth };
  },

  // Turns the solar arrays to an azimuth: the Sun's, normally.
  async alignArrays(azimuth, id = 'ARRAYS') {
    const dir = this.pointing(azimuth);
    if (id === 'ARRAYS') this.arrays = dir;
    const response = await fetch(station.config.nav.attitude, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, azimuth, x: dir.x, y: dir.y }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('attitude rejected (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  // Points the high-gain antenna at Earth.
  async pointAntenna(azimuthToEarth) {
    const dir = this.pointing(azimuthToEarth);
    this.antenna = dir;
    const response = await fetch(station.config.nav.antenna, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'HGA', azimuth: azimuthToEarth, x: dir.x, y: dir.y }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('antenna rejected (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  /** Done once Earth accepts both the arrays and the antenna. */
  settled() {
    return this.aligned && this.locked;
  },

  // Reads the bearings once, then turns the arrays and the antenna, whichever isn't done yet.
  async sync() {
    if (!this.bearings) {
      try {
        this.bearings = await this.loadBearings();
      } catch (error) {
        console.warn('helm › ' + error.message);
      }
    }
    if (!this.bearings) return;
    if (!this.aligned) {
      try {
        await this.alignArrays(this.bearings.sunAzimuth);
        this.aligned = true;
        this.attitudeError = null;
      } catch (error) {
        this.attitudeError = error.message;
        console.warn('helm › ' + error.message);
      }
    }
    if (!this.locked) {
      try {
        await this.pointAntenna(this.bearings.earthAzimuth);
        this.locked = true;
        this.antennaError = null;
      } catch (error) {
        this.antennaError = error.message;
        console.warn('helm › ' + error.message);
      }
    }
    station.ui.render();
  },
};
