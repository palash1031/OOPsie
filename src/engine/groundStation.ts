// Registers Earth's ground station (a service worker) and waits until it
// controls the page, so the station's files and its requests to Earth both go
// through it.
const CLAIM_TIMEOUT_MS = 3000;
const RELOADED_KEY = 'oopsie:reloaded-for-ground-station';

/** Resolves true when a new service worker takes control of this page, false after `ms`. */
function controllerChange(ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), { once: true });
    setTimeout(() => resolve(false), ms);
  });
}

/**
 * Whether the ground station in control has this incident's Earth side. A newly
 * merged incident needs a newer ground station. Asked by message, so it stays out
 * of the browser's Network panel; one too old to answer counts as a no.
 */
function knows(controller: ServiceWorker, incident: string): Promise<boolean> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => resolve(event.data === true);
    controller.postMessage({ type: 'knows', incident }, [channel.port2]);
    setTimeout(() => resolve(false), 1000);
  });
}

export async function connectGroundStation(incident?: string): Promise<void> {
  if (!('serviceWorker' in navigator)) {
    throw new Error('This browser has no service workers, so the ground station cannot run.');
  }
  // Update checks skip the HTTP cache, so a newly merged incident's handler file is picked up.
  await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
  const registration = await navigator.serviceWorker.ready;
  const controller = navigator.serviceWorker.controller;
  if (controller) {
    sessionStorage.removeItem(RELOADED_KEY);
    if (incident && !(await knows(controller, incident)) && navigator.serviceWorker.controller === controller) {
      // An older ground station from before this incident merged (unless a newer one took over while we asked):
      // fetch the new one. It skips waiting and claims this page.
      const changed = controllerChange(CLAIM_TIMEOUT_MS);
      await registration.update().catch(() => {});
      await changed;
    }
    return;
  }
  // First visit, or a hard reload (which skips the service worker): ask it to take over.
  const claimed = controllerChange(CLAIM_TIMEOUT_MS);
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
