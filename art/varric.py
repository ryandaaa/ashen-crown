"""Render Lord Varric on the knight's eight-frame combat cycle."""
from PIL import Image, ImageDraw
from math import sin, cos, radians, pi

def frame(row, i, kneeling=False):
    img = Image.new('RGBA',(144,144))
    draw = ImageDraw.Draw(img)
    colors = ('130f1c 322637 786064 b09882 e5cda5 fff3cd fffff2 '
              '280f3a 471659 72278c ac4ab2 f6b342 e6420c ffb51a fff48d '
              '7d3817 c87720 ffe284 ff6712 b5210e')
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
        tail=-42+round(3*sin(phase))-(12 if run else 0)
        h=39+round(3*cos(phase))-(17 if run else 0)
        if rear: h+=9
        h+=4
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
    # Split royal tabard
    poly(7,-4,40,9,41,8,55,3,60,-4,54)
    poly(9,-3,41,6,42,4,56,-2,52)
    line(11,-3,49,3,55,7,50)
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
        # Tall gilded pauldrons
        poly(0,-12,4,-13,-10,-6,-6,1,-8,9,-5,12,4,4,11,-7,9)
        poly(16,-11,4,-12,-8,-6,-4,1,-7,8,-4,10,4,4,9,-7,8)
        poly(3,-9,3,-7,-3,1,-6,7,-3,9,3,4,7,-6,6)
        poly(5,-9,3,-7,-3,1,-6,6,-3,0,-3,-5,3)
        line(17,-11,-6,-10,4,-5,7,3,8)
        poly(15,-3,1,1,-3,5,1,1,6)
        poly(11,-1,1,1,-2,3,1,1,4)
        line(17,0,1,1,-1)
        x,y=hand
        poly(0,-6,-4,1,-6,6,-3,6,4,0,6,-6,3)
        poly(2,-5,-3,1,-5,4,-2,4,3,-1,4,-5,2)
        line(5,-4,-2,0,-4,3,-3)
        for j in (-1,2): line(3,j,-1,j,2)
    def halberd():
        nonlocal x,y
        if kneeling:
            x,y=hand
        else:
            # Tall gilded pauldrons
            poly(0,-12,4,-13,-10,-6,-6,1,-8,9,-5,12,4,4,11,-7,9)
            poly(16,-11,4,-12,-8,-6,-4,1,-7,8,-4,10,4,4,9,-7,8)
            poly(3,-9,3,-7,-3,1,-6,7,-3,9,3,4,7,-6,6)
            poly(5,-9,3,-7,-3,1,-6,6,-3,0,-3,-5,3)
            line(17,-11,-6,-10,4,-5,7,3,8)
            poly(15,-3,1,1,-3,5,1,1,6)
            poly(11,-1,1,1,-2,3,1,1,4)
            line(17,0,1,1,-1)
        x,y=hand
        angle=radians(([-59,-128,-77,-51,4,40,38,10][i] if slash else -34+step*8) - (14 if rear else 0))
        if kneeling: angle=-pi/2
        def blade(c,*pts):
            p=[]
            for u,v in zip(pts[::2],pts[1::2]):
                p.extend((u*cos(angle)-v*sin(angle),u*sin(angle)+v*cos(angle)))
            poly(c,*p)
        # Blackened haft, gilt ferrules, and a split incandescent blade.
        blade(0,-31,0,-24,-3,35,-3,35,3,-24,3)
        blade(15,-26,-1,33,-2,33,2,-26,1)
        blade(11,-29,0,-22,-2,-22,2)
        blade(16,6,-2,27,-2,27,-1,6,-1)
        for u in (-21,-10,10,23):
            blade(11,u,-2,u+2,-2,u+2,2,u,2)
        blade(0,23,-12,34,-10,40,-5,52,0,40,5,45,13,46,19,35,16,26,11,18,0,27,3,30,-5)
        blade(19,24,-11,35,-8,40,-3,51,0,39,3,44,11,45,18,34,15,26,10,20,2,29,5,32,-4)
        blade(18,25,-10,36,-7,40,-2,51,0,38,2,44,12,44,17,33,14,25,8,21,3,32,8,35,2,32,-5)
        blade(13,26,-10,36,-7,39,-3,34,-6)
        blade(13,21,3,32,10,38,12,42,10,44,17,32,13,26,9)
        blade(14,26,8,35,13,43,15,44,17,34,14)
        blade(14,37,-1,51,0,37,1)
        blade(1,24,0,34,-6,40,0,34,7)
        blade(11,27,0,34,-4,38,0,34,5)
        blade(12,30,0,34,-3,36,0,34,3)
        blade(14,32,0,34,-1,35,0,34,1)
        flame=round(3*sin(phase))
        blade(18,37,-6,31+flame,-15,36,-11,38,-12,40,-3)
        blade(13,36,-7,35,-10,39,-4)
        blade(18,31,12,21+flame,10,27,10,22,6)
    hand=(X+([3,-6,13,12,12,11,8,5][i] if slash else (12 if rear else 7)+round(step*5)),
          Y+([35,29,26,31,39,43,44,43][i] if slash else 42)-rear*6)
    if kneeling:
        img=Image.new('RGBA',(144,144))
        draw=ImageDraw.Draw(img)
        x,y=72,110
        # Pooled cloak, planted forward foot and trailing sabaton.
        poly(0,-15,-41,5,-31,2,0,-29,3,-49,-3,-31,-16)
        poly(8,-15,-39,-2,-28,-6,-3,-28,1,-46,-4,-29,-15)
        poly(9,-17,-36,-10,-22,-27,-5,-43,-4,-29,-14)
        line(10,-17,-34,-27,-13,-42,-5,w=2)
        line(7,-14,-24,-23,-7,-36,-3,w=2)
        poly(0,-6,-20,17,-28,24,-24,23,-9,30,-5,30,-2,12,0,12,-13,-4,-6)
        poly(2,14,-23,22,-22,21,-8,28,-5,21,-3,14,-4)
        line(4,16,-21,16,-8,23,-5,w=2)
        poly(0,9,-22,14,-30,23,-28,25,-20,19,-15,12,-17)
        poly(3,11,-22,15,-28,22,-26,23,-20,19,-17,13,-19)
        line(5,12,-22,15,-27,21,-26)
        poly(0,-32,-11,-24,-10,-6,-14,5,-10,5,0,-22,2,-33,-1)
        poly(2,-30,-9,-23,-8,-6,-12,3,-8,2,-2,-23,0,-31,-3)
        line(4,-28,-8,-23,-6,-6,-10,w=2)
        line(11,-24,-8,-23,-1)
        poly(0,-20,-29,1,-37,12,-20,1,-3,-14,-10)
        poly(3,-17,-29,0,-34,10,-20,0,-5,-12,-12)
        for j in (-21,-17,-13):
            line(1,-13,j,0,j+4,8,j)
            line(5,-11,j-1,-1,j+2)
        poly(0,-10,-9,-3,-13,5,-10,7,-4,3,0,-6,0)
        poly(3,-8,-8,-2,-11,4,-9,5,-4,2,-2,-5,-2)
        line(5,-7,-7,-2,-10,3,-8)
        # Draw the bowed helm on its own layer.
        X,Y=72,51
        arm(1,(93,82))
        arm(-1,(69,94))
        body=img
        img=Image.new('RGBA',(144,144))
        draw=ImageDraw.Draw(img)
        x,y=72,62
    else:
        arm(1,(X+18-round(6*step),Y+36))
        if rear: halberd()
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
    # Branched gold crown
    for side in (-1,1):
        def tine(c,*points):
            poly(c,*[v if j%2 else v*side for j,v in enumerate(points)])
        tine(0,6,6,10,-4,11,-15,15,-7,19,-12,22,-23,23,-9,20,-5,26,-8,20,-1,12,7)
        tine(15,7,6,11,-4,11,-12,14,-5,20,-12,22,-20,22,-9,17,-3,24,-7,12,6)
        tine(16,8,5,12,-3,12,-9,14,-3,20,-11,22,-19,21,-10,16,-2,22,-5,11,5)
        tine(17,8,4,12,-3,12,-10,13,-2)
        tine(17,14,-3,20,-12,22,-19,20,-10)
    poly(0,-12,8,-13,-2,-5,3,1,-6,6,3,12,-3,13,8,6,11)
    poly(16,-11,7,-12,0,-5,5,1,-4,6,5,12,-1,12,7,6,10)
    poly(11,-11,6,-11,2,-5,6,1,-3,6,6,11,2,11,5,6,8)
    line(17,-11,6,-4,7,6,9,12,6)
    poly(15,-2,4,1,-2,5,5,2,9)
    poly(12,0,4,1,0,3,5,2,7)
    line(14,1,2,1,4)
    if not rear:
        poly(0,-6,10,7,13,13,9,12,16,7,19,-3,16)
        line(12,-4,12,4,15,w=3)
        line(13,-3,12,4,15,w=2)
        line(14,0,13,4,15)
        line(13,9,15,12,11,w=2)
        line(14,9,15,11,13)
        poly(16,5,10,8,10,7,21)
        line(17,6,11,7,17)
        if kneeling:
            body.alpha_composite(img.rotate(-31,center=(72,72)),(6,0))
            img=body
            draw=ImageDraw.Draw(img)
            hand=(111,79)
            halberd()
            x,y=hand
            line(0,-18,6,-4,0,w=10)
            line(3,-17,5,-4,0,w=7)
            line(5,-16,3,-4,-2,w=2)
            line(16,-9,0,-7,5,w=2)
            poly(0,-6,-4,1,-6,6,-3,6,4,0,6,-6,3)
            poly(2,-5,-3,1,-5,4,-2,4,3,-1,4,-5,2)
            line(5,-4,-2,0,-4,3,-3)
            for j in (-1,2): line(3,j,-1,j,2)
            return img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        halberd()
    return img

if __name__=='__main__':
    frame(0,0,kneeling=True).save("public/art/kneel.png")
    sheet=Image.new('RGBA',(1152,864))
    for row in range(6):
        for i in range(8):
            cell=frame(row,i)
            a,b,c,d=cell.getbbox()
            assert min(a,b,144-c,144-d)>0, (row,i,cell.getbbox())
            sheet.paste(cell,(144*i,144*row))
    sheet.save('public/art/varric.png')
