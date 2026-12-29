"""art-src/*.png (tools/render-art.js) to the WebPs in src/assets/art. Needs Pillow."""
import glob, json, os, shutil
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

root = os.path.join(os.path.dirname(__file__), '..')
out = os.path.join(root, 'src', 'assets', 'art')
os.makedirs(out, exist_ok=True)
MID = {1, 24, 46, 57, 66, 76, 90}  # the skyline barely changes between the others
boxes = {}

def one(f):
    name = os.path.basename(f)[:-4]
    if not name.startswith(('wide-', 'phone-', 'face-', 'place-', 'cloud-', 'still-')):
        return
    im = Image.open(f)
    q = 80
    if '-far-' in name:
        im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS); q = 70
    if ('-far-' in name or '-mid-' in name) and int(name.split('-')[-1]) not in MID:
        return
    if '-tree-' in name:
        box = im.getbbox(); boxes[name] = [*box, im.width]; im = im.crop(box); q = 76
    if name.startswith('place-'):
        im = im.convert('RGB')
        small = im.resize((800, round(800 * im.height / im.width)), Image.LANCZOS)
        small.save(os.path.join(out, name + '-800.webp'), quality=78, method=6)
    im.save(os.path.join(out, name + '.webp'), quality=q, alpha_quality=85, method=6)

with ThreadPoolExecutor(6) as pool:
    list(pool.map(one, glob.glob(os.path.join(root, 'art-src', '*.png'))))
json.dump(boxes, open(os.path.join(root, 'art-src', 'tree-boxes.json'), 'w'))
