// Incident #183: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'nav-pulse-sequence',
  number: 183,
  sev: 'SEV-2',
  module: 'Propulsion & Nav',
  stationModule: 'nav',
  title: 'The debris dodge fires three empty pulses',
  failure: 'Pulse sequence empty',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:01:20', crewAffected: 'All six, and a bolt from 1998' },
  captions: {
    repaired: 'The dodge fires all three pulses. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Helm will hold, mostly.',
  },
};
