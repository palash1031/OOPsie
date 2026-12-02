// Incident #160: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'water-filter-log',
  number: 160,
  sev: 'SEV-3',
  module: 'Water Recycling',
  stationModule: 'water',
  title: 'Reclaim’s filter panel is blank',
  failure: 'Filter panel down',
  page: { reportedBy: 'Eng. Toll', firstSeen: 'T−00:09:10', crewAffected: 'All six, filtered' },
  captions: {
    repaired: 'Reclaim is filtering again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Reclaim will hold, mostly.',
  },
};
