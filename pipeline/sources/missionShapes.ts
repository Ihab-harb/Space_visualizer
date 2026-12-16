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
  ryugu: {
    number: 162173, frame: 'RYUGU_FIXED', instrument: 'Hayabusa2 ONC',
    title: 'ISAS/JAXA · Hirata, Tanaka & Nishikawa · Ryugu SPC 49K v20200323',
    sha256: '154e5057ab44052eeb1ecb95e98b550c3db6b2be5acbff9c19eeb641846aa15f',
  },
} as const;

const erosMaps: Source = {
  id: 'usgs-eros-msi-albedo',
  title: 'Golish et al. (2023) · NEAR MSI albedo mosaics',
  publisher: 'USGS Astrogeology',
  url: 'https://astrogeology.usgs.gov/search/map/near_msi_albedo_mosaics',
  retrievedAt: '2026-12-16',
  license: 'USGS use constraint: cite the authors. D. R. Golish, J. I. Brodbeck, C. Webber, K. J. Becker, C. A. Bennett and D. N. DellaGiustina.',
};

function erosAlbedo() {
  const label = readFileSync('pipeline/reference/eros_nearmsi_filter4.lbl', 'utf8');
  const band = /FilterNumber\s*= 4\s+Center\s*= (\d+) <nm>/.exec(label);
  const file = 'solar-system/shapes/eros-albedo.bin' as const;
  const sha256 = createHash('sha256').update(readFileSync('public/data/' + file)).digest('hex');
  if (!band || sha256 !== '10fee6a8e8b6caf048bfaee4af38f6fabe8257e14f8494bcabf575955329e601') throw Error('Wrong Eros albedo product');
  return { file, wavelengthNm: Number(band[1]), sha256 };
}

const ryuguMaps: Source = {
  id: 'jaxa-ryugu-maps',
  title: 'Ryugu maps · ONC mosaics and false-colour albedo',
  publisher: 'ISAS/JAXA · JLPEDA',
  url: 'https://jlpeda.jaxa.jp/en/product/archive/detail_02/',
  retrievedAt: '2026-12-16',
  license: 'External reference only. See https://www.isas.jaxa.jp/en/imagepolicy for image terms.',
};

export function missionShape(id: string, designation: string): { model: MissionShape; sources: Source[] } | undefined {
  if (id !== 'eros' && id !== 'itokawa' && id !== 'ryugu') return;
  const { title, ...product } = products[id];
  const file = 'solar-system/shapes/' + id + '.bin';
  const digest = createHash('sha256').update(readFileSync('public/data/' + file)).digest('hex');
  if (String(product.number) !== designation || digest !== product.sha256) throw Error('Wrong mission shape for ' + id);
  const sourceId = 'naif-dsk-' + id;
  const model = { ...product, sourceId, file };
  if (id === 'ryugu') {
    return {
      model: { ...model, mapsSourceId: ryuguMaps.id },
      sources: [{
        id: sourceId, title, publisher: 'ISAS/JAXA · Hayabusa2 Shape Model Team · JPL/NAIF',
        url: 'https://naif.jpl.nasa.gov/pub/naif/pds/pds4/hyb2/hyb2_spice/spice_kernels/dsk/',
        retrievedAt: '2026-12-16',
        license: 'ISAS Data Policy (https://www.isas.jaxa.jp/en/researchers/data-policy/). Converted DSK vertices to float32 and reindexed the triangles.',
      }, ryuguMaps],
    };
  }
  const sources: Source[] = [{
    id: sourceId, title, publisher: 'NASA PDS · JPL/NAIF',
    url: 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/' + id + '/',
    retrievedAt: '2026-12-16',
    license: 'PDS archive data, public domain (https://pds-ppi.igpp.ucla.edu/faq.jsp). Credit the model authors and JPL/NAIF.',
  }];
  if (id === 'eros') {
    return {
      model: { ...model, mapsSourceId: erosMaps.id, albedo: erosAlbedo() },
      sources: [...sources, erosMaps],
    };
  }
  return { model, sources };
}
