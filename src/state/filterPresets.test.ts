import { expect, it } from 'vitest';
import { builtInPresets, decodePresets, presetSchema, writePresetLink } from './filterPresets';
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
