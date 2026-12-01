// Registers Earth's ground station (a service worker) and waits until it
// controls the page, so the station's files and uplink both go through it.
const CLAIM_TIMEOUT_MS = 3000;
const RELOADED_KEY = 'oopsie:reloaded-for-ground-station';

export async function connectGroundStation(): Promise<void> {
  if (!('serviceWorker' in navigator)) {
    throw new Error('This browser has no service workers, so the ground station cannot run.');
  }
  await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  const registration = await navigator.serviceWorker.ready;
  if (navigator.serviceWorker.controller) {
    sessionStorage.removeItem(RELOADED_KEY);
    return;
  }
  // First visit, or a hard reload (which skips the service worker): ask it to take over.
  const claimed = new Promise<boolean>((resolve) => {
    navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), { once: true });
    setTimeout(() => resolve(false), CLAIM_TIMEOUT_MS);
  });
  registration.active?.postMessage('claim');
  if (await claimed) return;
  // Still not in control: one normal reload always goes through the service worker.
  if (!sessionStorage.getItem(RELOADED_KEY)) {
    sessionStorage.setItem(RELOADED_KEY, '1');
    location.reload();
    await new Promise(() => {});
  }
  throw new Error('The ground station (service worker) could not take control of this page.');
}
