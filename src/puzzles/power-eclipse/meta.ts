// Incident #162: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'power-eclipse',
  number: 162,
  sev: 'SEV-2',
  module: 'Power',
  stationModule: 'power',
  title: 'Gridline has no eclipse schedule',
  failure: 'Eclipse data missing',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:05:40', crewAffected: 'All six, in 40 minutes' },
  captions: {
    repaired: 'Gridline is ready for the dark. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Gridline will hold, mostly.',
  },
};
