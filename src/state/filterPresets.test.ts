import { afterEach, describe, expect, it, vi } from 'vitest';
import { builtInPresets, decodePresets, loadPresets, presetSchema, removePreset, savePreset, writePresetLink } from './filterPresets';
import { parseUrlOverrides } from './urlParams';

it('validates built-in presets and ignores corrupt and unsupported user records', () => {
  for (const preset of builtInPresets) expect(presetSchema.parse(preset)).toEqual(preset);
  expect(decodePresets('{broken')).toEqual([]);
  expect(decodePresets('null')).toEqual([]);
  const valid = { ...builtInPresets[0], name: 'Local' };
  expect(decodePresets(JSON.stringify([
    valid, { ...valid, name: 'Other', filters: { period: { min: 4, max: 2 } } },
    { ...valid, name: 'Bad layer', hidden: ['broken'] }, { ...valid, name: '   ' },
    { ...valid, name: 'Bad camera', camera: 'invalid' },
  ]))).toEqual([valid]);
});

it('shares the settings without a local name and preserves unrelated links', () => {
  const p = new URLSearchParams('target=mars&explore=1&view=fields&dist=22&quality=low&jd=2451545&small=comet&radius=1,2');
  writePresetLink(p, {
    name: 'Private name', filters: { categories: ['planet'] }, group: 'all',
    hidden: ['stars', 'pins'], camera: 'ground', target: 'earth', latitude: 30, longitude: 35,
  });
  expect(p.toString()).not.toContain('Private');
  expect(parseUrlOverrides(p.toString())).toEqual({
    target: 'earth', filters: { categories: ['planet'] }, quality: 'low', jdTdb: 2451545,
    hiddenLayers: ['pins', 'stars'], camera: 'ground', latitude: 30, longitude: 35,
  });
});

describe('stored presets', () => {
  const KEY = 'space-visualizer.filter-presets.v1';
  const named = (name: string) => ({ ...builtInPresets[0]!, name });
  function storage(initial?: string) {
    const data = new Map(initial === undefined ? [] : [[KEY, initial]]);
    vi.stubGlobal('window', { localStorage: {
      getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v),
    } });
    return () => JSON.parse(data.get(KEY)!) as Array<{ name: string }>;
  }
  afterEach(() => vi.unstubAllGlobals());

  it('changes one entry and keeps records this version cannot read', () => {
    const later = { name: 'From a later version', shape: 'unknown' };
    const read = storage(JSON.stringify([later, named('Red moons')]));
    expect(savePreset(named('Small'))).toBe('saved');
    expect(read().map(p => p.name)).toEqual(['From a later version', 'Red moons', 'Small']);
    expect(removePreset('Red moons')).toBe(true);
    expect(read()).toEqual([later, named('Small')]);
    expect(loadPresets()).toEqual([named('Small')]);
  });

  it('checks the name against what is stored now, and against the built-in presets', () => {
    const read = storage(JSON.stringify([named('Red moons')]));
    expect(savePreset(named('red MOONS'))).toBe('taken');
    expect(savePreset(named('comets'))).toBe('taken');
    expect(read()).toHaveLength(1);
  });

  it('starts again from corrupt text and reports blocked storage', () => {
    const read = storage('{broken');
    expect(savePreset(named('Small'))).toBe('saved');
    expect(read()).toHaveLength(1);
    vi.stubGlobal('window', { get localStorage() { throw new Error('blocked'); } });
    expect(savePreset(named('Other'))).toBe('failed');
    expect(removePreset('Small')).toBe(false);
  });
});

it('saves the populations, and still reads presets from before they existed', () => {
  const before = { ...builtInPresets[0]!, name: 'Old' };
  expect(decodePresets(JSON.stringify([before, { ...before, name: 'New', populations: ['belt', 'trojans'] }, { ...before, name: 'Bad', populations: ['comets'] }]))
    .map(p => [p.name, p.populations])).toEqual([['Old', undefined], ['New', ['belt', 'trojans']]]);
  const p = new URLSearchParams('pop=all');
  writePresetLink(p, { ...before, populations: ['belt', 'trojans'] });
  expect(parseUrlOverrides(p.toString()).populations).toEqual(['belt', 'trojans']);
  writePresetLink(p, before);
  expect(p.has('pop')).toBe(false);
});
