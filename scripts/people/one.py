import sys; sys.path.insert(0,'/private/tmp/claude-501/s/093607817109/scratchpad/sculpt')
import bpy,numpy as np; from clay import *
bpy.ops.wm.read_factory_settings(use_empty=True)
LOW='--low' in sys.argv; T=(lambda n:n) if LOW else (lambda n:n*8)
C=dict(skin=0xd9a07a,hair=0x4b342b,coat=0x634a37,fluff=0x9a7a5c,shirt=0x493c36,glove=0x4b3830,strap=0xa27a4a,bag=0xb0854e,trousers=0x50463f,turn=0x7c614c,boot=0x5c3e2f,sole=0x45301f,dark=0x15110f)
HY=1.035; HR=A([.240,.246,.232])
def zface(x,y,out=0.): # how far ahead the face is there
    v=1-(x/HR[0])**2-((y-HY)/HR[1])**2; return HR[2]*np.sqrt(np.maximum(v,.0))+out
# --- the head
h=Clay((-.34,.76,-.30),(.34,1.36,.36),.0045)
h.add(lambda P:ell(P,(0,HY,0),HR),.001)
for s in (1,-1):
    h.add(lambda P:ell(P,(s*.098,.915,.110),(.108,.098,.098)),.05)      # cheeks
    h.add(lambda P:ell(rot(P,(s*.245,.985,-.01),0,s*.45,0),(s*.252,.985,-.01),(.030,.060,.048)),.012)
    h.cut(lambda P:ell(P,(s*.279,.989,.014),(.016,.036,.028)),.012)
h.add(lambda P:ell(P,(0,.853,.115),(.10,.07,.09)),.05)                # chin
h.add(lambda P:cap(P,(0,1.03,.225),(0,.948,.262),.020,.036),.028)    # nose
for s in (1,-1): h.add(lambda P:ell(P,(s*.027,.937,.246),(.021,.019,.02)),.012)
def groove(pts,r,out=.0,k=.006):
    q=curve(pts,14); 
    for p in q: # onto the skin
        for _ in range(3):
            i=((p-h.lo)/h.v).astype(int); col=h.d[i[0],i[1],:]; zs=h.lo[2]+np.arange(h.n[2])*h.v; ins=np.where(col<0)[0]
            if len(ins): p[2]=zs[ins[-1]]+out
    e=np.sin(np.linspace(0,np.pi,14))*.75+.25; h.tube(q,r*e,k,cut=True)
groove([(-.056,.852,.2),(-.030,.868,.2),(0,.873,.2),(.030,.868,.2),(.056,.852,.2)],.0085,.002)
for s in (1,-1):
    groove([(s*.052,.955,.2),(s*.085,.940,.2),(s*.118,.952,.2)],.005,.002)
    groove([(s*.068,.930,.2),(s*.092,.912,.2),(s*.100,.892,.2)],.004,.0025)
    groove([(s*.012,1.08,.2),(s*.018,1.112,.2)],.005,.002)
groove([(-.10,1.135,.2),(-.03,1.150,.2),(.04,1.146,.2),(.1,1.130,.2)],.0045,.002)
h.push(lambda P:.0016*noise(P,60,7)+.0012*noise(P,140,8))
def skin(p,n):
    c=painted(p,C['skin'],.07,0x9c5f3e,.35)
    red=np.exp(-(((np.abs(p[:,0])-.125)/.06)**2+((p[:,1]-.92)/.05)**2))+.9*np.exp(-((p[:,0]/.035)**2+((p[:,1]-.945)/.04)**2))+.8*(np.abs(p[:,0])>.246)
    red=np.clip(red*(p[:,2]>-.05),0,1)[:,None]*.38; c=c*(1-red)+rgb(0xc9764f)*red
    sock=np.exp(-(((np.abs(p[:,0])-.088)/.045)**2+((p[:,1]-.975)/.035)**2))[:,None]*.28*(p[:,2:3]>.1); return c*(1-sock)+rgb(0x8f5a3e)*sock
done('head',h,skin,T(3400),'head')
def onskin(x,y):
    i=((A([x,y,0])-h.lo)/h.v).astype(int); col=h.d[i[0],i[1],:]; ins=np.where(col<0)[0]; return h.lo[2]+ins[-1]*h.v
# --- eyes and brows
e=Clay((-.16,.92,.1),(.16,1.08,.32),.003)
for s in (1,-1): e.add(lambda P:ell(rot(P,(s*.090,.985,onskin(s*.090,.985)),0,s*.3,0),(s*.090,.985,onskin(s*.090,.985)-.001),(.030,.036,.017)),.001)
done('eyes',e,lambda p,n:np.tile(rgb(C['dark']),(len(p),1)),T(360),'head')
b=Clay((-.24,1.0,.05),(.24,1.2,.36),.0035)
for s in (1,-1):
    q=curve([(s*.034,1.096,0),(s*.074,1.084,0),(s*.116,1.058,0),(s*.150,1.022,0)],10)
    for p in q: p[2]=onskin(p[0],p[1])+.004
    for o in (-.007,.0,.007):
        w=q.copy(); w[:,1]+=o*np.sin(np.linspace(.5,2.8,10)); b.tube(w,.0128*(np.sin(np.linspace(.55,2.75,10))**.5),.004)
b.push(lambda P:.002*noise((P[0]*.5,P[1]*2,P[2]),90,3))
done('brows',b,lambda p,n:painted(p,0x4a3126,.2),T(520),'head')
# --- hair: a cap, and locks that go out from the parting
c=Clay((-.42,.80,-.42),(.42,1.48,.36),.0042)
SK=A([.252,.262,.250]); HC=A([0,HY+.012,-.012])
def caph(P):
    d=ell(P,HC,SK*1.02); front=P[2]-(.050+.62*np.maximum(P[1]-1.10,-.4)); # the hairline
    low=np.where(P[2]<-.02,.870,.935)-P[1]+.5*np.maximum(P[2]+.02,0)
    return smax(smax(d,front,.03),low,.03)
c.add(caph,.001)
rng=np.random.default_rng(4)
PART=A([.055,.86,.42]); PART/=np.linalg.norm(PART)
def lock(dirn,far,lift,flick,wide,turn=0.,start=0.,n=9):
    high=rng.uniform(0,.085); wave=rng.uniform(.06,.20); ph=rng.uniform(0,6)
    """From the parting over the head that way, so far round, and out at its end."""
    up=PART; d=A(dirn,float); d-=up*(d@up); d/=np.linalg.norm(d); side=np.cross(up,d)
    path=[]
    for t in np.linspace(start,1,n):
        a=t*far; tw=turn*t+wave*np.sin(t*5.2+ph)*t; dd=d*np.cos(tw)+side*np.sin(tw)
        v=up*np.cos(a)+dd*np.sin(a); out=1.02+high*min(1,t*4)+lift*np.sin(np.pi*min(1,t*1.05))+flick*max(0,t-.72)**2*9
        path.append(HC+SK*v*out)
    path=A(path); tan=np.gradient(path,axis=0); tan/=np.linalg.norm(tan,axis=1,keepdims=True)
    nor=(path-HC); nor/=np.linalg.norm(nor,axis=1,keepdims=True); lat=np.cross(tan,nor)
    ts=np.linspace(0,1,n); prof=(np.minimum(1,.45+ts*2.2)*np.clip((1-ts)*2.6,.10,1)**.75)
    rr=np.maximum(wide*.92*prof,.004); m=.06; sl=c.local(path.min(0)-m,path.max(0)+m); whole=c.d; mine=np.full(whole[sl].shape,1.,np.float32)
    # by itself first, with combed lines, and only then beside the others
    keep=(c.lo,c.n,c.P,c.d); o0=A([x.start for x in sl]); c.lo=c.lo+o0*c.v; c.n=A(mine.shape); c.P=[v[sl] for v in c.P]; c.d=mine
    c.tube(path,rr,.004)
    for o in (-.62,-.05,.52): c.tube(path+lat*(o*rr)[:,None]+nor*(1.02*np.sqrt(1-o*o)*rr)[:,None],np.maximum(.17*rr,.001),.004,cut=True)
    f=c.d; c.lo,c.n,c.P,c.d=keep; c.d[sl]=smin(c.d[sl],f,.0015)
# round the head in layers, the lowest first, each lock a little apart from the next
FAR=lambda ahead:np.interp(ahead,[-1,-.5,0,.6],[2.50,2.25,1.72,1.2])
for ring,(share,lift,many,wide,fl) in enumerate([(1.0,.02,12,.050,.20),(.90,.05,10,.050,.28),(.68,.09,8,.052,.34),(.46,.11,6,.052,.30)]):
    for i in range(many):
        a=2*np.pi*(i+.5*(ring%2)+rng.uniform(-.22,.22))/many; d=A([np.sin(a),0,np.cos(a)]); ahead=np.cos(a)
        if ahead>.55: continue
        lock(d,FAR(ahead)*share*rng.uniform(.93,1.06),lift*rng.uniform(.75,1.35),fl*rng.uniform(.5,1.5),wide*rng.uniform(.85,1.12),rng.uniform(-.35,.35),0,11)
# the fringe: swept over the brow to their right, and short to the left
for d,far,lift,fl,w,tu in [((-1,0,.25),1.45,.09,.28,.040,-.15),((-1,0,.50),1.22,.11,.24,.040,-.25),((-.9,0,.7),1.05,.13,.16,.040,-.35),((-.7,0,.9),.92,.15,.10,.038,-.55),((-.45,0,1),.98,.13,.10,.036,-.95),((-.1,0,1),.90,.13,.08,.032,-1.25),
    ((1,0,.15),1.45,.09,.32,.040,.1),((1,0,.45),1.20,.11,.28,.040,.25),((.8,0,.75),.98,.13,.18,.040,.45),((.5,0,.95),.86,.12,.14,.036,.75),((.15,0,1),.62,.12,.10,.028,.9)]:
    lock(A(d),far,lift,fl,w,tu)
c.push(lambda P:.0012*noise(P,110,5))
def hair(p,n):
    c0=painted(p,C['hair'],.16); far=np.linalg.norm((p-HC)/SK,axis=1); deep=np.clip((far-1.03)/.16,0,1)[:,None]
    return c0*(.80+.42*deep)+rgb(0x7a5a44)*.10*deep
done('hair',c,hair,T(8200),'head')
# --- what is under the coat
def prof(y,ys,vs): return np.interp(y,ys,vs)
def body(P,rx,rz,cz=0.):
    r=L(P[0]/rx,(P[2]-cz)/rz); return (r-1)*np.minimum(rx,rz)*.93
YS=[.26,.32,.45,.58,.68,.74,.785,.82]
RX=[.240,.232,.208,.184,.160,.128,.080,.05]; RZ=[.198,.192,.176,.160,.142,.116,.078,.05]
def coatr(y): return prof(y,YS,RX),prof(y,YS,RZ)
s0=Clay((-.25,.28,-.22),(.22,.84,.24),.0045)
s0.add(lambda P:smax(smax(body(P,*[v-.026 for v in coatr(P[1])]),.29-P[1],.01),P[1]-.78,.02),.001)
ringy=lambda P,y,R,r:L(L(P[0]/1.0,P[2]*1.05-.004)-R,(P[1]-y))-r
s0.add(lambda P:ringy(P,.782,.082,.030)-.004*np.cos(np.arctan2(P[0],P[2])*26),.008)
s0.add(lambda P:ringy(P,.812,.088,.024)-.004*np.cos(np.arctan2(P[0],P[2])*26),.006)
s0.push(lambda P:.0022*wool(P)+.002*np.cos(P[0]*150)*(P[1]<.74))
done('shirt',s0,lambda p,n:painted(p,C['shirt'],.2,0x7d6a5c,.35),T(1300),'body')
# --- the coat, open in front
k=Clay((-.30,.22,-.26),(.30,.84,.29),.0042)
def folds(P):
    a=np.arctan2(P[0],P[2]); low=np.clip((.60-P[1])/.34,0,1)
    return low*(.010*np.cos(a*7+1.1+2*P[1])+.006*np.cos(a*13+.5))+.006*np.sin(P[1]*46+3*np.sin(a*2))*np.exp(-((P[1]-.5)/.11)**2)+.004*noise(P,16,9)
def rad(P):
    rx,rz=coatr(P[1]); return rx,rz
def outer(P,o=0.): 
    rx,rz=rad(P); return body(P,rx+o,rz+o)-folds(P)
gap=lambda y:np.interp(y,[.25,.4,.56,.70,.80],[.040,.026,.022,.062,.075])
def coat(P):
    d=outer(P); d=smax(d,-outer(P,-.028),.004); d=smax(d,.258-P[1]+.006*np.cos(np.arctan2(P[0],P[2])*7),.014); d=smax(d,P[1]-.785,.012)
    return smax(d,np.where(P[2]>0,gap(P[1])-np.abs(P[0]),-1.),.010)
k.add(coat,.001)
def patch(P,cx,cy,hw,hh,t,out,tilt=0.,r=.012):
    """A flat piece sewn on the coat, round it."""
    rx,rz=rad(P); a=np.arctan2(P[0]/rx,P[2]/rz); u=a*(rx+rz)/2-cx; v=P[1]-cy; ca,sa=np.cos(tilt),np.sin(tilt); u,v=ca*u+sa*v,-sa*u+ca*v
    qx,qy=np.abs(u)-hw+r,np.abs(v)-hh+r; e=L(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
    return smax(e,np.abs(outer(P)-out)-t,.007)
for s in (1,-1):
    k.add(lambda P:patch(P,s*.112,.365,.050,.050,.010,.006),.004)
    k.add(lambda P:patch(P,s*.112,.408,.055,.018,.011,.013,s*.05),.003)
    # what is turned back at the neck, in two parts
    def lap(P):
        rx,rz=rad(P); a=np.arctan2(P[0]/rx,P[2]/rz)*(rx+rz)/2*s; y=P[1]
        inner=gap(y)*1.02; w=np.interp(y,[.55,.60,.70,.745],[.0,.018,.060,.050]); e=smax(np.abs(a-inner-w/2)-w/2,np.abs(y-.655)-.095,.008)
        return smax(e,np.abs(outer(P)-.012)-.010,.008)
    k.add(lap,.003)
def collar(P):
    a=np.arctan2(P[0],P[2]); y0=.768-.030*np.clip(np.cos(a),0,1); R=np.interp(P[1],[.70,.75,.80],[.158,.132,.108])
    d=np.abs(L(P[0]/1.05,P[2]+.004)-R)-.013; d=smax(d,np.abs(P[1]-y0)-.040,.014); return smax(d,np.where(P[2]>0,.058-np.abs(P[0]),-1.),.012)
k.add(collar,.006)
# seams, the hem, and where it is done up
for y,dp in ((.290,.004),): k.push(lambda P:-dp*np.exp(-((P[1]-y)/.0042)**2))
k.push(lambda P:-.004*np.exp(-((np.abs(P[0])-gap(P[1])-.030)/.0042)**2)*(P[2]>0)*(P[1]<.57))
k.push(lambda P:.0034*wool(P,.8))
def coated(p,n):
    c0=painted(p,C['coat'],.13,C['fluff'],.30); P=[p[:,0],p[:,1],p[:,2]]
    hem=np.clip(1-np.abs(p[:,1]-.27)/.02,0,1)[:,None]*.25; return c0*(1-hem)+rgb(C['fluff'])*hem
done('coat',k,coated,T(5200),'coat')
bt=Clay((-.12,.28,.08),(.12,.62,.26),.003)
for y in (.34,.44,.54):
    x=.052; rx,rz=coatr(y); z=rz*np.sqrt(1-(x/rx)**2)+.008
    bt.add(lambda P:smax(L(P[0]-x,P[1]-y)-.0135,np.abs(P[2]-z)-.007,.006),.001).cut(lambda P:L(P[0]-x,P[1]-y,P[2]-z-.010)-.007,.003)
done('buttons',bt,lambda p,n:painted(p,0x3d2a20,.12),T(260),'coat')
# --- arms
for s,side in ((1,'left'),(-1,'right')):
    a=Clay((min(s*.02,s*.36),.24,-.12),(max(s*.02,s*.36),.81,.15),.0042)
    a.tube(curve([(s*.085,.722,-.004),(s*.166,.655,-.004),(s*.216,.53,-.010),(s*.236,.42,.004)],9),np.interp(np.linspace(0,1,9),[0,.25,.6,1],[.058,.078,.080,.074]),.012)
    a.push(lambda P:.0055*np.sin((P[1]+.55*s*P[0]+.45*P[2]+.02*noise(P,9,2))*92)*np.exp(-((P[1]-.53)/.075)**2)+.005*np.sin((P[1]-.3*P[2])*80)*np.exp(-((P[1]-.45)/.04)**2)+.004*noise(P,18,4))
    a.cut(lambda P:P[1]-.0-.395,.004)
    a.add(lambda P:smax(np.abs(L(P[0]-s*.237,P[2]-.004)-.066)-.026,np.abs(P[1]-.420)-.036,.022),.004)
    a.push(lambda P:.0036*wool(P,.8))
    def sleeve(p,n):
        c0=painted(p,C['coat'],.13,C['fluff'],.30); cu=np.clip((.455-p[:,1])/.012,0,1)[:,None]*.38; return c0*(1-cu)+rgb(C['fluff'])*cu
    done(side+'Sleeve',a,sleeve,T(1500),side+'Arm')
    m=Clay((min(s*.12,s*.33),.24,-.09),(max(s*.12,s*.33),.43,.12),.0035)
    m.add(lambda P:ell(P,(s*.238,.335,.004),(.050,.068,.058)),.001).add(lambda P:cap(P,(s*.238,.40,.002),(s*.238,.36,.002),.044,.046),.02)
    m.add(lambda P:cap(P,(s*.206,.365,.030),(s*.194,.322,.052),.018,.019),.012)
    for dz in (-.018,.008,.032): m.cut(lambda P:cap(P,(s*.284,.33,dz),(s*.256,.272,dz),.0045,.0045),.01)
    m.push(lambda P:.0022*wool(P)); done(side+'Glove',m,lambda p,n:painted(p,C['glove'],.16,0x7a6353,.3),T(520),side+'Arm')
    # --- legs
    x=s*.090
    l=Clay((x-.10,.12,-.10),(x+.10,.40,.11),.0042)
    l.add(lambda P:cap(P,(s*.07,.37,0),(x,.17,0),.070,.064),.001).push(lambda P:.006*np.sin((P[1]+.2*P[0])*88)+.003*noise(P,20,3))
    l.cut(lambda P:P[1]-.0-.165,.004); l.add(lambda P:smax(np.abs(L(P[0]-x,P[2])-.060)-.027,np.abs(P[1]-.192)-.031,.022),.004).push(lambda P:.0038*wool(P))
    def leg(p,n):
        c0=painted(p,C['trousers'],.16,0x7d6b5e,.4); cu=np.clip((.222-p[:,1])/.01,0,1)[:,None]; return c0*(1-cu)+painted(p,C['turn'],.18,C['fluff'],.5)*cu
    done(side+'Leg',l,leg,T(800),side+'Leg')
    f=Clay((x-.11,-.01,-.12),(x+.11,.22,.20),.004)
    f.add(lambda P:cap(P,(x,.20,-.006),(x,.09,-.01),.060,.066),.001).add(lambda P:ell(P,(x+s*.004,.066,.072),(.083,.072,.102)),.03).add(lambda P:ell(P,(x,.055,-.02),(.070,.06,.075)),.02)
    f.push(lambda P:.004*np.sin(P[1]*95+1)*np.exp(-((P[1]-.13)/.03)**2)); f.push(lambda P:-.0045*np.exp(-((L(P[0]-x,(P[2]-.072)*.9)-.066)/.005)**2)*(P[1]>.075))
    f.cut(lambda P:P[1]-.030,.004)
    def sole(P):
        q=smin(L((P[0]-x-s*.004)/1.0,(P[2]-.070)/1.2)-.083,L(P[0]-x,P[2]+.022)-.074,.03); return smax(q,np.abs(P[1]-.021)-.019,.008)
    f.add(sole,.002)
    for i,(y,z) in enumerate(((.108,.082),(.130,.066),(.153,.060))):
        f.tube(A([(x-.030,y,z-.004),(x,y+.010,z+.010),(x+.030,y-.003,z-.004)]),[.0055]*3,.002); f.tube(A([(x+.030,y+.003,z-.004),(x,y+.008,z+.010),(x-.030,y+.008,z-.004)]),[.005]*3,.002)
    f.push(lambda P:.0018*noise(P,70,2))
    def boot(p,n):
        c0=painted(p,C['boot'],.15,0x8a6244,.3); so=(p[:,1]<.041)[:,None]; c0=np.where(so,painted(p,C['sole'],.12),c0)
        w=np.clip((p[:,1]-.05)/.05,0,1)[:,None]*np.clip((p[:,2:3]-.06)/.1,0,1)*.2; return c0*(1-w)+rgb(0x9a6c48)*w
    done(side+'Boot',f,boot,T(1000),side+'Foot')
# --- the satchel, and its strap over their right shoulder
g=Clay((-.26,.22,-.24),(.28,.86,.33),.0042)
def onb(a,y,o):
    rx,rz=coatr(y); return A([np.sin(a)*(rx+o),y,np.cos(a)*(rz+o)])
fr=[onb(a,y,o) for a,y,o in ((-1.15,.775,.030),(-.85,.742,.034),(-.52,.66,.030),(-.15,.57,.024),(.20,.49,.026),(.40,.435,.048))]
bk=[onb(a,y,o) for a,y,o in ((-1.15,.775,.030),(-1.9,.752,.034),(-2.5,.67,.026),(-3.1,.57,.024),(-3.8,.49,.030),(-4.45,.44,.060),(-5.25,.425,.058))]
for pts in (fr,bk):
    q=curve(pts,26); t=np.gradient(q,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); nn=q*A([1,0,1.]); nn/=np.linalg.norm(nn,axis=1,keepdims=True); la=np.cross(t,nn)
    for o in np.linspace(-.0135,.0135,5): g.tube(q+la*o,[.0068]*26,.003)
BC=A([.150,.335,.226]); TU=(0,.52,0); Rq=lambda P:rot(P,BC,-.06,.62,-.05)
at=lambda x,y,z:(BC[0]+x,BC[1]+y,BC[2]+z)
g.add(lambda P:box(Rq(P),at(0,0,0),(.088,.084,.040),.030),.003)
g.add(lambda P:box(Rq(P),at(0,.036,.016),(.093,.052,.035),.018),.0015)
g.push(lambda P:-.0035*np.exp(-((np.abs(box(Rq(P),at(0,.036,.016),(.084,.043,.05),.012)))/.003)**2)*(Rq(P)[2]>BC[2]+.03))
g.add(lambda P:box(Rq(P),at(0,-.004,.047),(.013,.030,.006),.004),.001).add(lambda P:box(Rq(P),at(0,-.012,.050),(.021,.015,.007),.004),.001).cut(lambda P:box(Rq(P),at(0,-.012,.058),(.011,.007,.006),.002),.002)
for x in (-.078,.078): g.add(lambda P:smax(np.abs(L(Rq(P)[0]-BC[0]-x,Rq(P)[1]-BC[1]-.092)-.013)-.0045,np.abs(Rq(P)[2]-BC[2])-.006,.003),.001)
g.push(lambda P:.0016*noise(P,65,6)+.001*noise(P,150,7))
def sat(p,n):
    c0=painted(p,C['bag'],.12,0x7a5426,.35); q=Rq([p[:,0],p[:,1],p[:,2]]); bu=((np.abs(q[0]-BC[0])<.024)&(q[1]-BC[1]<.02)&(q[1]-BC[1]>-.034)&(q[2]-BC[2]>.044))[:,None]
    st=(box(Rq([p[:,0],p[:,1],p[:,2]]),at(0,0,0),(.1,.08,.055),.01)>0)[:,None]; c0=np.where(st,painted(p,C['strap'],.12,0x6f4d24,.3),c0); return np.where(bu,painted(p,0x6b4a2c,.1),c0)
done('satchel',g,sat,T(2200),'satchel')
print('ALL',sum(len(o.data.polygons) for o in PARTS))
exec(open('/private/tmp/claude-501/s/093607817109/scratchpad/sculpt/out.py').read()) if LOW else None
exec(open('/private/tmp/claude-501/s/093607817109/scratchpad/sculpt/shot.py').read())
