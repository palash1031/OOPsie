// Incident #154: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'crew-prescriptions',
  number: 154,
  sev: 'SEV-3',
  module: 'Crew & Medical',
  stationModule: 'crew',
  title: 'Every other prescription fails validation',
  failure: 'Prescriptions rejected',
  page: { reportedBy: 'Dr. Osei', firstSeen: 'T−00:05:15', crewAffected: 'Two, alternately' },
  captions: {
    repaired: 'Every prescription checks out. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Sickbay will hold, mostly.',
  },
};
