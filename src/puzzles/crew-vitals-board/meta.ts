// Incident #180: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'crew-vitals-board',
  number: 180,
  sev: 'SEV-2',
  module: 'Crew & Medical',
  stationModule: 'crew',
  title: 'The vitals board lost three crew members',
  failure: 'Vitals board broken',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:04:05', crewAffected: 'Three, apparently' },
  captions: {
    repaired: 'Every crew card is back on the board. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Sickbay will hold, mostly.',
  },
};
