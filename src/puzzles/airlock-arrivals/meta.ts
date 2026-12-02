// Incident #164: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'airlock-arrivals',
  number: 164,
  sev: 'SEV-3',
  module: 'Airlock & Docking',
  stationModule: 'airlock',
  title: 'The arrivals board puts Mule C-9 a month late',
  failure: 'Arrival date wrong',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:02:45', crewAffected: 'One, waiting on coffee filters' },
  captions: {
    repaired: 'Mule C-9 lands this month. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Docking will hold, mostly.',
  },
};
