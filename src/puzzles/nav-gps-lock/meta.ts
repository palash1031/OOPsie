// Incident #175: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'nav-gps-lock',
  number: 175,
  sev: 'SEV-2',
  module: 'Propulsion & Nav',
  stationModule: 'nav',
  title: 'Helm refuses to plot: “no GPS lock”',
  failure: 'No GPS lock',
  page: { reportedBy: 'Eng. Toll', firstSeen: 'T−00:04:50', crewAffected: 'All six, lost in the most local sense' },
  captions: {
    repaired: 'Helm sees the GPS lock. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Helm will hold, mostly.',
  },
};
