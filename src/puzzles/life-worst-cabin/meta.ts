// Incident #166: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'life-worst-cabin',
  number: 166,
  sev: 'SEV-3',
  module: 'Life Support',
  stationModule: 'life',
  title: 'The worst-cabin alarm points at the wrong cabin',
  failure: 'Wrong cabin flagged',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:03:15', crewAffected: 'One, baking' },
  captions: {
    repaired: 'Atmo flags the right cabin. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Atmo will hold, mostly.',
  },
};
