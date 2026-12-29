"""Local topographic basemap. See docs/design/adventure-experience/bucovina.md."""
import json
import sys
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image, ImageDraw
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject

west, south, east, north = 25.816, 47.546, 25.912, 47.590
width, height = 2880, 1960
elements = json.loads(Path(sys.argv[1]).read_bytes())['elements']
nodes = {n['id']: ((n['lon'] - west) * width / (east - west),
                   (north - n['lat']) * height / (north - south))
         for n in elements if n['type'] == 'node'}
ways = [(w['tags'], [nodes[i] for i in w['nodes']]) for w in elements
        if w['type'] == 'way' and w.get('tags') and all(i in nodes for i in w['nodes'])]
base = Image.new('RGB', (width, height), '#526739')
draw = ImageDraw.Draw(base)
palette = {'forest': '#24482a', 'wood': '#24482a', 'grassland': '#667d3c',
           'meadow': '#738648', 'farmland': '#787644', 'residential': '#615e49',
           'water': '#256782'}
for tags, pts in ways:
    colour = palette.get(tags.get('natural') or tags.get('landuse'))
    if colour and pts[0] == pts[-1]:
        draw.polygon(pts, colour)

elevation = np.zeros((height, width), dtype='float32')
with rasterio.open(sys.argv[2]) as dem:
    reproject(rasterio.band(dem, 1), elevation, dst_crs='EPSG:4326',
              dst_transform=from_bounds(west, south, east, north, width, height),
              resampling=Resampling.cubic)
if elevation.min() <= 0:
    raise ValueError('Incomplete elevation data')
dy, dx = np.gradient(elevation)
slope = np.hypot(dx, dy)
light = (.78 + .56 * dx + .72 * dy) / np.sqrt(1 + slope ** 2)
# Distance to the nearest 20 m contour in pixels, with stronger 100 m contours.
distance = np.abs((elevation + 10) % 20 - 10) / np.maximum(.001, slope)
major = np.abs((elevation + 50) % 100 - 50) < 10
shade = 1 - np.clip(1.7 + major - distance, 0, 1) * (.34 + .13 * major)
image = Image.fromarray(np.clip(np.asarray(base) * ((.25 + light) * shade)[..., None], 0, 255).astype('uint8'))
draw = ImageDraw.Draw(image)
for tags, pts in ways:
    if tags.get('waterway') in ('stream', 'river'):
        draw.line(pts, '#5498b6', 6 if tags['waterway'] == 'river' else 3)
    if 'building' in tags and pts[0] == pts[-1]:
        draw.polygon(pts, '#b39f83')
    kind = tags.get('highway')
    if kind in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified',
                'track', 'living_street', 'service'):
        size = 6 if kind in ('primary', 'secondary', 'tertiary') else 3
        draw.line(pts, '#323825', size + 3, joint='curve')
        draw.line(pts, '#c2b486' if kind == 'track' else '#d3c9a8', size, joint='curve')
output = Path(__file__).resolve().parents[2] / 'apps/web/public/assets/adventure/maps/toaca-relief.webp'
image.save(output, quality=92, method=6)
