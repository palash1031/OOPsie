// Incident #163: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'crew-checkup',
  number: 163,
  sev: 'SEV-3',
  module: 'Crew & Medical',
  stationModule: 'crew',
  title: 'Dr. Osei’s checkup has nobody in it',
  failure: 'Checkup empty',
  page: { reportedBy: 'Dr. Osei', firstSeen: 'T−00:03:35', crewAffected: 'Two, theoretically' },
  captions: {
    repaired: 'The checkup has its crew. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Sickbay will hold, mostly.',
  },
};
