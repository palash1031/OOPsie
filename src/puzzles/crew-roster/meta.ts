// Incident #188: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'crew-roster',
  number: 188,
  sev: 'SEV-2',
  module: 'Crew & Medical',
  stationModule: 'crew',
  title: 'Sickbay’s roster is empty',
  failure: 'Roster empty',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:05:30', crewAffected: 'All six, officially none' },
  captions: {
    repaired: 'The roster is back, and so is everyone on it. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Sickbay will hold, mostly.',
  },
};
