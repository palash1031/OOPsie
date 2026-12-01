// Captured before any station code runs. The grader talks to the ground station
// and reads localStorage through these copies, so station code that replaces
// fetch or Storage methods can't change what the grader sees.
export interface Natives {
  fetch: typeof window.fetch;
  jsonParse: typeof JSON.parse;
  storageLength: () => number;
  storageKey: typeof Storage.prototype.key;
  storageGetItem: typeof Storage.prototype.getItem;
}

export function captureNatives(): Natives {
  return {
    fetch: window.fetch.bind(window),
    jsonParse: JSON.parse,
    storageLength: Object.getOwnPropertyDescriptor(Storage.prototype, 'length')!.get! as () => number,
    storageKey: Storage.prototype.key,
    storageGetItem: Storage.prototype.getItem,
  };
}

export function storageSnapshot(natives: Natives): Record<string, string> {
  const out: Record<string, string> = {};
  const length = natives.storageLength.call(localStorage);
  for (let i = 0; i < length; i++) {
    const key = natives.storageKey.call(localStorage, i);
    if (key !== null) out[key] = natives.storageGetItem.call(localStorage, key) ?? '';
  }
  return out;
}
