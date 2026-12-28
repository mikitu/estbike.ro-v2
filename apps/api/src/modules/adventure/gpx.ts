import { BadRequestException } from '@nestjs/common';
import { XMLParser, XMLValidator } from 'fast-xml-parser';

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
const radians = Math.PI / 180;

function distanceBetween([longitude,latitude]: number[], [previousLongitude,previousLatitude]: number[]) {
  const a = Math.sin((latitude - previousLatitude) * radians / 2) ** 2
    + Math.cos(latitude * radians) * Math.cos(previousLatitude * radians)
    * Math.sin((longitude - previousLongitude) * radians / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, a)));
}

export function parseGpxTrack(xml: string) {
  const invalid = () => new BadRequestException('Fișierul trebuie să conțină un traseu GPX valid, cu cel puțin două puncte pe segment.');
  // GPX has no need for DTDs, entity declarations or entity expansion.
  if (Buffer.byteLength(xml) > 90000 || /<!\s*(?:DOCTYPE|ENTITY)/i.test(xml) || XMLValidator.validate(xml) !== true) throw invalid();
  const parser = new XMLParser({
    ignoreAttributes: false, parseAttributeValue: false, removeNSPrefix: true, processEntities: false,
    isArray: name => ['trk', 'trkseg', 'trkpt', 'rte', 'rtept'].includes(name),
  });
  type Point = { '@_lat'?: string; '@_lon'?: string; ele?: unknown };
  type Gpx = { gpx?: {
    '@_version'?: string;
    trk?: { trkseg?: { trkpt?: Point[] }[] }[];
    rte?: { rtept?: Point[] }[];
  } };
  let gpx: Gpx['gpx'];
  try { ({ gpx } = parser.parse(xml) as Gpx); } catch { throw invalid(); }
  if (!gpx || !['1.0','1.1'].includes(gpx['@_version'] ?? '')) throw invalid();
  const tracks = Array.isArray(gpx.trk) ? gpx.trk : [];
  const routes = Array.isArray(gpx.rte) ? gpx.rte : [];
  const segments = [
    ...tracks.flatMap(track => (Array.isArray(track.trkseg) ? track.trkseg : []).map(segment => segment.trkpt)),
    ...routes.map(route => route.rtept),
  ];
  if (!segments.length || segments.some(segment => !Array.isArray(segment) || segment.length < 2)) throw invalid();
  const coordinates = segments.map(segment => segment!.map(point => {
    const lat = point?.['@_lat'];
    const lon = point?.['@_lon'];
    if (!lat || !lon || !decimal.test(lat) || !decimal.test(lon) || Math.abs(Number(lat)) > 90 || Math.abs(Number(lon)) > 180) throw invalid();
    return [Number(lon), Number(lat)];
  }));
  const geometry = { type: 'MultiLineString' as const, coordinates };
  const elevations = segments.map(segment => segment!.map(({ele}) =>
    typeof ele === 'number' ? ele : typeof ele === 'string' && decimal.test(ele) ? Number(ele) : NaN));
  if (elevations.some(segment => segment.some(value => !Number.isFinite(value)))) return { geometry, elevationProfile: null };
  let distance = 0;
  const profile = coordinates.map((segment, segmentIndex) => segment.map((point, index): [number, number] => {
    if (index) distance += distanceBetween(point, segment[index - 1]);
    return [Math.round(distance * 10) / 10, elevations[segmentIndex][index]];
  }));
  return { geometry, elevationProfile: distance ? profile : null };
}

export function parseGpx(xml: string) {
  return parseGpxTrack(xml).geometry;
}
