// The dispenser's ration rule. Dr. Osei sets each crew member's daily water
// ration (water.rations, in ml). The dispenser asks before every cup, and her EVA
// hydration plan asks before it fills a spacesuit's drink bag.
station.water.withinRation = function withinRation(used, cup, limit) {
  return used + cup < limit;
};

// Pours one cup, if it fits in the crew member's ration, and tells Earth, which keeps the count.
station.water.pour = async function pour(order, used = this.used(order.crew)) {
  const limit = station.config.water.rations[order.crew];
  if (!this.withinRation(used, order.ml, limit)) {
    order.status = 'refused';
    order.reason = 'daily ration exceeded (' + used + ' + ' + order.ml + ' of ' + limit + ' ml)';
    console.warn('reclaim › refused ' + order.drink + ' for ' + order.crew + ': ration ' + limit + ' ml, would be ' + (used + order.ml) + ' ml');
    return false;
  }
  const response = await fetch(station.config.water.dispense, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: order.id, crew: order.crew, drink: order.drink, ml: order.ml }),
  });
  if (!response.ok) {
    const reply = await response.json();
    throw new Error('dispenser rejected by Earth (' + response.status + '): ' + reply.error);
  }
  order.status = 'poured';
  this.usage[order.crew] = used + order.ml;
  return true;
};
