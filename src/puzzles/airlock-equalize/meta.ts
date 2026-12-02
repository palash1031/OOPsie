// Incident #178: what the home page shows. No answers here.
import type { IncidentMeta } from '../../engine/types';

export const meta: IncidentMeta = {
  id: 'airlock-equalize',
  number: 178,
  sev: 'SEV-2',
  module: 'Airlock & Docking',
  stationModule: 'airlock',
  title: 'The hatch says the pressure isn’t equalized. It is.',
  failure: 'Hatch interlock stuck',
  page: { reportedBy: 'Eng. Toll', firstSeen: 'T−00:02:40', crewAffected: 'One, in a spacesuit, waiting' },
  captions: {
    repaired: 'Toll is outside, as planned. Every module is green until the next page.',
    mitigated: 'The bug is still in there. The airlock will hold, mostly.',
  },
};
