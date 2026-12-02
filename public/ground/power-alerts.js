// Earth's side of power-alerts (#179). The grid is clear: no active alerts. Earth
// checks Gridline's status report against the number of alerts in it, and lets
// the engineer on watch switch breakers by hand.
ground.incident('power-alerts', {
  'GET /api/power/state': (req, g) =>
    g.json(200, {
      battery: 76,
      solarKw: 3.1,
      at: '14:05',
      alerts: [],
      breakers: [
        { id: 'LS-1', closed: true },
        { id: 'LS-2', closed: true },
        { id: 'LS-3', closed: true },
        { id: 'LS-4', closed: true },
      ],
    }, { 'X-MCC-Note': 'All quiet down here.' }),

  'POST /api/power/status': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    if (!body || typeof body.id !== 'string' || !['nominal', 'degraded'].includes(body.grid) || !Number.isInteger(body.alerts)) {
      return g.json(422, { error: 'A status report needs an id, the grid (nominal or degraded) and how many alerts are active' });
    }
    // Degraded means there are alerts, and nominal means there aren't.
    if ((body.grid === 'degraded') !== (body.alerts > 0)) {
      return g.json(409, { error: 'Reported ' + body.grid + ' with ' + body.alerts + ' active alert' + (body.alerts === 1 ? '' : 's') });
    }
    g.accept('status', body.id, { grid: body.grid, alerts: body.alerts });
    return g.json(200, { id: body.id, grid: body.grid });
  },

  'POST /api/power/breakers/:id/toggle': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    const id = g.params.id;
    if (!['LS-1', 'LS-2', 'LS-3', 'LS-4'].includes(id)) return g.json(404, { error: 'No breaker called ' + id });
    if (!body || typeof body.closed !== 'boolean') return g.json(422, { error: 'Say whether the breaker should end up closed' });
    g.accept('toggle', id, { closed: body.closed });
    return g.json(200, { id, closed: body.closed });
  },
});
