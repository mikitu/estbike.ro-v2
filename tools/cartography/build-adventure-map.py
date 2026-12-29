"""Build the self-hosted Adventure Map (python: numpy pillow rasterio shapely pyshp)."""
import json
import math
import os
import subprocess
import tempfile
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
import shapefile
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject
from shapely.geometry import Point, box, shape
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'apps/web/public/assets/adventure/maps'
CACHE = Path(os.environ.get('ADVENTURE_MAP_CACHE', tempfile.gettempdir() + '/estbike-dem'))
REGIONS = [
    ('romania-relief', (19, 42, 31, 49), (3600, 3000), 90),
    ('coline-relief', (24.775, 46.002, 25.375, 46.292), (1540, 1070), 30),
    ('retezat-cort-relief', (22.535, 45.345, 23.225, 45.705), (1870, 1400), 30),
    ('hateg-relief', (22.788, 45.438, 22.97, 45.56), (960, 920), 30),
    ('colibita-relief', (24.66, 47.005, 25.18, 47.31), (2400, 2080), 30),
    ('carpati-relief', (24.42, 45.02, 26.05, 46.04), (2200, 1980), 30),
    ('apuseni-relief', (22.22, 45.92, 23.73, 47.02), (2100, 2020), 30),
    ('delta-relief', (28.35, 44.65, 30.02, 45.62), (2100, 1760), 30),
    ('piatra-craiului-relief', (25.135, 45.406, 25.475, 45.584), (960, 640), 30),
    ('transbucegi-relief', (25.282, 45.166, 25.688, 45.435), (1250, 1200), 30),
]
DATASETS = {
    'land': 'physical', 'lakes': 'physical', 'rivers_lake_centerlines': 'physical',
    'rivers_europe': 'physical', 'admin_0_boundary_lines_land': 'cultural',
    'admin_0_countries': 'cultural', 'admin_1_states_provinces': 'cultural', 'populated_places': 'cultural', 'roads': 'cultural',
}
PALETTE = [(40, 61, 46), (46, 66, 49), (55, 73, 53), (68, 81, 59),
           (79, 88, 66), (99, 102, 84), (133, 135, 123), (157, 160, 150)]
COVER_COLOURS = {10: (23, 65, 43), 20: (54, 79, 44), 30: (75, 93, 49),
                 40: (80, 97, 57), 50: (95, 95, 86), 60: (117, 115, 96),
                 70: (196, 198, 187), 90: (37, 65, 49)}
WORLD_COVER = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/'


def download(url, name, optional=False):
    target = CACHE / name
    if target.exists():
        return target
    partial = target.with_suffix('.part')
    result = subprocess.run(['curl', '-sSL', '--retry', '2', '--max-time', '100',
                             '-w', '%{http_code}', '-o', str(partial), url],
                            capture_output=True, text=True, check=True)
    if result.stdout == '404' and optional:
        partial.unlink(missing_ok=True)
        return None
    if result.stdout != '200':
        raise RuntimeError(f'{result.stdout} {url}')
    partial.rename(target)
    return target


def tile(job):
    resolution, lat, lon, water = job
    source = '10' if resolution == 30 else '30'
    name = f'Copernicus_DSM_COG_{source}_N{lat:02d}_00_E{lon:03d}_00_DEM'
    filename = name.removesuffix('_DEM') + '_WBM.tif' if water else name + '.tif'
    relative = 'AUXFILES/' + filename if water else filename
    return download(f'https://copernicus-dem-{resolution}m.s3.amazonaws.com/{name}/{relative}',
                    filename, optional=True)


def natural_earth(key):
    name = 'ne_10m_' + key
    folder = CACHE / name
    if not folder.is_dir():
        archive = download(f'https://naturalearth.s3.amazonaws.com/10m_{DATASETS[key]}/{name}.zip', name + '.zip')
        with zipfile.ZipFile(archive) as source:
            source.extractall(folder)
    return shapefile.Reader(str(folder / name), encoding='utf-8')


def cover_jobs(bounds):
    west, south, east, north = bounds
    return [(lat, lon) for lat in range(math.floor(south / 3) * 3, math.ceil(north / 3) * 3, 3)
            for lon in range(math.floor(west / 3) * 3, math.ceil(east / 3) * 3, 3)]


def cover_tile(job):
    lat, lon = job
    filename = f'ESA_WorldCover_10m_2021_v200_N{lat:02d}E{lon:03d}_Map.tif'
    return download(WORLD_COVER + filename, filename, optional=True)


def tile_jobs(bounds, resolution, water=False):
    west, south, east, north = bounds
    return [(resolution, lat, lon, water) for lat in range(math.floor(south), math.ceil(north))
            for lon in range(math.floor(west), math.ceil(east))]


def render(region, tiles, land, lakes, cover_tiles):
    name, bounds, (width, height), resolution = region
    west, south, east, north = bounds
    transform = from_bounds(*bounds, width, height)
    elevation = np.full((height, width), -9999, dtype=np.float32)
    for job in tile_jobs(bounds, resolution):
        if tiles[job] is None:
            continue
        with rasterio.open(tiles[job]) as dataset:
            reproject(rasterio.band(dataset, 1), elevation, dst_transform=transform,
                      dst_crs='EPSG:4326', dst_nodata=-9999, init_dest_nodata=False,
                      resampling=Resampling.bilinear)
    water = ~rasterize([land.intersection(box(*bounds))], out_shape=elevation.shape,
                       transform=transform, dtype='uint8').astype(bool)
    local_lakes = [lake.intersection(box(*bounds)) for lake in lakes if lake.intersects(box(*bounds))]
    if local_lakes:
        water |= rasterize(local_lakes, out_shape=elevation.shape,
                           transform=transform, dtype='uint8').astype(bool)
    if resolution == 30:
        water_codes = np.zeros(elevation.shape, dtype='uint8')
        for job in tile_jobs(bounds, resolution, water=True):
            if tiles[job] is None:
                continue
            with rasterio.open(tiles[job]) as dataset:
                reproject(rasterio.band(dataset, 1), water_codes, dst_transform=transform,
                          dst_crs='EPSG:4326', init_dest_nodata=False, resampling=Resampling.nearest)
        water |= (water_codes > 0) & (water_codes <= 3)
    if np.any(elevation[~water] == -9999):
        missing = (elevation[~water] == -9999).mean()
        if missing > .004:
            raise RuntimeError(f'Missing DEM coverage in {name}: {missing:.1%} of land')
    elevation[elevation == -9999] = 0
    distance = 111_320
    dy, dx = np.gradient(elevation, (north - south) * distance / height,
                        (east - west) * distance * math.cos(math.radians((north + south) / 2)) / width)
    dx *= 1.75
    dy *= 1.75
    light = np.clip((.58 + .51 * dx + .64 * dy) / np.sqrt(1 + dx * dx + dy * dy), 0, 1)
    colour = np.stack([np.interp(elevation, [0, 180, 420, 800, 1250, 1700, 2150, 2550],
                                 [rgb[channel] for rgb in PALETTE]) for channel in range(3)], axis=-1)
    if resolution == 30:
        cover = np.zeros(elevation.shape, dtype='uint8')
        for job in cover_jobs(bounds):
            if cover_tiles[job] is None:
                continue
            with rasterio.open(cover_tiles[job]) as dataset:
                reproject(rasterio.band(dataset, 1), cover, dst_transform=transform, dst_crs='EPSG:4326',
                          init_dest_nodata=False, resampling=Resampling.mode)
        for code, cover_colour in COVER_COLOURS.items():
            mask = cover == code
            colour[mask] = colour[mask] * .30 + np.array(cover_colour) * .70
        water |= cover == 80
    colour *= (.40 + 1.02 * light)[..., None]
    colour[water] = (12, 48, 64)
    image = Image.fromarray(np.clip(colour, 0, 255).astype('uint8'))
    image.save(ASSETS / f'{name}.webp', quality=83, method=6)
    if name == 'romania-relief':
        image.resize((width // 2, height // 2), Image.Resampling.LANCZOS).save(
            ASSETS / 'romania-overview-relief.webp', quality=82, method=6)
    print(name, flush=True)


def paths(geometry):
    if geometry.geom_type == 'LineString':
        yield list(geometry.coords)
    elif geometry.geom_type == 'Polygon':
        yield from paths(geometry.exterior)
        for ring in geometry.interiors:
            yield list(ring.coords)
    elif hasattr(geometry, 'geoms'):
        for segment in geometry.geoms:
            yield from paths(segment)


def svg_path(geometry):
    # SVG uses a degree-based viewBox and a single transform shared by all vector layers.
    return ''.join('M' + ' '.join(f'{x:.4f},{-y:.4f}' for x, y in line)
                   for line in paths(geometry) if len(line) >= 2)


def line_data(dataset, bounds, tolerance, predicate=lambda _: True):
    return ''.join(svg_path(shape(item.shape.__geo_interface__).intersection(bounds).simplify(tolerance))
                   for item in dataset.iterShapeRecords(bbox=bounds.bounds) if predicate(item.record.as_dict()))


def vector_data(datasets, extent, land, lakes):
    result = {
        'land': svg_path(land.simplify(.002)),
        'lakes': ''.join(svg_path(lake.simplify(.001)) for lake in lakes),
        'borders': line_data(datasets['admin_0_boundary_lines_land'], extent, .006),
        'rivers': line_data(datasets['rivers_lake_centerlines'], extent, .003),
        'regionalRivers': line_data(datasets['rivers_europe'], extent, .0015),
        'roads': line_data(datasets['roads'], extent, .004, lambda row: (row.get('scalerank') or 0) <= 6),
        'places': [],
    }
    for item in datasets['populated_places'].iterShapeRecords(bbox=extent.bounds):
        row = item.record.as_dict()
        x, y = item.shape.points[0]
        rank = row['SCALERANK']
        result['places'].append({
            'title': row.get('NAME_RO') or row['NAME'], 'point': [round(x, 5), round(y, 5)],
            'kind': 'city', 'minScale': .6 if rank <= 4 else 1.9 if rank <= 7 else 6,
            'priority': 100 - rank,
        })
    country_labels = {'ROU': 'România', 'SRB': 'Serbia', 'HUN': 'Ungaria', 'SVK': 'Slovacia', 'BGR': 'Bulgaria',
                      'UKR': 'Ucraina'}
    for item in datasets['admin_0_countries'].iterShapeRecords(bbox=extent.bounds):
        row = item.record.as_dict()
        x, y = row['LABEL_X'], row['LABEL_Y']
        if row['ADM0_A3'] == 'UKR':
            x, y = 26.85, 48.66  # The national label anchor lies beyond the regional coverage.
        if extent.contains(Point(x, y)):
            result['places'].append({'title': country_labels.get(row['ADM0_A3'], row['ADMIN']),
                                     'point': [round(x, 3), round(y, 3)],
                                     'kind': 'country', 'minScale': 0, 'maxScale': 1.65, 'priority': 110})
    for item in datasets['admin_1_states_provinces'].iterShapeRecords(bbox=extent.bounds):
        row = item.record.as_dict()
        x, y = row['longitude'], row['latitude']
        if row['adm0_a3'] == 'ROU' and extent.contains(Point(x, y)):
            result['places'].append({'title': row['name_local'] or row['name'],
                                     'point': [round(x, 3), round(y, 3)],
                                     'kind': 'region', 'minScale': 2.2, 'maxScale': 5, 'priority': 84})
    target = ROOT / 'apps/web/components/adventure/map-cartography.generated.json'
    target.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    CACHE.mkdir(parents=True, exist_ok=True)
    extent = box(*REGIONS[0][1])
    with ThreadPoolExecutor(max_workers=18) as pool:
        jobs = sorted({job for _, bounds, _, resolution in REGIONS
                       for water in ([False, True] if resolution == 30 else [False])
                       for job in tile_jobs(bounds, resolution, water)})
        tile_results = list(pool.map(tile, jobs))
        cover_keys = sorted({job for _, bounds, _, resolution in REGIONS if resolution == 30 for job in cover_jobs(bounds)})
        cover_tiles = dict(zip(cover_keys, pool.map(cover_tile, cover_keys)))
        readers = dict(zip(DATASETS, pool.map(natural_earth, DATASETS)))
    land = unary_union([shape(item.__geo_interface__).intersection(extent)
                        for item in readers['land'].iterShapes(bbox=extent.bounds)])
    lakes = [shape(item.__geo_interface__).intersection(extent)
             for item in readers['lakes'].iterShapes(bbox=extent.bounds)]
    lakes = [lake for lake in lakes if not lake.is_empty]
    vector_data(readers, extent, land, lakes)
    for region in REGIONS:
        render(region, dict(zip(jobs, tile_results)), land, lakes, cover_tiles)
