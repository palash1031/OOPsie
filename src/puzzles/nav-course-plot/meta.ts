// Incident #167: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'nav-course-plot',
  number: 167,
  sev: 'SEV-2',
  module: 'Propulsion & Nav',
  stationModule: 'nav',
  title: 'Helm plots a course to the target the crew just cancelled',
  failure: 'Stale course',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:01:10', crewAffected: 'All six, slightly off course' },
  captions: {
    repaired: 'The course matches the target. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Helm will hold, mostly.',
  },
};
