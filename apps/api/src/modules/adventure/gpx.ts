import { BadRequestException } from '@nestjs/common';
import { XMLParser, XMLValidator } from 'fast-xml-parser';

export function parseGpx(xml: string) {
  const invalid = () => new BadRequestException('Fișierul trebuie să conțină un traseu GPX valid, cu cel puțin două puncte pe segment.');
  // GPX has no need for DTDs, entity declarations or entity expansion.
  if (Buffer.byteLength(xml) > 90000 || /<!\s*(?:DOCTYPE|ENTITY)/i.test(xml) || XMLValidator.validate(xml) !== true) throw invalid();
  const parser = new XMLParser({
    ignoreAttributes: false, parseAttributeValue: false, removeNSPrefix: true, processEntities: false,
    isArray: name => ['trk', 'trkseg', 'trkpt', 'rte', 'rtept'].includes(name),
  });
  type Point = { '@_lat'?: string; '@_lon'?: string };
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
    const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
    if (!lat || !lon || !numeric.test(lat) || !numeric.test(lon) || Math.abs(Number(lat)) > 90 || Math.abs(Number(lon)) > 180) throw invalid();
    return [Number(lon), Number(lat)];
  }));
  return { type: 'MultiLineString' as const, coordinates };
}
