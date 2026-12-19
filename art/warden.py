"""Shield captain with a flanged mace and a heraldic lion shield."""
from PIL import Image, ImageDraw
from math import sin, cos, radians, pi

def frame(row, i):
    img = Image.new('RGBA',(144,144))
    draw = ImageDraw.Draw(img)
    colors = ('0e1020 252538 485068 788ca3 abc5d6 e0f1fa ffffff '
              '101c40 153376 2158af 3986db f1b546 b53223 ff822b fff1a5 '
              '6a371f b8702f ffe88b 75152c c31f30 ff493c')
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
        h+=3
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
        x=72+s*10+dx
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
        x,y=X+side*16,Y+24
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
        line(15,-10,4,2,8,9,4,w=4)
        line(11,-10,3,2,7,9,3,w=2)
        line(17,-10,3,-3,5)
        line(5,-6,4,-5,4)
        line(5,4,4,5,4)
        x,y=hand
        poly(0,-6,-4,1,-6,6,-3,6,4,0,6,-6,3)
        poly(2,-5,-3,1,-5,4,-2,4,3,-1,4,-5,2)
        line(5,-4,-2,0,-4,3,-3)
        for j in (-1,2): line(3,j,-1,j,2)
    def mace():
        nonlocal x,y
        x,y=hand
        angle=radians(([-64,-98,-92,-50,6,37,31,-13][i] if slash else -61+step*6) - (10 if rear else 0))
        def blade(c,*pts):
            p=[]
            for u,v in zip(pts[::2],pts[1::2]):
                p.extend((u*cos(angle)-v*sin(angle),u*sin(angle)+v*cos(angle)))
            poly(c,*p)
        blade(0,-10,-3,33,-3,33,3,-10,3)
        blade(15,-9,-2,30,-2,30,2,-9,2)
        blade(11,-9,-2,-6,-2,-6,2,-9,2)
        blade(11,6,-1,25,-1,25,0,6,0)
        for j in (8,19,22):
            blade(16,j,-3,j+2,-3,j+2,3,j,3)
            blade(17,j,-2,j+1,-2,j+1,0,j,0)
        blade(0,23,-4,29,-12,40,-10,39,-5,46,0,39,5,40,10,29,12,23,4)
        blade(15,24,-3,30,-11,39,-9,38,-4,44,0,38,4,39,9,30,11,24,3)
        blade(11,24,-3,30,-10,38,-9,36,-6,30,-6)
        blade(17,25,-4,30,-10,37,-9,31,-8)
        blade(16,25,3,32,6,37,6,38,9,30,10)
        blade(11,25,3,30,8,37,8,30,9)
        blade(11,24,0,30,-5,37,-4,44,0,36,2,30,2)
        blade(17,25,0,30,-4,37,-3,31,-2)
        blade(6,29,-3,32,-4,33,-3)
        blade(16,30,0,37,-1,40,0,31,2)
    def shield():
        nonlocal x,y
        x=X-11-([0,4,6,7,7,5,3,1][i] if slash else 0)
        y=Y+36+round(step*2)+rear*4
        poly(0,-17,-12,-2,-19,16,-15,16,2,12,12,3,22,-10,15,-16,5)
        poly(15,-16,-11,-2,-18,15,-14,15,2,11,11,3,20,-9,14,-15,4)
        poly(11,-15,-11,-2,-17,14,-14,14,1,10,10,3,18,-8,12,-14,3)
        line(17,-14,0,-15,-11,-2,-17,13,-14)
        poly(7,-12,-10,-1,-15,12,-12,12,1,9,9,3,16,-6,10,-12,2)
        poly(8,-11,-9,-1,-14,3,14,-6,9,-11,1)
        line(9,-10,-9,-2,-13,10,-11)
        for a,b in [(-14,-10),(13,-12),(-12,4),(12,4),(3,17)]:
            line(14,a,b,a+1,b)
        # Lion mask with flared mane, brow and muzzle
        poly(15,-9,-9,-5,-8,0,-11,5,-9,9,-10,8,-5,10,-2,7,-2,9,4,6,3,3,11,-3,7,-3,5,-7,4,-6,0,-9,0,-7,-5)
        poly(11,-8,-8,-4,-7,0,-10,5,-8,8,-9,7,-5,9,-3,6,-3,8,2,5,1,3,9,-2,6,-3,2,-6,3,-4,-2,-8,-1,-6,-5)
        poly(16,-5,-6,1,-8,6,-6,5,0,3,6,-1,4,-2,-1)
        poly(17,-5,-6,1,-7,6,-6,3,-4,2,-1,5,1,2,3,-1,2,0,-2)
        line(7,-4,-4,0,-3,w=2)
        line(7,3,-3,6,-5,w=2)
        line(15,1,0,3,0,w=2)
        line(17,1,4,3,4)
    hand=(X+([21,21,25,24,17,19,18,20][i] if slash else 23+round(step*2)),
          Y+([30,23,19,25,32,37,39,36][i] if slash else 34)-rear*5)
    arm(1,hand)
    mace()
    arm(-1,(X-9,Y+33))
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
    line(15,-11,8,6,10,12,8,w=3)
    line(11,-11,7,6,9,12,7)
    line(17,-10,7,-5,8)
    if not rear:
        line(11,7,10,8,21,w=2)
        line(17,7,11,7,16)
    plume=-30+round(2*cos(phase))
    poly(0,-6,2,-10,-5,-19,-4,plume,5,plume+3,-7,-17,-16,-5,-16,4,-10,5,2)
    poly(18,-5,1,-10,-7,-20,-5,plume+2,2,plume+4,-6,-17,-15,-5,-15,3,-10,4,1)
    poly(19,-3,-1,-7,-9,-17,-8,plume+3,-1,-20,-11,-13,-14,-5,-14,2,-9,2,0)
    poly(20,-2,-7,-7,-12,-16,-11,-23,-8,-14,-14,-6,-14,1,-9)
    line(11,-5,2,-1,-1,4,1,w=3)
    line(17,-5,1,-1,-1)
    shield()
    return img

if __name__=='__main__':
    sheet=Image.new('RGBA',(1152,864))
    for row in range(6):
        for i in range(8):
            cell=frame(row,i)
            a,b,c,d=cell.getbbox()
            assert min(a,b,144-c,144-d)>0,(row,i,cell.getbbox())
            sheet.paste(cell,(144*i,144*row))
    sheet.save('public/art/warden.png')
