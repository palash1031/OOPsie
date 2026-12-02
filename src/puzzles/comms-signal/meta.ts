// Incident #187: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'comms-signal',
  number: 187,
  sev: 'SEV-2',
  module: 'Comms',
  stationModule: 'comms',
  title: 'Ground Link is rate-limited: “Too Many Requests”',
  failure: 'Rate limited',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:01:55', crewAffected: 'All six, throttled' },
  captions: {
    repaired: 'One poller, one reading every 6 s. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Comms will hold, mostly.',
  },
};
