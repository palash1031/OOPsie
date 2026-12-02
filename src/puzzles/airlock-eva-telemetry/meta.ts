// Incident #170: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'airlock-eva-telemetry',
  number: 170,
  sev: 'SEV-2',
  module: 'Airlock & Docking',
  stationModule: 'airlock',
  title: 'Earth rejects Toll’s suit telemetry as “from the future”',
  failure: 'Suit telemetry rejected',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:04:20', crewAffected: 'One, outside' },
  captions: {
    repaired: 'Toll’s suit reports on time. Every module is green until the next page.',
    mitigated: 'The bug is still in there. The airlock will hold, mostly.',
  },
};
