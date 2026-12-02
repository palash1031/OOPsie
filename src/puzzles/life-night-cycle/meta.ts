// Incident #191: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'life-night-cycle',
  number: 191,
  sev: 'SEV-3',
  module: 'Life Support',
  stationModule: 'life',
  title: 'The night cycle opens the scrubber bypass halfway',
  failure: 'Bypass open',
  page: { reportedBy: 'Dr. Osei', firstSeen: 'T−00:03:55', crewAffected: 'All six, awake' },
  captions: {
    repaired: 'The bypass stays shut at night. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Atmo will hold, mostly.',
  },
};
