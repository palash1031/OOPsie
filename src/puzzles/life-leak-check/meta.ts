// Incident #174: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'life-leak-check',
  number: 174,
  sev: 'SEV-3',
  module: 'Life Support',
  stationModule: 'life',
  title: 'The leak check crashes once every hatch is sealed',
  failure: 'Leak check down',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:05:05', crewAffected: 'All six, airtight' },
  captions: {
    repaired: 'The leak check runs again. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Atmo will hold, mostly.',
  },
};
