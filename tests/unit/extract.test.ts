import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { extractFunctions, outsideFunctions } from '../../src/engine/extract';

const STATION_FILES = ['config.js', 'comms.js', 'telemetry.js', 'ui.js', 'boot.js'];

function loadStation() {
  const context = vm.createContext({ localStorage: { getItem: () => null }, document: {}, console });
  context.window = context;
  const functions: Record<string, string> = {};
  for (const file of STATION_FILES) {
    const source = readFileSync(`public/station/comms-uplink/${file}`, 'utf8');
    vm.runInContext(source, context, { filename: file });
    Object.assign(functions, extractFunctions(source));
  }
  return { context, functions };
}

describe('extractFunctions', () => {
  it('records exactly what V8 prints for every station function', () => {
    const { context, functions } = loadStation();
    expect(Object.keys(functions).sort()).toEqual([
      'station.boot',
      'station.comms.buildHeaders',
      'station.comms.flush',
      'station.comms.queue',
      'station.comms.send',
      'station.comms.serialize',
      'station.loadConfig',
      'station.telemetry.report',
      'station.ui.mount',
      'station.ui.render',
      'station.ui.renderHTML',
      'station.ui.submit',
    ]);
    for (const [path, source] of Object.entries(functions)) {
      const fn = path.split('.').reduce((object: any, key) => object[key], context);
      expect(Function.prototype.toString.call(fn), path).toBe(source);
    }
  });

  it('handles arrows, nested objects, window.station and ignores other roots', () => {
    const source = [
      'window.station = window.station || {};',
      'station.a = (x) => x + 1;',
      'station.b = { inner: { deep() { return 1; } }, value: 3, arrow: () => 2 };',
      'other.c = function () {};',
    ].join('\n');
    expect(extractFunctions(source)).toEqual({
      'station.a': '(x) => x + 1',
      'station.b.inner.deep': 'deep() { return 1; }',
      'station.b.arrow': '() => 2',
    });
  });
});

describe('outsideFunctions', () => {
  it('keeps top-level code and replaces each station function with a placeholder', () => {
    const source = [
      'window.station = window.station || {};',
      'station.a = function a() { return 1; };',
      'station.b = { value: 3, m(x) { return x; } };',
      'localStorage.clear();',
    ].join('\n');
    expect(outsideFunctions(source)).toBe(
      [
        'window.station = window.station || {};',
        'station.a = __station_fn__;',
        'station.b = { value: 3, __station_fn__ };',
        'localStorage.clear();',
      ].join('\n'),
    );
  });
});
