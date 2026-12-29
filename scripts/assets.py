# Regenerates the logo and the sample gallery illustrations.
import math, pathlib
pub = pathlib.Path(__file__).resolve().parent.parent / 'public'

def petal(angle, length, width, fill):
    return (f'<path d="M0 0 C {-width} {-length*.35} {-width*.7} {-length*.75} 0 {-length} '
            f'C {width*.7} {-length*.75} {width} {-length*.35} 0 0Z" fill="{fill}" '
            f'stroke="#fff" stroke-width="5" transform="rotate({angle})"/>')

flower = ''.join([petal(-78,150,55,'#f9a8d4'), petal(78,150,55,'#f9a8d4'),
                  petal(-42,180,62,'#f472b6'), petal(42,180,62,'#f472b6'),
                  petal(0,215,70,'#db2777')])
logo = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Lotus PG logo">
<rect width="512" height="512" rx="112" fill="#064e3b"/>
<g transform="translate(256 345)">{flower}</g>
<path d="M92 372 Q256 450 420 372 Q340 366 256 385 Q172 366 92 372Z" fill="#34d399"/>
</svg>'''
(pub/'logo.svg').write_text(logo)

def scene(name, title, body, bg):
    (pub/'gallery'/f'{name}.svg').write_text(
      f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560"><rect width="800" height="560" fill="{bg}"/>{body}'
      f'<rect y="500" width="800" height="60" fill="#064e3b"/><text x="400" y="538" fill="#fff" font-family="sans-serif" font-size="24" text-anchor="middle">{title} (sample illustration)</text></svg>')

def r(x,y,w,h,f,rx=6): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}"/>'
floor = r(0,390,800,110,'#d6b48a',0)
window = lambda x: r(x,80,170,150,'#fff')+r(x+10,90,70,130,'#bae6fd')+r(x+90,90,70,130,'#bae6fd')
bed = lambda x,c: r(x,300,210,70,'#fff')+r(x+10,285,60,35,'#e2e8f0')+r(x+75,305,135,60,c)+r(x,370,210,25,'#92400e')+r(x,395,14,30,'#78350f')+r(x+196,395,14,30,'#78350f')
desk = lambda x: r(x,300,130,14,'#92400e')+r(x+8,314,10,100,'#78350f')+r(x+112,314,10,100,'#78350f')+r(x+35,262,60,38,'#334155')

scene('room-2', '2-seater room', floor+window(315)+bed(50,'#0d9488')+bed(540,'#db2777'), '#ecfdf5')
scene('room-3', '3-seater room', floor+window(100)+window(520)+bed(30,'#0d9488')+bed(295,'#db2777')+bed(560,'#d97706'), '#fef3c7')
win = ''.join(r(x,y,80,60,'#bae6fd') for y in (130,230,330) for x in (240,360,480))
scene('exterior', 'Building exterior', r(0,440,800,60,'#94a3b8',0)+r(200,90,400,350,'#fde68a')+r(185,70,430,30,'#b45309')+win+r(362,400,76,40,'#78350f')+r(80,330,20,110,'#78350f')+'<circle cx="90" cy="310" r="60" fill="#16a34a"/>', '#e0f2fe')
scene('wifi', 'Common study room', floor+window(520)+desk(150)+desk(330)+''.join(f'<path d="M{300-s} {180-s*.5} Q300 {180-s*1.4} {300+s} {180-s*.5}" stroke="#0d9488" stroke-width="12" fill="none"/>' for s in (40,75,110))+'<circle cx="300" cy="190" r="12" fill="#0d9488"/>', '#f0fdfa')
scene('laundry', 'Laundry area', floor+r(270,170,260,260,'#fff',18)+'<circle cx="400" cy="320" r="85" fill="#94a3b8"/><circle cx="400" cy="320" r="62" fill="#7dd3fc"/>'+r(295,195,90,28,'#cbd5e1')+'<circle cx="490" cy="208" r="16" fill="#db2777"/>', '#eef2ff')
