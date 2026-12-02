// Incident #172: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'crew-sleep-rota',
  number: 172,
  sev: 'SEV-3',
  module: 'Crew & Medical',
  stationModule: 'crew',
  title: 'The sleep rota puts the Commander in every bunk',
  failure: 'Rota broken',
  page: { reportedBy: 'Dr. Osei', firstSeen: 'T−00:02:30', crewAffected: 'All six, sleepless' },
  captions: {
    repaired: 'Everyone has their own bunk. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Sickbay will hold, mostly.',
  },
};
