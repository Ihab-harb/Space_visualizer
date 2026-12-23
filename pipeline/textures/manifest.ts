import type { SourceSpec } from '../sources/registry';

const NASA_PD = 'NASA public domain (NASA media usage guidelines)';
const USGS_PD = 'USGS public domain (U.S. Government work)';
const EO = 'https://eoimages.gsfc.nasa.gov/images/imagerecords';
const USGS = 'https://planetarymaps.usgs.gov/mosaic';
const OPAL = 'https://archive.stsci.edu/hlsps/opal/cycle31';
const SVS = 'https://svs.gsfc.nasa.gov/vis/a000000/a004800/a004851';
const MOON_KIT = 'https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720';

export const IMAGERY_SOURCE_SPECS: SourceSpec[] = [
  { id: 'nasa-blue-marble-ng', title: 'Blue Marble: Next Generation, July 2004 (R. Stöckli)', publisher: 'NASA Earth Observatory / Visible Earth', url: 'https://visibleearth.nasa.gov/images/74092', license: NASA_PD },
  { id: 'nasa-black-marble-2016', title: 'Earth at Night (Black Marble) 2016', publisher: 'NASA Earth Observatory / Visible Earth', url: 'https://visibleearth.nasa.gov/images/144898', license: NASA_PD },
  { id: 'nasa-blue-marble-clouds', title: 'Blue Marble: Clouds', publisher: 'NASA Earth Observatory / Visible Earth', url: 'https://visibleearth.nasa.gov/images/57747', license: NASA_PD },
  { id: 'nasa-topography', title: 'Topography (GEBCO 2008 data)', publisher: 'NASA Earth Observatory / Visible Earth', url: 'https://visibleearth.nasa.gov/images/73934', license: NASA_PD },
  { id: 'nasa-bathymetry', title: 'Bathymetry (GEBCO 2008 data)', publisher: 'NASA Earth Observatory / Visible Earth', url: 'https://visibleearth.nasa.gov/images/73963', license: NASA_PD },
  { id: 'usgs-mars-viking-color', title: 'Mars Viking Global Color Mosaic 925 m', publisher: 'USGS Astrogeology Science Center', url: 'https://astrogeology.usgs.gov/search/map/mars_viking_global_color_mosaic_925m', license: USGS_PD },
  { id: 'usgs-mars-mola-dem', title: 'Mars MGS MOLA DEM 463 m', publisher: 'USGS Astrogeology Science Center (NASA MGS MOLA team data)', url: `${USGS}/Mars_MGS_MOLA_DEM_mosaic_global_463m.tif`, license: USGS_PD },
  { id: 'usgs-mercury-md3-color', title: 'Mercury MESSENGER MDIS Basemap MD3 Color Mosaic 665 m', publisher: 'USGS Astrogeology Science Center (NASA MESSENGER data)', url: `${USGS}/Mercury_MESSENGER_MDIS_Basemap_MD3Color_Mosaic_Global_665m.tif`, license: USGS_PD },
  { id: 'usgs-mercury-dem', title: 'Mercury MESSENGER USGS DEM 665 m', publisher: 'USGS Astrogeology Science Center (NASA MESSENGER data)', url: `${USGS}/Mercury_Messenger_USGS_DEM_Global_665m_v2.tif`, license: USGS_PD },
  { id: 'usgs-venus-magellan-c3', title: 'Venus Magellan Global C3-MDIR Mosaic 2025m', publisher: 'USGS Astrogeology Science Center (NASA Magellan data)', url: 'https://astrogeology.usgs.gov/search/map/venus_magellan_global_c3_mdir_mosaic_2025m', license: USGS_PD },
  { id: 'usgs-venus-magellan-topography', title: 'Venus Magellan Global Topography 4641m', publisher: 'USGS Astrogeology Science Center (NASA Magellan data; Magellan Team)', url: 'https://astrogeology.usgs.gov/search/map/venus_magellan_global_topography_4641m', license: 'USGS public domain (U.S. Government work); please cite the Magellan Team' },
  { id: 'stsci-opal', title: 'Outer Planet Atmospheres Legacy (OPAL) global maps', publisher: 'NASA/ESA Hubble Space Telescope via STScI MAST (OPAL program, PI A. Simon)', url: 'https://doi.org/10.17909/T9G593', license: 'Public HLSP data; acknowledge NASA/ESA HST OPAL program (PI: Simon, GO13937), archived by STScI' },
  { id: 'nasa-svs-deep-star-maps', title: 'Deep Star Maps 2020', publisher: 'NASA Goddard Scientific Visualization Studio', url: 'https://svs.gsfc.nasa.gov/4851', license: 'NASA public domain (credit NASA/Goddard SVS; Gaia DR2: ESA/Gaia/DPAC)' },
  { id: 'nasa-svs-cgi-moon-kit', title: 'CGI Moon Kit', publisher: "NASA's Scientific Visualization Studio", url: 'https://svs.gsfc.nasa.gov/4720', license: "NASA media usage guidelines (credit: NASA's Scientific Visualization Studio)" },
  { id: 'usgs-io-ssi-voyager-color', title: 'Io GalileoSSI-Voyager Global Mosaic ClrMerge 1km', publisher: 'USGS Astrogeology Science Center (NASA Galileo and Voyager data)', url: `${USGS}/Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif`, license: USGS_PD },
  { id: 'usgs-europa-voyager-ssi', title: 'Europa Voyager GalileoSSI global mosaic 500m', publisher: 'USGS Astrogeology Science Center (NASA Voyager and Galileo data)', url: `${USGS}/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif`, license: USGS_PD },
  { id: 'usgs-ganymede-voyager-ssi-color', title: 'Ganymede Voyager GalileoSSI Global ClrMosaic 1435m', publisher: 'USGS Astrogeology Science Center (NASA Voyager and Galileo data)', url: `${USGS}/Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif`, license: USGS_PD },
  { id: 'usgs-callisto-voyager-ssi', title: 'Callisto Voyager GalileoSSI global mosaic 1km', publisher: 'USGS Astrogeology Science Center (NASA Voyager and Galileo data)', url: `${USGS}/Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif`, license: USGS_PD },
  { id: 'usgs-mimas-cassini-dlr', title: 'Cassini DLR Mimas basemap (MI_170630_DLR_basemap)', publisher: 'USGS Astrogeology Science Center (NASA Cassini data, DLR processing)', url: `${USGS}/Mimas/Cassini_DLR_Mimas.zip`, license: 'NASA/JPL image use policy. Credit NASA/JPL-Caltech/Space Science Institute. Basemap processed by DLR.' },
  { id: 'usgs-enceladus-cassini-iss-hpf', title: 'Enceladus Cassini ISS Global Mosaic 100m HPF', publisher: 'USGS Astrogeology Science Center (NASA Cassini data)', url: `${USGS}/Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif`, license: USGS_PD },
  { id: 'usgs-titan-cassini-iss', title: 'Titan ISS P19658 Mosaic Global 4km (PIA19658)', publisher: 'USGS Astrogeology Science Center (NASA Cassini data)', url: `${USGS}/Titan_ISS_P19658_Mosaic_Global_4km.tif`, license: USGS_PD },
  { id: 'usgs-iapetus-cassini-voyager', title: 'Iapetus Cassini Voyager mosaic global 783m', publisher: 'USGS Astrogeology Science Center (NASA Cassini and Voyager data)', url: `${USGS}/Iapetus_Cassini_Voyager_mosaic_global_783m.tif`, license: USGS_PD },
  { id: 'usgs-triton-voyager2-color', title: 'Triton Voyager2 ClrMosaic GlobalFill 600m (PIA18668)', publisher: 'USGS Astrogeology Science Center (NASA Voyager 2 data)', url: `${USGS}/Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif`, license: USGS_PD },
  { id: 'usgs-phobos-viking', title: 'Phobos Viking Mosaic 40ppd DLRcontrol', publisher: 'USGS Astrogeology Science Center (NASA Viking data)', url: `${USGS}/Phobos_Viking_Mosaic_40ppd_DLRcontrol.tif`, license: USGS_PD },
  { id: 'usgs-pluto-new-horizons', title: 'Pluto New Horizons global mosaic, 300 m, July 2017', publisher: 'USGS Astrogeology Science Center (NASA, Johns Hopkins APL, SwRI and LPI)', url: `${USGS}/Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif`, license: USGS_PD },
  { id: 'usgs-charon-new-horizons', title: 'Charon New Horizons global mosaic, 300 m, July 2017', publisher: 'USGS Astrogeology Science Center (NASA, Johns Hopkins APL, SwRI and LPI)', url: `${USGS}/Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif`, license: USGS_PD },
  { id: 'usgs-ceres-dawn-fc', title: 'Ceres Dawn Framing Camera global mosaic, October 2015', publisher: 'USGS Astrogeology Science Center (NASA Dawn and DLR)', url: `${USGS}/Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif`, license: USGS_PD },
  { id: 'usgs-vesta-dawn-fc-hamo', title: 'Vesta Dawn Framing Camera HAMO global mosaic, 60 m', publisher: 'USGS Astrogeology Science Center (NASA Dawn and DLR)', url: `${USGS}/Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd.tif`, license: USGS_PD },
  { id: 'nssdca-saturn-rings', title: 'Saturnian Rings Fact Sheet (D. R. Williams)', publisher: 'NASA Goddard Space Flight Center, NSSDCA', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html', license: NASA_PD },
  { id: 'nssdca-uranus-rings', title: 'Uranus Rings Fact Sheet (D. R. Williams)', publisher: 'NASA Goddard Space Flight Center, NSSDCA', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/uranringfact.html', license: NASA_PD },
];

export type ProductId =
  | 'earth-day' | 'earth-night' | 'earth-clouds' | 'earth-topography' | 'earth-bathymetry'
  | 'mars-color' | 'mars-dem' | 'mercury-color' | 'mercury-dem' | 'venus-radar' | 'venus-topography'
  | 'moon-color' | 'moon-dem' | 'jupiter-opal' | 'saturn-opal' | 'uranus-opal' | 'neptune-opal'
  | 'sky-starmap-4k' | 'sky-starmap-8k' | 'saturn-ring-sheet' | 'uranus-ring-sheet'
  | 'io-color' | 'europa-color' | 'ganymede-color' | 'callisto-color' | 'mimas-color' | 'enceladus-color'
  | 'titan-color' | 'iapetus-color' | 'triton-color' | 'phobos-color'
  | 'pluto-color' | 'charon-color' | 'ceres-color' | 'vesta-color';

export interface Product {
  url: string;
  cacheName: string;
  sourceId: string;
  approxBytes: number;
  hdOnly?: boolean;
  /** Missing pixel value in a single-band greyscale mosaic, from its GeoTIFF GDAL_NODATA tag. */
  grayNoData?: number;
  /** Degrees to roll the map east so that column 0 is −180° longitude (0 = already −180..180). */
  lonOffsetDeg: number;
  /** The product's ISIS label, beside it on the server and copied to `pipeline/fixtures/labels/`; `lonOffsetDeg` must equal what it implies. */
  label?: string;
  /** For a zip archive: the entry that holds the map. */
  zipEntry?: string;
}

export const PRODUCTS: Record<ProductId, Product> = {
  'earth-day': { url: `${EO}/74000/74092/world.200407.3x21600x10800.jpg`, cacheName: 'earth-day.jpg', sourceId: 'nasa-blue-marble-ng', approxBytes: 21_125_326, lonOffsetDeg: 0 },
  'earth-night': { url: `${EO}/144000/144898/BlackMarble_2016_3km.jpg`, cacheName: 'earth-night.jpg', sourceId: 'nasa-black-marble-2016', approxBytes: 8_106_233, lonOffsetDeg: 0 },
  'earth-clouds': { url: `${EO}/57000/57747/cloud_combined_8192.tif`, cacheName: 'earth-clouds.tif', sourceId: 'nasa-blue-marble-clouds', approxBytes: 35_870_468, lonOffsetDeg: 0 },
  'earth-topography': { url: `${EO}/73000/73934/gebco_08_rev_elev_21600x10800.png`, cacheName: 'earth-topography.png', sourceId: 'nasa-topography', approxBytes: 18_414_843, lonOffsetDeg: 0 },
  'earth-bathymetry': { url: `${EO}/73000/73963/gebco_08_rev_bath_21600x10800.png`, cacheName: 'earth-bathymetry.png', sourceId: 'nasa-bathymetry', approxBytes: 35_097_740, lonOffsetDeg: 0 },
  'mars-color': { url: `${USGS}/Mars_Viking_ClrMosaic_global_925m.tif`, cacheName: 'mars-color.tif', sourceId: 'usgs-mars-viking-color', approxBytes: 797_888_177, lonOffsetDeg: 0 },
  'mars-dem': { url: `${USGS}/Mars_MGS_MOLA_DEM_mosaic_global_463m.tif`, cacheName: 'mars-dem.tif', sourceId: 'usgs-mars-mola-dem', approxBytes: 2_125_771_142, lonOffsetDeg: 0 },
  'mercury-color': { url: `${USGS}/Mercury_MESSENGER_MDIS_Basemap_MD3Color_Mosaic_Global_665m.tif`, cacheName: 'mercury-color.tif', sourceId: 'usgs-mercury-md3-color', approxBytes: 796_539_539, lonOffsetDeg: 0 },
  'mercury-dem': { url: `${USGS}/Mercury_Messenger_USGS_DEM_Global_665m_v2.tif`, cacheName: 'mercury-dem.tif', sourceId: 'usgs-mercury-dem', approxBytes: 530_934_581, lonOffsetDeg: 0 },
  'venus-radar': { url: `${USGS}/Venus_Magellan_C3-MDIR_Global_Mosaic_2025m.tif`, cacheName: 'venus-radar.tif', sourceId: 'usgs-venus-magellan-c3', approxBytes: 176_335_453, lonOffsetDeg: 0 },
  'venus-topography': { url: `${USGS}/Venus_Magellan_Topography_Global_4641m_v02.tif`, cacheName: 'venus-topography.tif', sourceId: 'usgs-venus-magellan-topography', approxBytes: 67_142_279, lonOffsetDeg: 0 },
  'moon-color': { url: `${MOON_KIT}/lroc_color_16bit_srgb_8k.tif`, cacheName: 'moon-color.tif', sourceId: 'nasa-svs-cgi-moon-kit', approxBytes: 243_289_792, lonOffsetDeg: 0 },
  'moon-dem': { url: `${MOON_KIT}/ldem_16_uint.tif`, cacheName: 'moon-dem.tif', sourceId: 'nasa-svs-cgi-moon-kit', approxBytes: 33_201_026, lonOffsetDeg: 0 },
  'jupiter-opal': { url: `${OPAL}/jupiter/hlsp_opal_hst_wfc3-uvis_jupiter-2024c_f395n-f502n-f631n_v1_globalmap.tif`, cacheName: 'jupiter-opal.tif', sourceId: 'stsci-opal', approxBytes: 19_472_820, lonOffsetDeg: 0 },
  'saturn-opal': { url: `${OPAL}/saturn/hlsp_opal_hst_wfc3-uvis_saturn-2024a_f395n-f502n-f631n_v1_globalmap.tif`, cacheName: 'saturn-opal.tif', sourceId: 'stsci-opal', approxBytes: 4_876_618, lonOffsetDeg: 0 },
  'uranus-opal': { url: `${OPAL}/uranus/hlsp_opal_hst_wfc3-uvis_uranus-2023a_f467m-f547m-f657n_v1_globalmap.tif`, cacheName: 'uranus-opal.tif', sourceId: 'stsci-opal', approxBytes: 787_710, lonOffsetDeg: 0 },
  'neptune-opal': { url: `${OPAL}/neptune/hlsp_opal_hst_wfc3-uvis_neptune-2025a_f467m-f547m-f657n_v1_globalmap.tif`, cacheName: 'neptune-opal.tif', sourceId: 'stsci-opal', approxBytes: 792_962, lonOffsetDeg: 0 },
  'sky-starmap-4k': { url: `${SVS}/starmap_2020_4k.exr`, cacheName: 'starmap-4k.exr', sourceId: 'nasa-svs-deep-star-maps', approxBytes: 35_997_085, lonOffsetDeg: 0 },
  'sky-starmap-8k': { url: `${SVS}/starmap_2020_8k.exr`, cacheName: 'starmap-8k.exr', sourceId: 'nasa-svs-deep-star-maps', approxBytes: 130_530_278, hdOnly: true, lonOffsetDeg: 0 },
  'io-color': { url: `${USGS}/Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif`, cacheName: 'io-color.tif', sourceId: 'usgs-io-ssi-voyager-color', approxBytes: 196_637_696, lonOffsetDeg: 0, label: 'Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.lbl' },
  'europa-color': { url: `${USGS}/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif`, cacheName: 'europa-color.tif', sourceId: 'usgs-europa-voyager-ssi', approxBytes: 192_777_263, lonOffsetDeg: 180, label: 'Europa_Voyager_GalileoSSI_global_mosaic_500m.lbl' },
  'ganymede-color': { url: `${USGS}/Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif`, cacheName: 'ganymede-color.tif', sourceId: 'usgs-ganymede-voyager-ssi-color', approxBytes: 199_204_541, lonOffsetDeg: 180, label: 'Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.lbl' },
  'callisto-color': { url: `${USGS}/Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif`, cacheName: 'callisto-color.tif', sourceId: 'usgs-callisto-voyager-ssi', approxBytes: 114_640_717, lonOffsetDeg: 180, label: 'Callisto_Voyager_GalileoSSI_global_mosaic_1km.lbl' },
  'mimas-color': { url: `${USGS}/Mimas/Cassini_DLR_Mimas.zip`, cacheName: 'mimas-color.zip', sourceId: 'usgs-mimas-cassini-dlr', approxBytes: 39_663_174, lonOffsetDeg: 0, zipEntry: 'Cassini_DLR/MI_170630_DLR_basemap.tif' },
  'enceladus-color': { url: `${USGS}/Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif`, cacheName: 'enceladus-color.tif', sourceId: 'usgs-enceladus-cassini-iss-hpf', approxBytes: 125_516_825, lonOffsetDeg: 180, label: 'Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.lbl' },
  'titan-color': { url: `${USGS}/Titan_ISS_P19658_Mosaic_Global_4km.tif`, cacheName: 'titan-color.tif', sourceId: 'usgs-titan-cassini-iss', approxBytes: 8_169_529, lonOffsetDeg: 180, label: 'Titan_ISS_P19658_Mosaic_Global_4km.lbl' },
  'iapetus-color': { url: `${USGS}/Iapetus_Cassini_Voyager_mosaic_global_783m.tif`, cacheName: 'iapetus-color.tif', sourceId: 'usgs-iapetus-cassini-voyager', approxBytes: 16_612_487, lonOffsetDeg: 0, label: 'Iapetus_Cassini_Voyager_mosaic_global_783m.lbl' },
  'triton-color': { url: `${USGS}/Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif`, cacheName: 'triton-color.tif', sourceId: 'usgs-triton-voyager2-color', approxBytes: 299_994_887, lonOffsetDeg: 0, label: 'Triton_Voyager2_ClrMosaic_GlobalFill_600m.lbl' },
  'phobos-color': { url: `${USGS}/Phobos_Viking_Mosaic_40ppd_DLRcontrol.tif`, cacheName: 'phobos-color.tif', sourceId: 'usgs-phobos-viking', approxBytes: 103_738_243, lonOffsetDeg: 0, label: 'Phobos_Viking_Mosaic_40ppd_DLRcontrol.lbl' },
  'pluto-color': { url: `${USGS}/Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif`, cacheName: 'pluto-color.tif', grayNoData: 0, sourceId: 'usgs-pluto-new-horizons', approxBytes: 309_806_463, lonOffsetDeg: 180, label: 'Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.lbl' },
  'charon-color': { url: `${USGS}/Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif`, cacheName: 'charon-color.tif', grayNoData: 0, sourceId: 'usgs-charon-new-horizons', approxBytes: 80_613_890, lonOffsetDeg: 0, label: 'Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.lbl' },
  'ceres-color': { url: `${USGS}/Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif`, cacheName: 'ceres-color.tif', grayNoData: 0, sourceId: 'usgs-ceres-dawn-fc', approxBytes: 27_280_830, lonOffsetDeg: 180, label: 'Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.lbl' },
  'vesta-color': { url: `${USGS}/Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd.tif`, cacheName: 'vesta-color.tif', grayNoData: 0, sourceId: 'usgs-vesta-dawn-fc-hamo', approxBytes: 356_659_263, lonOffsetDeg: 0, label: 'Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd.lbl' },
  'saturn-ring-sheet': { url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html', cacheName: 'satringfact.html', sourceId: 'nssdca-saturn-rings', approxBytes: 5_565, lonOffsetDeg: 0 },
  'uranus-ring-sheet': { url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/uranringfact.html', cacheName: 'uranringfact.html', sourceId: 'nssdca-uranus-rings', approxBytes: 4_337, lonOffsetDeg: 0 },
};

export function imagerySpec(id: string): SourceSpec {
  const spec = IMAGERY_SOURCE_SPECS.find((s) => s.id === id);
  if (!spec) throw new Error(`Unknown imagery source "${id}"`);
  return spec;
}
