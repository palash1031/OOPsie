// Incident #186: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'airlock-port-lookup',
  number: 186,
  sev: 'SEV-2',
  module: 'Airlock & Docking',
  stationModule: 'airlock',
  title: 'Earth says the station has no PORT-2',
  failure: 'Port unknown',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:06:20', crewAffected: 'All six, and Mule C-9' },
  captions: {
    repaired: 'Mule C-9 has a berth at PORT-2. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Docking will hold, mostly.',
  },
};
