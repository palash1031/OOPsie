// Incident #190: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'nav-attitude',
  number: 190,
  sev: 'SEV-2',
  module: 'Propulsion & Nav',
  stationModule: 'nav',
  title: 'Helm points the solar panels away from the Sun',
  failure: 'Attitude wrong',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:04:30', crewAffected: 'All six, in the shade' },
  captions: {
    repaired: 'The attitude is right again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Helm will hold, mostly.',
  },
};
