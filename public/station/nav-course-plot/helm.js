// Helm: the station's course. The autopilot picks a target, Earth plans the
// course to it, and Helm arms that plan with Earth. With debris on the board, Helm
// also tells Mission Control which plan it's flying to get out of the way.
station.helm = {
  /** Where the autopilot is headed now. */
  target: null,
  /** Earth's plan for the course Helm is flying. */
  plan: null,
  /** Earth's clock when it sent the plan. Helm shows station time from data, never from the PC's clock. */
  stationTime: null,
  /** Plan ids Earth has armed. */
  armed: {},
  /** Whether Mission Control has the debris report. */
  reported: false,
  /** Why Earth turned down the arming, or the debris report. */
  armError: null,
  reportError: null,

  // Asks Earth for a course to a target, and shows it. The autopilot can retarget
  // while a plan is still on its way, so Helm drops any plan that isn't for the current target.
  async plot(target) {
    this.target = target;
    station.ui.render();
    const response = await fetch(station.config.nav.plan + '?target=' + encodeURIComponent(target));
    if (!response.ok) {
      throw new Error('no course to ' + target + ' (' + response.status + ')');
    }
    const plan = await response.json();
    if (plan.target && plan.target !== this.target) return;
    this.plan = plan;
    this.armError = null;
    this.stationTime = new Date(plan.generatedAt);
    station.ui.render();
  },

  // The autopilot at boot: a course for the mission target, then, with debris watch on
  // and a warning on the board, straight on to the safe orbit.
  async engage() {
    const nav = station.config.nav;
    const toMission = this.plot(nav.mission);
    const toSafety = nav.debrisWatch && nav.warning ? this.plot(nav.safeOrbit) : null;
    await toMission;
    await toSafety;
    await this.sync();
  },

  // Arms the plan Helm is flying, under an arming id. Earth checks that it's a plan for the target.
  async arm(id) {
    const plan = this.plan;
    const response = await fetch(station.config.nav.armPlan, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, planId: plan.planId, target: this.target }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('arming ' + plan.planId + ' rejected (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  // Tells Mission Control how Helm is avoiding the debris: the warning, and the plan it's flying.
  async reportDebris() {
    const warning = station.config.nav.warning;
    const response = await fetch(station.config.nav.debris, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ debris: warning.id, planId: this.plan.planId, target: this.target }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('debris report rejected (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  /** Done once the plan Helm is flying is armed and the debris report is in. */
  settled() {
    return !!this.plan && !!this.armed[this.plan.planId] && this.reported;
  },

  // Arms the plan and files the debris report, whichever isn't done yet.
  async sync() {
    const plan = this.plan;
    if (!plan) return;
    if (!this.armed[plan.planId]) {
      try {
        await this.arm('AUTOPILOT');
        this.armed[plan.planId] = true;
        this.armError = null;
      } catch (error) {
        this.armError = error.message;
        console.warn('helm › ' + error.message);
      }
    }
    if (!this.reported) {
      try {
        await this.reportDebris();
        this.reported = true;
        this.reportError = null;
      } catch (error) {
        this.reportError = error.message;
        console.warn('helm › ' + error.message);
      }
    }
    station.ui.render();
  },
};
