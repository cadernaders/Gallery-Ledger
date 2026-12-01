RED="#9C3A22"; DEEP="#7E2D1A"; CREAM="#F5EEE3"
def art(x=148,y=104,w=216,h=250,band=30):
    ix,iy,iw,ih=x+band,y+band,w-2*band,h-2*band
    cx=x+w/2; cy=y+h/2; b=band/2
    s=f'<path fill="{CREAM}" fill-rule="evenodd" d="M{x+9} {y}H{x+w-9}Q{x+w} {y} {x+w} {y+9}V{y+h-9}Q{x+w} {y+h} {x+w-9} {y+h}H{x+9}Q{x} {y+h} {x} {y+h-9}V{y+9}Q{x} {y} {x+9} {y}Z M{ix} {iy}H{ix+iw}V{iy+ih}H{ix}Z"/>'
    s+=f'<rect x="{ix}" y="{iy}" width="{iw}" height="{ih}" fill="{DEEP}"/>'
    # moulding groove: a fine red line running round the band
    g=6
    s+=f'<rect x="{x+g}" y="{y+g}" width="{w-2*g}" height="{h-2*g}" rx="5" fill="none" stroke="{RED}" stroke-width="2.2"/>'
    for ox,oy,rx,ry in [(cx,y+b,15,4.2),(cx,y+h-b,15,4.2),(x+b,cy,4.2,15),(x+w-b,cy,4.2,15)]:
        s+=f'<ellipse cx="{ox}" cy="{oy}" rx="{rx}" ry="{ry}" fill="{RED}"/>'
    for ox,oy in [(x+b,y+b),(x+w-b,y+b),(x+b,y+h-b),(x+w-b,y+h-b)]:
        s+=f'<circle cx="{ox}" cy="{oy}" r="5" fill="{RED}"/>'
    m=10
    s+=f'<rect x="{ix+m}" y="{iy+m}" width="{iw-2*m}" height="{ih-2*m}" fill="none" stroke="{CREAM}" stroke-width="4"/>'
    s+=f'<rect x="{cx-44}" y="{y+h+22}" width="88" height="17" rx="3" fill="{CREAM}"/>'
    return s
def svg(scale):
    # group is centred at (256, 247); move it to the middle of the square
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="{RED}"/><g transform="translate(256 256) scale({scale}) translate(-256 -247)">{art()}</g></svg>'
open('logo_any.svg','w').write(svg(1.3))
open('logo_mask.svg','w').write(svg(1.1))
# transparent-background logo (frame only art) for reference
