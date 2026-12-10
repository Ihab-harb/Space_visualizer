import { decodeEntities, parseHtml } from '../lib/html';

export const DESCRIPTION_PAGES = {
  sun: 'https://science.nasa.gov/sun/',
  mercury: 'https://science.nasa.gov/mercury/',
  venus: 'https://science.nasa.gov/venus/',
  earth: 'https://science.nasa.gov/earth/facts/',
  moon: 'https://science.nasa.gov/moon/',
  mars: 'https://science.nasa.gov/mars/',
  jupiter: 'https://science.nasa.gov/jupiter/',
  saturn: 'https://science.nasa.gov/saturn/',
  uranus: 'https://science.nasa.gov/uranus/',
  neptune: 'https://science.nasa.gov/neptune/',
  phobos: 'https://science.nasa.gov/mars/moons/phobos/',
  deimos: 'https://science.nasa.gov/mars/moons/deimos/',
  io: 'https://science.nasa.gov/jupiter/jupiter-moons/io/',
  europa: 'https://science.nasa.gov/jupiter/jupiter-moons/europa/',
  ganymede: 'https://science.nasa.gov/jupiter/jupiter-moons/ganymede/',
  callisto: 'https://science.nasa.gov/jupiter/jupiter-moons/callisto/',
  mimas: 'https://science.nasa.gov/saturn/moons/mimas/',
  enceladus: 'https://science.nasa.gov/saturn/moons/enceladus/',
  titan: 'https://science.nasa.gov/saturn/moons/titan/',
  iapetus: 'https://science.nasa.gov/saturn/moons/iapetus/',
  triton: 'https://science.nasa.gov/neptune/moons/triton/',
} as const;

export function parseMetaDescription(html: string): string {
  const meta = parseHtml(html)
    .querySelectorAll('meta')
    .find((m) => m.getAttribute('name') === 'description');
  const text = decodeEntities(meta?.getAttribute('content') ?? '').replace(/\s+/g, ' ').trim();
  if (!text) throw new Error('NASA Science page has no meta description');
  return text;
}
