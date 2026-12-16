import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { MissionShape, Source } from '../../src/core/catalog/schema';

const products = {
  eros: {
    number: 433, frame: 'EROS_FIXED', instrument: 'NEAR MSI',
    title: 'Gaskell (2008), Eros shape model V1.0 · NEAR-A-MSI-5-EROSSHAPE-V1.0 · 64Q',
    sha256: 'f44df422ff83176b0f106eb634afd50105378ab4d0e7d5096d9119d55ef014a7',
  },
  itokawa: {
    number: 25143, frame: 'IAU_ITOKAWA', instrument: 'Hayabusa AMICA',
    title: 'Gaskell et al. (2008), Itokawa shape model V1.0 · HAY-A-AMICA-5-ITOKAWASHAPE-V1.0 · 64Q',
    sha256: '3b4111f45ee62b035f05398b8fc82b211db0941f8e42b790d89be7270cc65972',
  },
} as const;

export function missionShape(id: string, designation: string): { model: MissionShape; source: Source } | undefined {
  if (id !== 'eros' && id !== 'itokawa') return;
  const { title, ...product } = products[id];
  const file = 'solar-system/shapes/' + id + '.bin';
  const digest = createHash('sha256').update(readFileSync('public/data/' + file)).digest('hex');
  if (String(product.number) !== designation || digest !== product.sha256) throw Error('Wrong mission shape for ' + id);
  const sourceId = 'naif-dsk-' + id;
  return {
    model: { ...product, sourceId, file },
    source: {
      id: sourceId, title, publisher: 'NASA PDS · JPL/NAIF',
      url: 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/' + id + '/',
      retrievedAt: '2026-12-16',
      license: 'PDS archive data, public domain (https://pds-ppi.igpp.ucla.edu/faq.jsp). Credit the model authors and JPL/NAIF.',
    },
  };
}
