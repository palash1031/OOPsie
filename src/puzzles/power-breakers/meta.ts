// Incident #171: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'power-breakers',
  number: 171,
  sev: 'SEV-2',
  module: 'Power',
  stationModule: 'power',
  title: 'Gridline says breaker LS-2 is closed. It’s open.',
  failure: 'Breaker state wrong',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:03:00', crewAffected: 'All six, on one feed' },
  captions: {
    repaired: 'Life support has both its feeds. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Gridline will hold, mostly.',
  },
};
