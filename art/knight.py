"""Render directional, foot-anchored Ashen Crown sprite sheets with Pillow."""
from PIL import Image, ImageDraw
from math import sin, cos, radians, pi

def frame(enemy, row, i):
    img = Image.new('RGBA',(144,144))
    draw = ImageDraw.Draw(img)
    colors = ('100e19 251d29 503333 885341 c48049 f2bc68 fff1ab 301531 572158 853485 ba60ab fa9985 e94327 ffa335 fffec9'
              if enemy else
              '090d19 141928 252d43 414f68 778da6 b3d2df f1fdff 460f29 891630 c82137 fa413b ffbb69 0983b4 34f5ff ecffff')
    palette=['#'+c for c in colors.split()]
    def poly(c,*pts):
        draw.polygon([(round(x+a),round(y+b)) for a,b in zip(pts[::2],pts[1::2])],palette[c])
    def line(c,*pts,w=1):
        draw.line([(round(x+a),round(y+b)) for a,b in zip(pts[::2],pts[1::2])],palette[c],w)
    rear=row>=3
    run=row%3==1
    slash=row%3==2
    phase=i*pi/4
    step=sin(phase) if run else 0
    lean=4 if run else [0,-3,-2,3,6,5,3,1][i] if slash else 0
    bob=round(3*cos(phase*2)) if run else [0,2,-2,-1,3,4,2,1][i] if slash else round(sin(phase))
    X,Y=72+lean,40+bob
    direction=-1 if rear else 1
    def cape():
        nonlocal x,y
        x,y=X,Y+18
        tail=-36+round(3*sin(phase))-(12 if run else 0)
        h=39+round(3*cos(phase))-(17 if run else 0)
        if rear: h+=9
        if enemy: h-=9
        t=tail
        poly(0,9,1,5,h,-5,h+4,-6,h,-17,h+3,-14,h-2,t+8,h+1,t+10,h-3,t-4,h-5,t+4,h-12,-18,7,-9,0)
        poly(7,7,4,3,h,-3,h+2,-5,h-4,-14,h,0,9)
        poly(8,5,3,-3,h,-6,h-7,-14,h,-12,h-5,t+10,h,t+12,h-5,t,h-6,t+6,h-12,-18,8,-9,1)
        poly(9,-13,4,3,4,-6,h-11,-7,h-18,-18,h-4,t+14,h-3,t+18,h-8,t+1,h-6,t+9,h-14)
        poly(10,-15,6,-6,5,t+16,h-13,t+7,h-10)
        poly(7,-8,11,t+17,h-6,t+21,h-6)
        line(10,3,9,-3,h-4)
        if rear:
            line(11,-13,12,-8,18,-4,12,-9,14,-13,12)
            line(11,-8,16,-11,26)
    x,y=X,Y
    if not rear: cape()
    for s in (1,-1):
        stride=s*step
        dx=round(10*stride)
        lift=round(max(0,-s*cos(phase))*9) if run else 0
        x=72+s*8+dx
        y=108-direction*s*4+round(direction*dx*.5)-lift
        a=X+s*6-x
        b=Y+39-y
        line(0,a,b,0,-12,0,-4,w=12)
        line(2,a,b,0,-12,0,-4,w=8)
        poly(0,-6,-17,4,-19,6,-7,10,-4,10,0,1,2,-6,0)
        poly(2,-5,-15,4,-17,4,-6,8,-4,8,-2,0,0,-5,-2)
        poly(4,-4,-15,-1,-14,-2,-5,-4,-6)
        line(3,-3,-3,4,-6,7,-4)
        line(5,1,-5,5,-5)
        poly(0,-7,-21,0,-25,7,-21,5,-15,0,-12,-6,-15)
        poly(3,-6,-20,0,-23,5,-20,3,-17,0,-14,-5,-16)
        poly(1,0,-22,5,-20,3,-17,0,-14)
        line(5,-5,-19,-1,-22,3,-21)
    x,y=X,Y
    poly(0,-14,19,13,17,19,26,12,39,17,48,7,51,3,48,-9,52,-17,48,-13,38)
    poly(2,-12,20,13,19,15,27,11,36,-10,37)
    poly(4,-7,24,14,22,9,31,5,34,-8,29)
    poly(1,-6,26,7,29,14,24,11,32,6,36,-5,31)
    for j in (32,35,42,46):
        line(3,-10,j,4,j+4,11,j+1,w=2)
        line(5,0,j+3,4,j+4,8,j+2)
    line(0,-11,38,11,40,w=4)
    poly(11,1,38,6,38,6,42,1,42)
    poly(1,2,39,5,39,5,41,2,41)
    if rear: cape()
    def arm(side,hand):
        nonlocal x,y
        x,y=X+side*14,Y+24
        hx,hy=hand[0]-x,hand[1]-y
        elbow=side*3,12
        line(0,0,0,*elbow,hx,hy,w=11)
        line(2,0,0,*elbow,hx,hy,w=8)
        line(4,*elbow,hx,hy,w=3)
        for j in (4,8):
            line(1,side*3-4,j,side*3+4,j+1,w=2)
            line(4,side*3-4,j-1,side*3,j)
        poly(0,-10,6,-8,-3,-3,-7,5,-6,10,-1,10,6,3,10,-6,9)
        poly(2,-9,5,-7,-2,-2,-6,5,-5,8,0,8,5,3,8,-5,7)
        poly(3,-8,4,-7,-2,-2,-5,4,-5,7,-1,2,4)
        poly(5,-8,3,-6,-2,-2,-5,4,-5,-3,-2)
        line(6,-6,-2,-2,-5,1,-5)
        line(4,-8,5,2,7,8,4)
        line(5,-6,4,-5,4)
        line(5,4,4,5,4)
        x,y=hand
        poly(0,-6,-4,1,-6,6,-3,6,4,0,6,-6,3)
        poly(2,-5,-3,1,-5,4,-2,4,3,-1,4,-5,2)
        line(5,-4,-2,0,-4,3,-3)
        for j in (-1,2): line(3,j,-1,j,2)
    def sword():
        nonlocal x,y
        x,y=hand
        angle=radians(([-59,-128,-77,-51,4,40,38,10][i] if slash else -39+step*12) - (29 if rear else 0))
        def blade(c,*pts):
            p=[]
            for u,v in zip(pts[::2],pts[1::2]):
                p.extend((u*cos(angle)-v*sin(angle),u*sin(angle)+v*cos(angle)))
            poly(c,*p)
        blade(0,-14,-3,5,-3,10,-12,15,-11,12,-6,39,-5,51,0,39,5,12,6,15,11,10,12,5,3,-14,3)
        blade(11,-13,-2,-10,-2,-10,2,-13,2)
        blade(5,9,-5,39,-4,50,0,39,4,9,5)
        blade(6,11,-5,39,-4,49,0,36,-1,11,-2)
        blade(3,11,0,44,0,37,3,11,4)
        blade(13,12,4,38,3,49,0,39,4,12,5)
        blade(12,12,-2,25,-2,23,0,37,-1,20,2,22,0,12,1)
        blade(14,13,-1,23,-1,21,1,32,0,19,2,21,0,13,1)
        blade(1,6,-3,11,-11,14,-10,11,-5,17,0,11,5,14,10,11,11,6,3)
        blade(5,6,-3,11,-11,13,-10,9,-3,15,0,8,-1)
        blade(4,6,3,11,10,12,10,9,3,14,0)
        blade(13,7,0,10,-2,13,0,10,2)
        blade(14,9,0,10,-1,11,0,10,1)
    hand=(X+([3,-6,13,12,12,11,8,5][i] if slash else (8 if rear else 4)+round(step*7)),
          Y+([35,29,26,31,39,43,44,43][i] if slash else 42)-rear*6)
    arm(1,(X+18-round(6*step),Y+36))
    if rear: sword()
    arm(-1,hand)
    x,y=X+2,Y
    poly(7,-14,18,9,16,13,22,7,27,-11,24)
    line(10,-12,19,-5,23,8,25,12,22,w=2)
    poly(0,-12,6,-6,0,3,-2,10,1,13,6,13,17,8,23,0,23,-10,19,-13,12)
    poly(2,-11,6,-5,1,3,0,9,2,12,7,10,17,7,21,0,21,-9,17,-11,13)
    poly(3,-11,7,-5,1,3,0,9,2,12,8,4,10,-10,8)
    poly(4,-10,6,-5,1,3,0,8,2,0,2,-6,7)
    line(6,-10,6,-5,1,0,0)
    line(5,-11,9,-10,14,-7,16)
    if rear:
        line(1,-10,12,2,15,11,11,w=2)
        line(4,-9,14,1,17,10,13)
    else:
        poly(0,-7,9,7,11,13,8,13,17,8,23,-2,20)
        poly(3,-4,14,8,16,12,13,11,18,8,22,0,19)
        poly(4,-3,14,8,16,8,21,1,18)
        line(5,-6,8,7,10,12,7)
        line(12,-4,11,7,14,12,10,w=3)
        line(13,-4,11,7,13,12,10,w=2)
        line(14,1,12,7,13,11,11)
        for j in (0,2,4): line(1,j,15+j//3,j+1,18+j//3)
        line(5,8,16,8,21)
    if enemy:
        poly(7,-6,1,-3,-7,5,-10,11,-5,8,0,2,-3)
        line(10,-4,-3,3,-8,8,-6,w=2)
    else:
        line(1,-6,6,1,-1,6,1,8,8,w=3)
        line(5,-5,5,1,-1,5,0,7,7)
    if not rear: sword()
    return img

if __name__=='__main__':
    for enemy,name in enumerate(('kael','guard')):
        sheet=Image.new('RGBA',(1152,864))
        for row in range(6):
            for i in range(8):
                cell=frame(enemy,row,i)
                sheet.paste(cell,(144*i,144*row))
        sheet.save(f'public/art/{name}.png')
