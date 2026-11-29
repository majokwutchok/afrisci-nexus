# Generates public/og-subscribe.png, the social share image for the newsletter subscribe link.
# Needs Pillow and the Inter TTFs (npm pack inter-font@3.19.0, extracted to /tmp/ogf).
from PIL import Image, ImageDraw, ImageFont
import math, random
W,H=1200,630
F="/tmp/ogf/package/ttf/"
def f(n,s): return ImageFont.truetype(F+n,s)
img=Image.new("RGB",(W,H),"#1E3A8A")
d=ImageDraw.Draw(img)
for y in range(H):
    t=y/H
    c=tuple(int(a+(b-a)*t) for a,b in zip((30,64,175),(23,37,84)))
    d.line([(0,y),(W,y)],fill=c)
random.seed(7)
pts=[(random.randint(840,1170),random.randint(40,590)) for _ in range(26)]
ov=Image.new("RGBA",(W,H),(0,0,0,0)); od=ImageDraw.Draw(ov)
for i,p in enumerate(pts):
    for q in pts[i+1:]:
        dist=math.dist(p,q)
        if dist<150: od.line([p,q],fill=(191,219,254,int(110*(1-dist/150))),width=2)
for p in pts:
    r=random.choice([3,4,5,7])
    col=(245,158,11,235) if random.random()<0.3 else (191,219,254,200)
    od.ellipse([p[0]-r,p[1]-r,p[0]+r,p[1]+r],fill=col)
img=Image.alpha_composite(img.convert("RGBA"),ov); d=ImageDraw.Draw(img)
d.rectangle([0,0,W,10],fill="#F59E0B")
x=72
cx,cy,R=x+20,100,20
star=[]
for i in range(8):
    a=math.pi/4*i-math.pi/2; rr=R if i%2==0 else R*0.32
    star.append((cx+rr*math.cos(a),cy+rr*math.sin(a)))
d.polygon(star,fill="#F59E0B")
d.text((x+54,70),"AfriSci",font=f("Inter-ExtraBold.ttf",46),fill="white")
w=d.textlength("AfriSci",font=f("Inter-ExtraBold.ttf",46))+54
d.text((x+w,70),"Nexus",font=f("Inter-ExtraBold.ttf",46),fill="#F59E0B")
d.text((x,170),"AFRISCI NEWSLETTER",font=f("Inter-Bold.ttf",24),fill="#BFDBFE")
d.text((x,210),"Africa's research,",font=f("Inter-ExtraBold.ttf",68),fill="white")
d.text((x,290),"in your inbox weekly.",font=f("Inter-ExtraBold.ttf",68),fill="white")
d.text((x,392),"New papers, AI and emerging research, calls for",font=f("Inter-Regular.ttf",28),fill="#DBEAFE")
d.text((x,430),"papers and publishing tips. Free, every Monday.",font=f("Inter-Regular.ttf",28),fill="#DBEAFE")
bx,by=x,500
txt="Subscribe free  →"
tf=f("Inter-Bold.ttf",30); tw=d.textlength(txt,font=tf)
d.rounded_rectangle([bx,by,bx+tw+64,by+68],radius=34,fill="#F59E0B")
d.text((bx+32,by+15),txt,font=tf,fill="#0F172A")
d.text((bx+tw+100,by+20),"afriscinexus.com",font=f("Inter-SemiBold.ttf",26),fill="#BFDBFE")
img.convert("RGB").quantize(colors=96,dither=Image.Dither.FLOYDSTEINBERG).save("public/og-subscribe.png",optimize=True)
