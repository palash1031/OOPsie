// Collects what the in-game DevTools show: console output and uncaught errors
// from the page, and the station's network traffic (reported by the service
// worker). Your browser's DevTools keep working: the console hook passes every
// call through, and it's on Chrome's ignore list, so messages still point at
// the station's code rather than at the hook.
import { argsText, preview } from './inspect';

export type Level = 'log' | 'info' | 'warn' | 'error' | 'debug';
export interface SourceRef {
  file: string;
  line: number;
}

export interface ConsoleEntry {
  id: number;
  kind: 'console' | 'error' | 'input' | 'result' | 'net';
  level: Level;
  /** Live values. Empty for entries restored from before a restart. */
  args: unknown[];
  text: string;
  source: SourceRef | null;
  /** For failed requests: the Network entry to open. */
  netId?: number;
  restored?: boolean;
}

export interface NetworkEntry {
  id: number;
  method: string;
  url: string;
  path: string;
  status: number;
  statusText: string;
  type: 'fetch' | 'script' | 'stylesheet';
  requestHeaders: [string, string][];
  requestBody: string | null;
  responseHeaders: [string, string][];
  responseBody: string;
  startedAt: number;
  duration: number;
  restored?: boolean;
}

/** A request that failed: an HTTP error status, or no response at all. Chrome shows these in red. */
export const isFailed = (entry: Pick<NetworkEntry, 'status'>): boolean => entry.status >= 400 || entry.status === 0;

export type Topic = 'console' | 'network';
export type Listener = (topic: Topic, entry: ConsoleEntry | NetworkEntry | null) => void;

export interface DevtoolsStore {
  readonly console: ConsoleEntry[];
  readonly network: NetworkEntry[];
  add(entry: Omit<ConsoleEntry, 'id' | 'text'> & { text?: string }): ConsoleEntry;
  clear(topic: Topic): void;
  subscribe(listener: Listener): () => void;
}

const MAX_CONSOLE = 400;
const MAX_NETWORK = 150;
const KEEP_CONSOLE = 200;
const KEEP_NETWORK = 60;
const SINK = Symbol.for('oopsie.console');

const HOOK = `(function () {
  var sink = Symbol.for('oopsie.console');
  ['log', 'info', 'warn', 'error', 'debug'].forEach(function (level) {
    var original = console[level];
    console[level] = function () {
      var hook = window[sink];
      if (hook) {
        try { hook(level, Array.prototype.slice.call(arguments), new Error().stack); } catch (e) {}
      }
      return original.apply(console, arguments);
    };
  });
})();`;

/** A script whose own frames Chrome DevTools skips (x_google_ignoreList), so logs keep their real source. */
function ignoreListed(source: string, name: string): string {
  const lines = source.split('\n').length;
  const map = {
    version: 3,
    file: name,
    sources: [name],
    sourcesContent: [source],
    names: [],
    mappings: ['AAAA', ...new Array(lines - 1).fill('AACA')].join(';'),
    x_google_ignoreList: [0],
  };
  return source + '\n//# sourceURL=' + name + '\n//# sourceMappingURL=data:application/json;base64,' + btoa(JSON.stringify(map));
}

const STATION_FRAME = /\/station\/[^/\s]+\/([^/\s:]+):(\d+):\d+/;

export function stationSource(stack: string | undefined | null): SourceRef | null {
  const match = stack ? STATION_FRAME.exec(stack) : null;
  return match ? { file: match[1], line: Number(match[2]) } : null;
}

function sourceFromLocation(filename: string | undefined, line: number | undefined): SourceRef | null {
  const match = filename ? /\/station\/[^/]+\/([^/?#]+)/.exec(filename) : null;
  return match && line ? { file: match[1], line } : null;
}

interface Saved {
  startedAt: number;
  console: Omit<ConsoleEntry, 'args'>[];
  network: NetworkEntry[];
}

export function installCapture(puzzle: string, sessionStartedAt: number): DevtoolsStore {
  const key = 'oopsie:devtools:' + puzzle;
  const consoleEntries: ConsoleEntry[] = [];
  const networkEntries: NetworkEntry[] = [];
  const listeners = new Set<Listener>();
  let nextId = 1;

  // Keep the log across station restarts (every save is one), like Chrome's "Preserve log".
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null') as Saved | null;
    if (saved && saved.startedAt === sessionStartedAt) {
      // Restored entries get new ids, so a failed request's Console line is pointed at its new
      // Network id (or loses its link, if that request has aged out of the saved log).
      const netIds = new Map<number, number>();
      for (const entry of saved.network) {
        const id = nextId++;
        netIds.set(entry.id, id);
        networkEntries.push({ ...entry, restored: true, id });
      }
      for (const entry of saved.console) {
        consoleEntries.push({ ...entry, args: [], restored: true, id: nextId++, netId: entry.netId === undefined ? undefined : netIds.get(entry.netId) });
      }
    }
  } catch {
    // start fresh
  }

  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  const persist = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const data: Saved = {
        startedAt: sessionStartedAt,
        console: consoleEntries.slice(-KEEP_CONSOLE).map(({ args: _args, restored: _restored, ...rest }) => rest),
        network: networkEntries.slice(-KEEP_NETWORK).map(({ restored: _restored, ...rest }) => rest),
      };
      try {
        sessionStorage.setItem(key, JSON.stringify(data));
      } catch {
        // full: the log just won't survive the restart
      }
    }, 400);
  };
  window.addEventListener('pagehide', () => {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    const data: Saved = {
      startedAt: sessionStartedAt,
      console: consoleEntries.slice(-KEEP_CONSOLE).map(({ args: _args, restored: _restored, ...rest }) => rest),
      network: networkEntries.slice(-KEEP_NETWORK).map(({ restored: _restored, ...rest }) => rest),
    };
    try {
      sessionStorage.setItem(key, JSON.stringify(data));
    } catch {
      // ignore
    }
  });

  const emit: Listener = (topic, entry) => listeners.forEach((listener) => listener(topic, entry));

  const store: DevtoolsStore = {
    console: consoleEntries,
    network: networkEntries,
    add(partial) {
      const entry: ConsoleEntry = { ...partial, id: nextId++, text: partial.text ?? argsText(partial.args) };
      consoleEntries.push(entry);
      if (consoleEntries.length > MAX_CONSOLE) consoleEntries.splice(0, consoleEntries.length - MAX_CONSOLE);
      emit('console', entry);
      persist();
      return entry;
    },
    clear(topic) {
      if (topic === 'console') consoleEntries.length = 0;
      else networkEntries.length = 0;
      emit(topic, null);
      persist();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  // Console calls, from the station and from anyone else on the page.
  (window as unknown as Record<symbol, unknown>)[SINK] = (level: Level, args: unknown[], stack: string) => {
    // The game's own console banner: the in-game console has its own.
    if (typeof args[0] === 'string' && args[0].startsWith('%cOOPsie%c')) return;
    store.add({ kind: 'console', level, args, source: stationSource(stack) });
  };
  const script = document.createElement('script');
  script.textContent = ignoreListed(HOOK, 'oopsie-console-hook.js');
  document.head.appendChild(script);
  script.remove();

  // Uncaught errors, including a station file that doesn't parse.
  window.addEventListener('error', (event) => {
    if (!(event instanceof ErrorEvent)) return; // failed resource loads show up in Network
    const error = event.error ?? event.message;
    store.add({
      kind: 'error',
      level: 'error',
      args: ['Uncaught', error],
      text: 'Uncaught ' + preview(error),
      source: sourceFromLocation(event.filename, event.lineno) ?? stationSource(event.error?.stack),
    });
  });
  window.addEventListener('unhandledrejection', (event) => {
    store.add({
      kind: 'error',
      level: 'error',
      args: ['Uncaught (in promise)', event.reason],
      text: 'Uncaught (in promise) ' + preview(event.reason),
      source: stationSource(event.reason?.stack),
    });
  });

  // Station traffic, reported by the ground station (the service worker).
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
      if (event.data?.type !== 'oopsie:network') return;
      const entry: NetworkEntry = { ...(event.data.entry as Omit<NetworkEntry, 'id'>), id: nextId++ };
      networkEntries.push(entry);
      if (networkEntries.length > MAX_NETWORK) networkEntries.splice(0, networkEntries.length - MAX_NETWORK);
      emit('network', entry);
      if (isFailed(entry)) {
        // What Chrome prints for a failed request.
        store.add({
          kind: 'net',
          level: 'error',
          args: [],
          text: entry.method + ' ' + entry.url + ' ' + (entry.status ? entry.status + ' (' + entry.statusText + ')' : 'net::ERR_FAILED'),
          source: null,
          netId: entry.id,
        });
      } else {
        persist();
      }
    });
    navigator.serviceWorker.startMessages();
  }

  return store;
}
