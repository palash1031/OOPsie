// Incident #155: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'power-solar-tracking',
  number: 155,
  sev: 'SEV-3',
  module: 'Power',
  stationModule: 'power',
  title: 'The solar arrays stopped following the Sun',
  failure: 'Arrays not tracking',
  page: { reportedBy: 'Eng. Toll', firstSeen: 'T−00:12:00', crewAffected: 'All six, in dimming light' },
  captions: {
    repaired: 'The wings are on the Sun again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Gridline will hold, mostly.',
  },
};
