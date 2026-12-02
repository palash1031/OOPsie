// Incident #176: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'water-tanks-offline',
  number: 176,
  sev: 'SEV-2',
  module: 'Water Recycling',
  stationModule: 'water',
  title: 'Reclaim can’t reach any of its tanks',
  failure: 'Tanks unreachable',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:01:40', crewAffected: 'All six, thirsty' },
  captions: {
    repaired: 'Reclaim can reach its tanks. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Reclaim will hold, mostly.',
  },
};
