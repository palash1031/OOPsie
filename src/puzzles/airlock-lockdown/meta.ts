// Incident #156: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'airlock-lockdown',
  number: 156,
  sev: 'SEV-2',
  module: 'Airlock & Docking',
  stationModule: 'airlock',
  title: 'The hatch lockdown won’t go away',
  failure: 'Lockdown stuck',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:03:05', crewAffected: 'Two, suited up and waiting' },
  captions: {
    repaired: 'The airlock cycles again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. The airlock will hold, mostly.',
  },
};
