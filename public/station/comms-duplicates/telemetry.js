// Telemetry: life-support readings, beamed to Earth through the same send() as the crew's messages.
station.telemetry = {
  /** The last reading Ground Link tried to send: { text, state }. */
  last: null,

  async report(reading) {
    const message = { id: reading.id, from: 'Telemetry', text: 'O2 ' + reading.o2 + '%, CO2 ' + reading.co2 + '%', key: 'gl-' + crypto.randomUUID() };
    this.last = { text: message.text, state: 'sending' };
    station.ui.render();
    try {
      await station.comms.send(message);
      this.last.state = 'sent';
    } catch (error) {
      this.last.state = 'rejected';
      console.warn('telemetry › ' + error.message);
    }
    station.ui.render();
  },
};
