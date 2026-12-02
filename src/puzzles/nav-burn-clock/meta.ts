// Incident #143: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'nav-burn-clock',
  number: 143,
  sev: 'SEV-2',
  module: 'Propulsion & Nav',
  stationModule: 'nav',
  title: 'Next burn is scheduled for 21 January 1970',
  failure: 'Burn clock wrong',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:02:40', crewAffected: 'All six, mostly the Commander' },
  captions: {
    repaired: 'Helm is back in this century. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Helm will hold, mostly.',
  },
};
