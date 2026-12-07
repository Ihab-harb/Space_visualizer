import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { publishEphemerisPair, recoverEphemerisPair } from './publishEphemeris';

let root: string;
let table: string;
let check: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'ephemeris-pair-'));
  table = path.join(root, 'public', 'titan.json');
  check = path.join(root, 'reference', 'titan.json');
  await publishEphemerisPair(table, 'old table', check, 'old check');
});
afterEach(async () => { await rm(root, { recursive: true, force: true }); });

it.each(['staged', 'check moved', 'table promoted', 'check promoted'])('recovers after interruption with %s', async phase => {
  await writeFile(table + '.part', JSON.stringify('new table'));
  await writeFile(check + '.part', JSON.stringify('new check'));
  if (phase !== 'staged') await rename(check, check + '.previous');
  if (phase.includes('promoted')) await rename(table + '.part', table);
  if (phase === 'check promoted') await rename(check + '.part', check);

  await recoverEphemerisPair(table, check);
  const expected = phase.includes('promoted') ? 'new' : 'old';
  expect(JSON.parse(await readFile(table, 'utf8'))).toBe(expected + ' table');
  expect(JSON.parse(await readFile(check, 'utf8'))).toBe(expected + ' check');
  for (const file of [table, check]) expect(await readdir(path.dirname(file))).toEqual(['titan.json']);
});

it('restores the previous check when promotion of the table fails', async () => {
  await rm(table);
  await mkdir(table);
  await expect(publishEphemerisPair(table, 'new table', check, 'new check')).rejects.toThrow();
  expect(JSON.parse(await readFile(check, 'utf8'))).toBe('old check');
  for (const file of [table, check]) expect(await readdir(path.dirname(file))).toEqual(['titan.json']);
});
