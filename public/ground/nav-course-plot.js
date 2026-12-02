// Earth's side of nav-course-plot (#167). Earth plans a course to each target, and
// some courses take longer to plan than others: the long transfer to L2-RELAY
// takes 900 ms, anything else 100 ms. Arming and the debris report must use a plan
// made for the target Helm says it's flying to.
ground.incident('nav-course-plot', {
  'GET /api/nav/plan': async (req, g) => {
    const target = g.query.get('target');
    const plans = {
      'L2-RELAY': {
        planId: 'P-L2',
        burns: [
          { at: '2026-12-26T07:10:00.000Z', dv: 2.4 },
          { at: '2026-12-26T09:40:00.000Z', dv: 1.1 },
          { at: '2026-12-27T02:15:00.000Z', dv: 0.6 },
        ],
      },
      'SAFE-ORBIT': {
        planId: 'P-SAFE',
        burns: [
          { at: '2026-12-26T06:55:00.000Z', dv: 0.8 },
          { at: '2026-12-26T07:41:00.000Z', dv: 0.3 },
        ],
      },
      'MOON-VIEW': {
        planId: 'P-MOON',
        burns: [
          { at: '2026-12-26T08:05:00.000Z', dv: 1.4 },
          { at: '2026-12-26T10:30:00.000Z', dv: 0.9 },
          { at: '2026-12-26T13:00:00.000Z', dv: 0.9 },
          { at: '2026-12-26T15:25:00.000Z', dv: 0.5 },
        ],
      },
    };
    const plan = plans[target];
    if (!plan) return g.json(404, { error: 'No course planned to ' + target });
    await g.delay(target === 'L2-RELAY' ? 900 : 100);
    return g.json(200, { targetId: target, planId: plan.planId, generatedAt: '2026-12-26T06:48:40.000Z', burns: plan.burns }, { 'X-Planner': 'long transfers take longer' });
  },

  'POST /api/nav/arm-plan': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    const planFor = { 'P-L2': 'L2-RELAY', 'P-SAFE': 'SAFE-ORBIT', 'P-MOON': 'MOON-VIEW' }[body && body.planId];
    if (!body || typeof body.id !== 'string' || !planFor) return g.json(422, { error: 'Arming needs an arming id and one of Earth’s plan ids' });
    if (planFor !== body.target) {
      return g.json(409, { error: 'Plan ' + body.planId + ' is for ' + planFor + ", but you're targeting " + body.target });
    }
    g.accept('arm-plan', body.id, { planId: body.planId, target: body.target });
    return g.json(200, { armed: body.planId });
  },

  'POST /api/nav/debris': async (req, g) => {
    const body = await g.body(req);
    if (body instanceof Response) return body;
    const planFor = { 'P-L2': 'L2-RELAY', 'P-SAFE': 'SAFE-ORBIT', 'P-MOON': 'MOON-VIEW' }[body && body.planId];
    if (!body || typeof body.debris !== 'string' || !planFor) return g.json(422, { error: 'A debris report needs the debris id and one of Earth’s plan ids' });
    if (planFor !== body.target) {
      return g.json(409, { error: 'Plan ' + body.planId + ' is for ' + planFor + ", but you're targeting " + body.target });
    }
    g.accept('debris', body.debris, { planId: body.planId, target: body.target });
    return g.json(200, { noted: body.debris }, { 'X-MCC-Coffee': 'spilled, briefly' });
  },
});
