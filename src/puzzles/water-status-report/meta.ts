// Incident #168: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'water-status-report',
  number: 168,
  sev: 'SEV-3',
  module: 'Water Recycling',
  stationModule: 'water',
  title: 'Reclaim’s report reads “Potable water at ${level}%”',
  failure: 'Report garbled',
  page: { reportedBy: 'Mission Control', firstSeen: 'T−00:02:10', crewAffected: 'All six, and a confused flight surgeon' },
  captions: {
    repaired: 'The status report has real numbers. Every module is green until the next page.',
    mitigated: 'The bug is still in there. Reclaim will hold, mostly.',
  },
};
