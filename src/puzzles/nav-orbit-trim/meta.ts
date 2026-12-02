// Incident #151: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'nav-orbit-trim',
  number: 151,
  sev: 'SEV-2',
  module: 'Propulsion & Nav',
  stationModule: 'nav',
  title: 'A tiny orbit trim fires the thrusters at 50%',
  failure: 'Thrust limit breached',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:01:30', crewAffected: 'All six, and one coffee' },
  captions: {
    repaired: 'Trims are gentle again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Helm will hold, mostly.',
  },
};
