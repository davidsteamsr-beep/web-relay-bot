"""Rebuild the vendored, silent WebP artwork with Blender 5 and FFmpeg.
From frontend run python art/render.py. Vite does not need these tools.
"""
from pathlib import Path
from subprocess import run

root = Path(__file__).resolve().parents[1]
output = root / 'public/metal'
output.mkdir(exist_ok=True, parents=True)

def blender(script, *args):
    run(['blender', '-b', '--factory-startup', '--python-exit-code', '1',
         '-P', 'art/' + script, '--', *args], cwd=root, check=True)

def encode(source, name, quality, *args):
    run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(source), *args,
         '-quality', str(quality), str(output / (name + '.webp'))], cwd=root, check=True)

blender('mint.py', 'coin')
encode('art/build/frames/%02d.png', 'flight', 77, '-vf',
       'format=rgba,scale=320:320:flags=lanczos,format=rgba,tile=7x10',
       '-frames:v', '1', '-c:v', 'libwebp', '-compression_level', '6')
encode('art/build/frames/41.png', 'coin', 90)
blender('mint.py', 'icons')
for icon in (root / 'art/build/icons').glob('*.png'):
    encode(icon, icon.stem, 91)
blender('relay.py')
encode('art/build/relay.png', 'mark', 90, '-vf', 'scale=192:-1')
