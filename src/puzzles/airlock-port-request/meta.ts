// Incident #149: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'airlock-port-request',
  number: 149,
  sev: 'SEV-2',
  module: 'Airlock & Docking',
  stationModule: 'airlock',
  title: 'Mule C-9 is told to dock at a port that’s taken',
  failure: 'Port conflict',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:05:00', crewAffected: 'All six, and a cargo ship' },
  captions: {
    repaired: 'Mule C-9 has a free port. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Docking will hold, mostly.',
  },
};
