from pathlib import Path
from html.parser import HTMLParser
import re
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
class Checker(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths=[];self.ids=[]
    def handle_starttag(self,tag,attrs):
        for key,val in attrs:
            if key in ('src','data-asset','href') and val and not val.startswith(('#','http')):self.paths.append(val)
            if key=='id':self.ids.append(val)
parser=Checker();parser.feed((ROOT/'index.html').read_text())
assert len(parser.ids)==len(set(parser.ids)), 'ID duplicado'
optional = set()
for path in parser.paths:
    if path not in optional: assert (ROOT/path).is_file(),path
for path in re.findall(r'url\(["\']?(assets/[^"\')]+)', (ROOT/'styles.css').read_text()):
    assert (ROOT/path).is_file(), path
pngs=list((ROOT/'assets').rglob('*.png'))
for path in pngs:
    img=Image.open(path)
    assert img.format=='PNG',path
    # Paper tiles, printed trim and the social preview intentionally fill their canvas.
    if path.name not in {'papel-lunares.png','borde-impreso.png','portada-social.png'}:
        assert img.mode=='RGBA',path
        lo,hi=img.getchannel('A').getextrema()
        assert lo==0 and hi>0,path
    Image.open(path).verify()
print(f'OK: {len(pngs)} PNG con canal alfa y rutas válidas. Personajes opcionales: {len(optional)}.')
