// Incident #145: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'comms-family-calls',
  number: 145,
  sev: 'SEV-3',
  module: 'Comms',
  stationModule: 'comms',
  title: 'Family calls to Earth are rejected as unauthorized',
  failure: 'Calls rejected',
  page: { reportedBy: 'Kip (intern)', firstSeen: 'T−00:01:50', crewAffected: 'Three, and their families' },
  captions: {
    repaired: 'Calls home are booking again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Comms will hold, mostly.',
  },
};
