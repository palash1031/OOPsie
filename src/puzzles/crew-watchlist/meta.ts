// Incident #146: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'crew-watchlist',
  number: 146,
  sev: 'SEV-3',
  module: 'Crew & Medical',
  stationModule: 'crew',
  title: 'Sickbay has no vitals for Dr. Osei or Eng. Toll',
  failure: 'Vitals missing',
  page: { reportedBy: 'Dr. Osei', firstSeen: 'T−00:06:30', crewAffected: 'Two, both fine, probably' },
  captions: {
    repaired: 'Sickbay can see everyone again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Sickbay will hold, mostly.',
  },
};
