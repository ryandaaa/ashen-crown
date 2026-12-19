from PIL import Image, ImageDraw
from random import randint as rand, seed, choice
from pathlib import Path
from math import sin, cos

out = Path(__file__).resolve().parents[1]/'public/art'
out.mkdir(exist_ok=True,parents=True)
def palette(s):
    return ['#'+v for v in s.split()]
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

wood=palette('100f26 201b3c 322952 514066 66517f 8375a9 b7a7e2')
sea=palette('0c1735 102848 123e55 125765 167877 1ca58d 42c69e 86efd2 d5fff2')
iris=palette('110f30 1b1a49 272769 37398c 4d50ac 6b6bc7 968be9 bba7ff dfdcff')

def tendril(x,y,h,k):
    for j in range(0,h,3):
        a=x+int(3*sin(j*.08+x))
        b=y+j
        d.line((a,b,a,b+4),sea[k])
        w=choice([-1,1])*rand(2,5)
        c=sea[max(0,k+rand(-1,2))]
        d.polygon([(a,b),(a+w,b+3),(a+w,b+rand(6,13)),(a,b+5)],c)

def moss(x,y,w):
    for a in range(x-w,x+w,3):
        b=y+rand(-2,2)
        blob(a,b,4,rand(3,6),sea[2])
        blob(a,b-2,4,2,sea[rand(3,5)])
        if rand(0,3)==0:
            tendril(a,b,rand(4,18),3)

def ancient(r):
    branch([(157,300,r+6),(145,255,r),(164,216,r-3),(162,144,14),(146,93,7)])
    branch([(158,231,14),(134,206,12),(92,193,8),(64,139,3)])
    branch([(153,240,15),(184,209,13),(231,194,8),(260,140,4)])
    branch([(202,200,8),(214,172,4),(207,142,1)])
    branch([(122,201,8),(109,151,3)])
    for x,y in [(95,311),(221,310),(117,324),(199,329),(150,334)]:
        branch([(153,260,15),(159+(x-160)//4,286,13),((160+x)//2,307,9),(x,y,1)])
    for i in range(34):
        x=rand(-r+5,r-4)
        y=rand(231,278)
        points=[(int(155+x+9*cos(b*.055)),b) for b in range(y,y+rand(10,40))]
        d.line(points,choice(wood[1:5]),rand(1,3))
    for j,k in enumerate([3,5,1,0]):
        blob(156,250,11-j*2,19-j*3,wood[k])
    for x,y,w in [(154,233,9),(111,191,16),(214,193,13),(140,280,9),(123,305,12),(184,304,9)]:
        moss(x,y,w)

start(133)
ancient(27)
for i in range(25):
    x,y=rand(148,174),rand(140,180)
    d.line([(x,y),(x+2,y+9),(x,y+rand(11,23))],choice(wood[1:5]),2)
moss(161,170,12)
for x,y,r,k in [(158,116,70,1),(85,115,47,2),(225,115,52,2),(58,156,28,3),(252,148,33,2),(126,151,38,3),(218,91,39,3),(86,102,37,4),(167,119,37,3),(184,75,46,4),(118,79,37,5),(145,48,37,5)]:
    crown(x,y,r,iris,k)
save('elder',22)

start(77)
for x in range(58,263,5):
    tendril(x,125,rand(65,142),1)
ancient(18)
for x,y,r,k in [(158,115,70,1),(86,127,53,2),(230,132,49,2),(59,145,26,4),(259,138,28,3),(103,129,35,4),(212,119,38,3),(157,129,36,3),(99,94,37,4),(196,88,46,4),(143,67,49,5)]:
    for a in range(x-r,x+r,4):
        h=rand(36,99)+(38 if abs(a-160)>74 else 0)
        tendril(a,y,h,max(1,k+rand(-2,0)))
    crown(x,y,r,sea,k)
for i in range(39):
    x=160+choice([-1,1])*rand(46,121)
    y=rand(132,275)
    blob(x,y,2,2,'#65dda6')
    blob(x,y,1,1,'#ffffae')
save('willow',22)

start(8)
for dx,h in [(19,42),(-18,37),(-6,49),(37,25),(-39,23),(23,20),(-15,19)]:
    for j in range(21):
        t=j/20
        x=160+int(t*dx)
        y=180-int(h*(2.5*t-1.7*t*t))
        for s in [-1,1]:
            w=int(s*6*sin(t*3.14))
            a=x+w+dx//6
            b=y-5+w*dx//34
            d.polygon([(x,y),(a,b),(x+w//2,y+2),(x,y+3)],sea[2+j//6])
            d.line((x,y,a,b),sea[4+j//6])
save('fern',4)

start(29)
for x,y,r in [(163,169,13),(142,181,8),(176,189,10),(153,191,6)]:
    for i in range(2*r):
        a=x+int(3*sin(i*.21))
        blob(a,y+i,r//3,2,iris[3])
        blob(a-1,y+i,r//5,1,sea[7-i//6])
    blob(x,y,r,4,sea[7])
    for j in range(r):
        w=int((r*r-j*j)**.5)
        d.line((x-w,y-j,x+w,y-j),sea[3+4*j//r])
        d.line((x-w,y-j,x-w+2,y-j),sea[8])
    for i in range(4):
        blob(x+rand(-r//2,r//2),y-rand(1,r//2),1,1,sea[8])
save('cap',5)

start(19)
for i in range(20):
    a=rand(141,179)
    x=a+rand(-10,10)
    y=rand(150,180)
    d.line((a,187,x,y),sea[4],2)
    d.polygon([(a,187),(x+8,y+4),(x,y+9)],sea[5])
    if i%2:
        for j in range(5):
            u,v=int(4*cos(j*1.257)),int(4*sin(j*1.257))
            blob(x+u,y+v,2,2,choice(['#b273ef','#dc99fc','#9371e5']))
        blob(x,y,2,2,'#fff3ca')
save('thorn',4)
