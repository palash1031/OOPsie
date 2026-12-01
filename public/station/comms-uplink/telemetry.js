// Telemetry: life support readings, beamed to Earth on the same uplink.
station.telemetry = {
  async report(reading) {
    const response = await fetch(station.config.comms.endpoint, {
      method: 'POST',
      headers: station.comms.buildHeaders(),
      body: station.comms.serialize({ id: reading.id, from: 'Telemetry', text: 'O2 ' + reading.o2 + '%, CO2 ' + reading.co2 + '%' }),
    });
    if (!response.ok) {
      throw new Error('telemetry rejected by ground (' + response.status + ')');
    }
    return response.json();
  },
};
