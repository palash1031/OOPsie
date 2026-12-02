// Incident #189: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'power-faulty-strings',
  number: 189,
  sev: 'SEV-2',
  module: 'Power',
  stationModule: 'power',
  title: 'Gridline leaves a faulty solar string live',
  failure: 'Faulty string live',
  page: { reportedBy: 'Eng. Toll', firstSeen: 'T−00:03:10', crewAffected: 'All six, and a smell of toast' },
  captions: {
    repaired: 'Every faulty string is off the bus. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Gridline will hold, mostly.',
  },
};
