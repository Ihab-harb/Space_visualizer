import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { withExhibitPublication } from './publish';

// Exit after each directory transition. The OS releases the child's lock without running its finally block.
const interruptedWriter = `
  import { mkdir, rename, writeFile } from 'node:fs/promises';
  import { withExhibitPublication } from './pipeline/exhibit/publish.ts';
  const [out, phase] = process.argv.slice(1);
  await withExhibitPublication(out, async () => {
    const staged = out + '.tmp/new';
    await mkdir(staged, { recursive: true });
    await writeFile(staged + '/mars.json', 'next model');
    if (phase !== 'staged') await rename(out, out + '.tmp/previous');
    if (phase === 'promoted') await rename(staged, out);
    process.exit(37);
  }, () => {});
`;

it.each([
  ['staged', 'old model'], ['backed up', 'old model'], ['promoted', 'next model'],
])('recovers a stopped writer in the %s phase before reading new inputs', async (phase, expected) => {
  const root = await mkdtemp(path.join(tmpdir(), 'exhibit-recovery-'));
  try {
    const out = path.join(root, 'exhibit');
    await mkdir(out);
    await writeFile(path.join(out, 'mars.json'), 'old model');
    const child = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', interruptedWriter, out, phase], { encoding: 'utf8' });
    expect(child.status, child.stderr).toBe(37);
    await expect(withExhibitPublication(out, async () => { throw Error('input unavailable'); }, () => {})).rejects.toThrow('input unavailable');
    expect(await readFile(path.join(out, 'mars.json'), 'utf8')).toBe(expected);
    await withExhibitPublication(out, publish => publish(new Map([['mars.json', 'rebuilt']])), () => {});
    expect(await readFile(path.join(out, 'mars.json'), 'utf8')).toBe('rebuilt');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it('keeps a competing process outside an active publication', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'exhibit-contenders-'));
  try {
    const out = path.join(root, 'exhibit');
    await withExhibitPublication(out, async publish => {
      const child = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', interruptedWriter, out, 'staged'], { encoding: 'utf8' });
      expect(child.status).toBe(1);
      expect(child.stderr).toMatch(/locked/);
      await publish(new Map([['mars.json', 'winner']]));
    }, () => {});
    expect(await readFile(path.join(out, 'mars.json'), 'utf8')).toBe('winner');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
