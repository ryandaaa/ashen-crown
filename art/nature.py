"""Generate native-resolution woodland sprites with bottom-centered roots."""
from PIL import Image, ImageDraw
from random import randint as rand, seed, choice
from pathlib import Path
from math import sin, cos

out = Path(__file__).resolve().parents[1]/'public/art'
out.mkdir(exist_ok=True,parents=True)
def palette(s):
    return ['#'+v for v in s.split()]
wood=palette('1f202d 392431 562f33 7b4332 a66138 ce8947 ffb95c')
gold=palette('432438 752c30 a63d25 ce521d ec7321 ff9d26 ffc441 ffe575 fff1a2')
green=palette('102837 183937 275038 476935 728638 99a539 c4bf4a f2d465 ffe888')
fir=palette('101e2e 112b37 164044 235454 37715b 5a905d 94ad63 dfc876')
def start(n):
    global im,d
    seed(n)
    im=Image.new('RGBA',(320,340))
    d=ImageDraw.Draw(im)
def save(name,offset=0):
    l,t,r,b=im.getbbox()
    w=max(160-l,r-160)
    sprite=im.crop((160-w,t,160+w,b))
    sprite.save(out/(name+'.png'))
    print(name,sprite.size,(w,b-t-offset))
def blob(x,y,w,h,c):
    d.ellipse((x-w,y-h,x+w,y+h),c)
def branch(points):
    for j,k in enumerate([0,1,2,3,5]):
      for (x,y,r),(a,b,s) in zip(points,points[1:]):
        n=max(abs(a-x),abs(b-y))
        for i in range(n+1):
            X=x+(a-x)*i//n
            Y=y+(b-y)*i//n
            R=r+(s-r)*i//n
            blob(X-R*j//6,Y,R*(5-j)//5,R*(5-j)//5,wood[k])
def trunk():
    branch([(160,292,18),(166,264,14),(154,225,13),(148,184,9)])
    branch([(164,257,11),(179,229,8),(207,218,5),(230,181,2)])
    branch([(160,245,9),(131,228,6),(108,221,4),(80,191,1)])
    branch([(141,229,4),(130,192,1)])
    branch([(195,221,4),(198,198,1)])
    branch([(177,228,5),(179,198,2)])
    for a,b in [(121,305),(197,302),(133,314),(176,316),(153,310)]:
        branch([(161,273,11),((a+160)//2,299,7),(a,b,1)])
    for i in range(21):
        x=rand(151,174)
        y=rand(244,281)
        d.line([(x,y),(x+3,y+10),(x+1,y+rand(14,24))],choice(wood[1:5]),rand(1,2))
def crown(x,y,r,p,light):
    # Leaf sprays are painted back to front along the lit slope.
    blob(x,y,r*4//5,r*3//5,p[0])
    clusters=[]
    for i in range(r*2):
        a=rand(0,628)/100
        u=rand(0,r*9//10)
        X=int(cos(a)*u)
        Y=int(sin(a)*u*.73)
        clusters.append((Y+.43*X+rand(-5,5),X,Y,rand(5,11)))
    for v,X,Y,s in sorted(clusters,reverse=True):
        k=max(0,min(6,round(light-v/r*3.5+rand(-1,1)*.7)))
        a,b=x+X,y+Y
        blob(a,b,s,s*2//3,p[max(0,k-1)])
        for i in range(17):
            u,w=rand(-s,s),rand(-s*2//3,s*2//3)
            c=p[min(8,max(0,k+int((-u*.5-w)/s*2)+choice([0,0,0,1])))]
            A,B=a+u,b+w
            h=rand(1,4)
            d.polygon([(A-h,B+1),(A-1,B-2),(A+h,B-2),(A+1,B+1),(A-2,B+2)],c)
for n,p,name in [(3,gold,'oak'),(12,green,'oak2')]:
    start(n)
    trunk()
    for x,y,r,k in [(0,148,61,1),(62,168,44,2),(-59,160,46,3),(30,115,51,3),(-40,114,43,4),(79,193,29,2),(-81,196,31,4),(8,182,46,2),(-37,194,29,3),(54,147,34,3),(-65,150,32,5),(-13,141,42,4),(3,96,40,5)]:
        crown(160+x+rand(-6,6),y+rand(-6,6),r,p,k)
    save(name,14)
start(7)
for x,y,r,k in [(177,172,13,2),(148,169,16,4),(161,159,15,4)]:
    crown(x,y,r,green,k)
save('bush',6)
start(22)
branch([(160,304,8),(160,117,3)])
for x in [142,178,157]:
    branch([(160,299,6),(x,316,1)])
for y in range(245,40,-16):
    r=y//4+4
    for i in range(13):
        x=(-1)**i*rand(r//2,r) if i<8 else rand(-r//2,r//2)
        h=rand(21,36)+abs(x)//4
        w=r//5+4
        a=160+x
        b=y+h
        k=(2 if x<0 else 1)+rand(0,1)
        d.polygon([(160,y-10),(a-w,b),(a,b-3),(a+w,b)],fir[0])
        for j in reversed(range(0,h,2)):
            X=160+x*j//h
            Y=y+j
            for sign in [-1,1]:
                u=X+sign*rand(w//3,w)
                v=Y+rand(3,13)
                c=fir[max(0,k+rand(-1,1)-(sign==1)+(j<h//2))]
                d.polygon([(X,Y-5),(u,v),(X,Y+4)],c)
                if sign<0 and rand(0,2)==0:
                    d.line((X,Y-4,u,v-3),fir[k+2])
save('pine',6)
start(15)
stone=palette('202532 323441 46505b 61696b 8e8c7a bfb089 e8ce94')
def boulder(x,y,s):
    for k,pts in [
        (0,[(-28,0),(-20,-22),(-8,-33),(10,-36),(25,-21),(31,0),(20,8),(-8,12),(-26,6)]),
        (2,[(-25,4),(-15,-16),(3,-18),(10,5),(-7,10)]),
        (3,[(-26,0),(-19,-21),(-8,-30),(-12,-11),(-22,4)]),
        (4,[(-19,-21),(-8,-32),(9,-34),(17,-23),(1,-15),(-13,-14)]),
        (5,[(-19,-21),(-8,-32),(9,-34),(2,-27),(-14,-20),(-25,-2)]),
        (6,[(-20,-19),(-8,-32),(4,-33),(-8,-29)]),
        (1,[(3,-14),(17,-23),(24,-18),(29,-1),(14,6)]),
        (3,[(7,-16),(18,-24),(22,-19),(12,-13)]),
        (1,[(-16,-12),(-7,-14),(-10,-5),(-10,-11)]),
        (0,[(17,-2),(23,-10),(22,-4)])]:
        d.polygon([(x+a*s,y+b*s) for a,b in pts],stone[k])
boulder(158,180,1)
boulder(140,187,.42)
boulder(186,188,.27)
save('rock',10)
start(3)
for x in [131,186,149,171]:
    branch([(160,174,11),(x,194,2)])
for y in range(187,157,-1):
    blob(160,y,20,10,wood[1])
for x in range(142,179,3):
    y=166-(x-160)**2//50
    d.line((x,y,x+rand(-3,3),y+rand(18,31)),wood[rand(2,5) if x<160 else rand(1,3)],rand(1,3))
for i,k in enumerate([1,6,5,4,5,5,4,5,4,3]):
    blob(160,158,21-2*i,10-i,wood[k])
d.line([(144,165),(153,159),(151,165)],wood[2])
save('stump',7)
for n in ['flowers','reeds']:
    start(44)
    for i in range(35):
        x=rand(140,180)
        y=rand(181,196)
        a=x+rand(-10,10)
        b=y-rand(6,20 if n=='flowers' else 40)
        d.polygon([(x-2,y),(a,b),(x+1,y)],green[rand(1,5)])
        d.line((x-2,y,a,b),green[rand(4,7)])
        if i%4: continue
        if n=='flowers':
            for u,v in [(-2,0),(2,0),(0,-2),(0,2)]:
                blob(a+u,b+v,1,1,'#fff6cb' if i%3 else gold[6])
            blob(a,b,1,1,gold[4])
        else:
            blob(a,b,2,6,wood[2])
            blob(a-1,b-2,1,4,wood[5])
    save(n,6)
