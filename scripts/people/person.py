"""One of the people of the diner, of clay and wool.

    blender -b --python scripts/people/person.py -- walker [--write] [--shots <folder>]

--write puts them where the game takes them from, --shots takes pictures. Who there is, is in who.py.
"""
import sys,os; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import bpy,numpy as np; from clay import *; from who import WHO
bpy.ops.wm.read_factory_settings(use_empty=True)
ARGS=sys.argv[sys.argv.index('--')+1:]; NAME=ARGS[0]; ONE=WHO[NAME]
C=ONE['colours']; HAS=lambda what:what in ONE['has']; T=lambda n:int(n*.62)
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
    if not HAS('young'): groove([(s*.068,.930,.2),(s*.092,.912,.2),(s*.100,.892,.2)],.004,.0025)
    groove([(s*.012,1.08,.2),(s*.018,1.112,.2)],.005,.002)
if HAS('old'):
    for y in (1.105,1.170,1.200): groove([(-.10,y-.012,.2),(-.03,y,.2),(.04,y-.002,.2),(.1,y-.014,.2)],.0065,.002)
    for s in (1,-1): groove([(s*.050,.935,.2),(s*.072,.905,.2),(s*.074,.872,.2)],.007,.002)
if not HAS('young'): groove([(-.10,1.135,.2),(-.03,1.150,.2),(.04,1.146,.2),(.1,1.130,.2)],.0045,.002)
h.push(lambda P:.0016*noise(P,60,7)+.0012*noise(P,140,8))
def skin(p,n):
    c=painted(p,C['skin'],.07,0x9c5f3e,.35)
    red=np.exp(-(((np.abs(p[:,0])-.125)/.06)**2+((p[:,1]-.92)/.05)**2))+.9*np.exp(-((p[:,0]/.035)**2+((p[:,1]-.945)/.04)**2))+.8*(np.abs(p[:,0])>.246)
    red=np.clip(red*(p[:,2]>-.05),0,1)[:,None]*.38; c=c*(1-red)+rgb(0xc9764f)*red
    sock=np.exp(-(((np.abs(p[:,0])-.088)/.045)**2+((p[:,1]-.975)/.035)**2))[:,None]*.28*(p[:,2:3]>.1); return c*(1-sock)+rgb(0x8f5a3e)*sock
done('head',h,skin,T(3600),'head')
def onskin(x,y):
    i=((A([x,y,0])-h.lo)/h.v).astype(int); col=h.d[i[0],i[1],:]; ins=np.where(col<0)[0]; return h.lo[2]+ins[-1]*h.v
# --- eyes and brows, each by itself, as they move
for s,side in ((1,'left'),(-1,'right')):
    e=Clay((s*.09-.06,.92,.1),(s*.09+.06,1.05,.32),.003); at=(s*.090,.985,onskin(s*.090,.985)); EYES=at
    e.add(lambda P:ell(rot(P,at,0,s*.3,0),(at[0],at[1],at[2]-.001),A([.030,.036,.017])*ONE.get('eyes',1)),.001)
    done(side+'Eye',e,lambda p,n:np.tile(rgb(C['dark']),(len(p),1)),T(200),side+'Eye')
    b=Clay((s*.10-.12,1.0,.05),(s*.10+.12,1.2,.36),.0035)
    q=curve([(s*.034,1.096,0),(s*.074,1.084,0),(s*.116,1.058,0),(s*.150,1.022,0)],10)
    for p in q: p[2]=onskin(p[0],p[1])+.004
    for o in (-.007,.0,.007):
        w=q.copy(); w[:,1]+=o*np.sin(np.linspace(.5,2.8,10)); b.tube(w,ONE.get('brows',1)*.0128*(np.sin(np.linspace(.55,2.75,10))**.5),.004)
    b.push(lambda P:.002*noise((P[0]*.5,P[1]*2,P[2]),90,3))
    done(side+'Brow',b,lambda p,n:painted(p,C['brow'],.2),T(320),side+'Brow')
if HAS('moustache'):
    b=Clay((-.13,.84,.12),(.13,.96,.36),.0035)
    for s in (1,-1):
        q=curve([(s*.004,.920,0),(s*.034,.913,0),(s*.066,.893,0),(s*.088,.868,0)],10)
        for p in q: p[2]=onskin(p[0],min(p[1],.905))+.008
        for o in (-.010,.0,.010):
            w=q.copy(); w[:,1]+=o*np.sin(np.linspace(.6,3,10)); b.tube(w,.0165*(np.sin(np.linspace(.9,2.95,10))**.6),.004)
        for o in (-.008,.006): b.tube(q+A([0,o,.0165]),[.003]*10,.003,cut=True)
    done('moustache',b,lambda p,n:painted(p,C['hair'],.2,C['shine'],.3),T(520),'head')
# --- hair: a cap, and locks that go out from the parting
c=Clay((-.42,.80,-.42),(.42,1.48,.36),.0042)
SK=A([.252,.262,.250]); HC=A([0,HY+.012,-.012])
HAIR=ONE['hair']; BACK=ONE.get('hairline',0.)
def caph(P):
    d=ell(P,HC,SK*(1.05 if HAIR in ('swept','long','bun') else 1.02)); front=P[2]-(.050-BACK+.62*np.maximum(P[1]-1.10,-.4)); # the hairline
    low=np.where(P[2]<-.02,.870,.935)-P[1]+.5*np.maximum(P[2]+.02,0)
    return smax(smax(d,front,.03),low,.03)
c.add(caph,.001)
rng=np.random.default_rng(ONE.get('seed',4)); M=ONE.get('parting',1)
PART=A(dict(bun=[-.34,.74,-.62]).get(HAIR,[M*.075,.90,.36])); PART/=np.linalg.norm(PART)
def lock(dirn,far,lift,flick,wide,turn=0.,start=0.,n=11,high=None):
    """From the parting over the head that way, so far round, and out at its end."""
    high=rng.uniform(.03,.09) if high is None else high; wave=rng.uniform(.05,.24); ph=rng.uniform(0,6)
    up=PART; d=A(dirn,float); d-=up*(d@up); d/=np.linalg.norm(d); side=np.cross(up,d)
    path=[]
    for t in np.linspace(start,1,n):
        a=t*far; tw=turn*t+wave*np.sin(t*5.2+ph)*t; dd=d*np.cos(tw)+side*np.sin(tw)
        v=up*np.cos(a)+dd*np.sin(a); out=1.02+high*min(1,t*4)+lift*np.sin(np.pi*min(1,t*1.05))+flick*max(0,t-.72)**2*9
        path.append(HC+SK*v*out)
    path=A(path); tan=np.gradient(path,axis=0); tan/=np.linalg.norm(tan,axis=1,keepdims=True)
    nor=(path-HC); nor/=np.linalg.norm(nor,axis=1,keepdims=True); lat=np.cross(tan,nor)
    ts=np.linspace(0,1,n); prof=(np.minimum(1,.55+ts*1.8)*np.clip((1-ts)*2.3,.10,1)**.7)
    rr=np.maximum(wide*prof,.006); m=.06; sl=c.local(path.min(0)-m,path.max(0)+m); whole=c.d; mine=np.full(whole[sl].shape,1.,np.float32)
    # by itself first, with combed lines, and only then beside the others
    keep=(c.lo,c.n,c.P,c.d); o0=A([x.start for x in sl]); c.lo=c.lo+o0*c.v; c.n=A(mine.shape); c.P=[v[sl] for v in c.P]; c.d=mine
    c.tube(path,rr,.004)
    for o in (-.42,.36): c.tube((path+lat*(o*rr)[:,None]+nor*(1.05*np.sqrt(1-o*o)*rr)[:,None])[2:],np.maximum(.17*rr,.001)[2:],.007,cut=True)
    f=c.d; c.lo,c.n,c.P,c.d=keep; c.d[sl]=smin(c.d[sl],f,.003)
FAR=lambda ahead:np.interp(ahead,[-1,-.5,0,.6],[2.45,2.20,1.72,1.2])
def around(rings,free=.55,longer=0.):
    """Round the head in layers, the lowest first, each lock a little apart from the next."""
    for ring,(share,lift,many,wide,fl) in enumerate(rings):
        for i in range(many):
            a=2*np.pi*(i+.5*(ring%2)+rng.uniform(-.12,.12))/many; d=A([np.sin(a),0,np.cos(a)]); ahead=np.cos(a)
            if ahead>free: continue
            lock(d,(FAR(ahead)+longer)*share*rng.uniform(.95,1.05),lift*rng.uniform(.8,1.25),fl*rng.uniform(.6,1.4),wide*rng.uniform(.9,1.12),rng.uniform(-.4,.4))
if HAIR in ('swept','long'):
    more=.30 if HAIR=='long' else 0.
    around([(1.0,.03,11,.064,.22),(.84,.08,9,.064,.32),(.60,.13,6,.066,.34)],longer=more)
    # the fringe: swept over the brow to one side, and short to the other
    for d,far,lift,fl,w,tu in [((-1,0,.20),1.55+more,.10,.34,.056,-.10),((-1,0,.55),1.25+more/2,.13,.24,.056,-.30),((-.8,0,.8),1.05,.15,.14,.052,-.50),((-.5,0,1),.98,.15,.08,.046,-.95),
        ((1,0,.10),1.50+more,.10,.36,.054,.1),((1,0,.50),1.16+more/2,.13,.28,.052,.35),((.6,0,.9),.86,.13,.16,.044,.75)]:
        lock(A(d)*A([M,1,1]),far,lift,fl,w,tu*M,high=.05)
if HAIR=='bun':
    for i in range(15): # all combed to the bun
        a=2*np.pi*(i+rng.uniform(-.15,.15))/15; up=PART; e1=np.cross(up,A([1.,0,0])); e1/=np.linalg.norm(e1); e2=np.cross(up,e1); d=e1*np.cos(a)+e2*np.sin(a)
        # as far as to where it begins to grow
        for far in np.arange(.5,2.6,.05):
            p=HC+SK*(up*np.cos(far)+d*np.sin(far)); front=p[2]-(.075+.62*max(p[1]-1.10,-.4)); low=(.900 if p[2]<-.02 else .955)-p[1]
            if front>0 or low>0: break
        lock(d,far,.03,-.03,.052,rng.uniform(-.12,.12),high=.03)
    # a parting that falls to both sides over the brow, and what got loose before the ears
    keep=PART; PART=A([.075,.86,.50]); PART/=np.linalg.norm(PART)
    for d,far,lift,fl,w,tu in [((-1,0,.35),1.42,.05,.06,.046,-.20),((-1,0,.75),1.18,.07,.05,.044,-.40),((-.6,0,1),.92,.08,.04,.038,-.80),((1,0,.35),1.34,.05,.06,.044,.20),((1,0,.8),1.02,.07,.05,.040,.45),((-1,0,.42),1.80,.03,.10,.020,-.10),((1,0,.46),1.74,.03,.12,.018,.1)]: lock(A(d),far,lift,fl,w,tu,high=.04)
    B=HC+SK*keep*1.32; PART=keep
    c.add(lambda P:ell(P,B,(.108,.104,.108)),.006)
    for k in range(5): # wound round itself
        ax=keep+rng.uniform(-.5,.5,3); ax/=np.linalg.norm(ax); u=np.cross(ax,A([0,.3,1.])); u/=np.linalg.norm(u); v=np.cross(ax,u); t0=rng.uniform(0,6)
        c.tube(A([B+(u*np.cos(t0+t)+v*np.sin(t0+t))*.099+ax*.032*np.sin(t) for t in np.linspace(0,4.4,20)]),.028*np.sin(np.linspace(.35,2.8,20))**.5,.004)
if HAIR=='curls':
    many=0
    for i in range(230): # evenly over the head, wherever hair grows
        y=1-2*(i+.5)/230; a=i*2.39996; v=A([np.sqrt(1-y*y)*np.sin(a),y,np.sqrt(1-y*y)*np.cos(a)]); p=HC+SK*v
        if caph([np.array([q]) for q in p*1.])[0]>.012 or i%2 and abs(v[1])>.97: continue
        u=np.cross(v,A([.3,1,.2])); u/=np.linalg.norm(u); w=np.cross(v,u); t0=rng.uniform(0,6); R=rng.uniform(.021,.032); sg=rng.choice([-1,1]); o=rng.uniform(1.03,1.11)
        path=A([HC+SK*v*(o+.05*t/5)+(u*np.cos(sg*t+t0)+w*np.sin(sg*t+t0))*R*(1-.13*t)+A([0,-.004*t,0]) for t in np.linspace(0,5,12)])
        c.tube(path,np.interp(np.linspace(0,1,12),[0,.3,1],[.017,.0215,.009]),.004); many+=1
    print('curls',many)
if HAIR=='short': c.push(lambda P:.006*noise((P[0],P[1]*.5,P[2]),45,3)+.004*noise((P[0],P[1]*.4,P[2]),100,4))
c.push(lambda P:.0012*noise(P,110,5))
def hair(p,n):
    c0=painted(p,C['hair'],.16); far=np.linalg.norm((p-HC)/SK,axis=1); deep=np.clip((far-1.03)/.16,0,1)[:,None]
    return c0*(.80+.42*deep)+rgb(C['shine'])*.12*deep
done('hair',c,hair,T(dict(curls=8200,short=2600).get(HAIR,6800)),'head')
# --- what is on it
if HAS('beanie'):
    q=Clay((-.36,.90,-.38),(.36,1.46,.36),.0042); edge=lambda P:1.075+.30*np.minimum(P[2],.2)
    rib=lambda P:.0065*np.cos(np.arctan2(P[0],P[2])*38)
    q.add(lambda P:smax(ell(P,HC+A([0,.030,0]),SK*A([1.10,1.22,1.10]))-rib(P)*np.clip((1.36-P[1])/.1,0,1),edge(P)-P[1],.01),.001)
    q.add(lambda P:smax(ell(P,HC+A([0,.030,0]),SK*A([1.165,1.30,1.165]))-rib(P)*1.2,np.abs(P[1]-edge(P)-.040)-.056,.030),.006)
    q.push(lambda P:.0030*wool(P)); done('beanie',q,lambda p,n:painted(p,C['hat'],.18,C['hatfluff'],.4),T(5200),'head')
if HAS('cap'):
    q=Clay((-.36,1.02,-.40),(.36,1.42,.48),.0042); mid=(0,1.235,-.005)
    q.add(lambda P:smax(ell(rot(P,mid,.12,0,0),mid,(.292,.125,.305)),1.185+.10*P[2]-P[1],.03),.001)
    q.add(lambda P:smax(np.abs(ell(P,HC,SK*1.075))-.020,np.abs(P[1]-1.175-.10*P[2])-.034,.012),.016)
    br=(0,1.180,.225); q.add(lambda P:smax(ell(rot(P,br,.30,0,0),br,(.185,.026,.150)),.10-P[2],.02),.010)
    q.push(lambda P:-.004*np.exp(-(P[0]/.005)**2)*(P[1]>1.22)); q.push(lambda P:.0028*wool(P,.8)+.003*noise(P,22,8))
    done('cap',q,lambda p,n:painted(p,C['hat'],.16,C['hatfluff'],.4),T(3400),'head')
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
k=Clay((-.30,.18,-.26),(.30,.84,.29),.0042)
def folds(P):
    a=np.arctan2(P[0],P[2]); low=np.clip((.60-P[1])/.34,0,1)
    return low*(.010*np.cos(a*7+1.1+2*P[1])+.006*np.cos(a*13+.5))+.006*np.sin(P[1]*46+3*np.sin(a*2))*np.exp(-((P[1]-.5)/.11)**2)+.004*noise(P,16,9)
def rad(P):
    rx,rz=coatr(P[1]); return rx,rz
def outer(P,o=0.): 
    rx,rz=rad(P); return body(P,rx+o,rz+o)-folds(P)
gap=lambda y:np.interp(y,[.25,.4,.56,.70,.80],[.040,.026,.022,.062,.075] if not HAS('closed') else [.016,.010,.008,.030,.060])
def coat(P):
    d=outer(P); d=smax(d,-outer(P,-.028),.004); d=smax(d,ONE.get('hem',.258)-P[1]+.006*np.cos(np.arctan2(P[0],P[2])*7),.014); d=smax(d,P[1]-.785,.012)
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
    hem=np.clip(1-np.abs(p[:,1]-ONE.get('hem',.258)-.012)/.02,0,1)[:,None]*.25; return c0*(1-hem)+rgb(C['fluff'])*hem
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
        c0=painted(p,C['coat'],.13,C['fluff'],.30); cu=np.clip((.455-p[:,1])/.012,0,1)[:,None]*(1 if 'cuff' in C else .38); return c0*(1-cu)+(painted(p,C['cuff'],.18,C['fluff'],.3) if 'cuff' in C else rgb(C['fluff']))*cu
    done(side+'Sleeve',a,sleeve,T(1500),side+'Arm')
    m=Clay((min(s*.12,s*.33),.24,-.09),(max(s*.12,s*.33),.43,.12),.0035)
    m.add(lambda P:ell(P,(s*.238,.335,.004),(.050,.068,.058)),.001).add(lambda P:cap(P,(s*.238,.40,.002),(s*.238,.36,.002),.044,.046),.02)
    m.add(lambda P:cap(P,(s*.206,.365,.030),(s*.194,.322,.052),.018,.019),.012)
    for dz in (-.018,.008,.032): m.cut(lambda P:cap(P,(s*.284,.33,dz),(s*.256,.272,dz),.0045,.0045),.01)
    m.push(lambda P:.0022*wool(P) if 'glove' in C else .001*noise(P,90,2)); done(side+'Hand',m,lambda p,n:painted(p,C['glove'],.16,0x7a6353,.3) if 'glove' in C else painted(p,C['skin'],.08,0x9c5f3e,.35),T(520),side+'Arm')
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
# --- what is round their neck
if HAS('hood'):
    q=Clay((-.32,.56,-.36),(.32,.96,.24),.0042)
    def hood(P):
        a=np.arctan2(P[0],-P[2]-.0); b=np.clip(np.cos(a),0,1); R=.155+.030*b; y0=.768+.045*b; r=.036+.036*b
        d=L(L(P[0],P[2]+.012)-R,(P[1]-y0)*.85)-r; d=smin(d,ell(P,(0,.735,-.185),(.150,.115,.062)),.04)
        d=smax(d,-(ell(P,(0,.90,-.12),(.140,.075,.105))),.02); return smax(d,np.where(P[2]>.0,.050-np.abs(P[0]),-1.),.02)
    q.add(hood,.001); q.push(lambda P:.006*np.sin(P[1]*60+2*np.sin(P[0]*20))*(P[2]<-.1)+.003*noise(P,20,4)); q.push(lambda P:.0034*wool(P,.8))
    done('hood',q,coated,T(2400),'body')
if HAS('scarf'):
    q=Clay((-.28,.40,-.26),(.28,.94,.33),.0042)
    def loop(P,y0,R,r,tip,roll,k):
        a=np.arctan2(P[0],P[2]); y=y0-tip*np.cos(a)+roll*np.sin(a); f=L(L(P[0],P[2]-.006)-R,(P[1]-y)*.92)
        return f-r-.0045*np.cos(a*30+k*(P[1]-y)*110)
    q.add(lambda P:loop(P,.765,.158,.047,.026,.018,1),.001).add(lambda P:loop(P,.812,.146,.043,.020,-.020,-1),.004)
    if HAS('end'):
        def end(P):
            rx,rz=coatr(P[1]); z=rz*np.sqrt(np.maximum(1-(P[0]/rx)**2,.05))+.026
            return smax(smax(np.abs(P[0]+.012)-.052,np.abs(P[2]-z)-.018,.014),np.abs(P[1]-.60)-.135,.010)-.0035*np.cos(P[0]*330)
        q.add(end,.012)
        for y in (.482,.494): q.push(lambda P:-.004*np.exp(-((P[1]-y)/.003)**2)*(P[1]<.52))
    q.push(lambda P:.0036*wool(P)); done('scarf',q,lambda p,n:painted(p,C['scarf'],.20,C['scarffluff'],.45),T(4200),'body')
if HAS('satchel'):
    g=Clay((-.26,.22,-.24),(.28,.86,.33),.0042)
    def onb(a,y,o):
        rx,rz=coatr(y); return A([np.sin(a)*(rx+o),y,np.cos(a)*(rz+o)])
    fr=[onb(a,y,o) for a,y,o in ((-1.15,.775,.030),(-.85,.742,.034),(-.52,.66,.030),(-.15,.57,.024),(.20,.49,.026),(.40,.435,.048))]
    bk=[onb(a,y,o) for a,y,o in ((-1.15,.775,.030),(-1.9,.752,.034),(-2.5,.67,.026),(-3.1,.57,.024),(-3.8,.49,.030),(-4.45,.44,.060),(-5.25,.425,.058))]
    BC=A([.150,.335,.226])
    def ring(x): # where the bag hangs from
        x,y,z=x,.098,0; ca,sa=np.cos(-.06),np.sin(-.06); y,z=ca*y-sa*z,sa*y+ca*z; ca,sa=np.cos(.62),np.sin(.62); x,z=ca*x+sa*z,-sa*x+ca*z; ca,sa=np.cos(-.05),np.sin(-.05); x,y=ca*x-sa*y,sa*x+ca*y; return BC+A([x,y,z])
    fr[-1]=ring(-.078); bk[-1]=onb(-5.15,.445,.062); bk.append(ring(.078))
    for pts in (fr,bk):
        q=curve(pts,26); t=np.gradient(q,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); nn=q*A([1,0,1.]); nn/=np.linalg.norm(nn,axis=1,keepdims=True); la=np.cross(t,nn)
        for o in np.linspace(-.0135,.0135,5): g.tube(q+la*o,[.0068]*26,.003)
    Rq=lambda P:rot(P,BC,-.06,.62,-.05)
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
FACE=dict(eye=[float(v) for v in (abs(EYES[0]),EYES[1],EYES[2])],big=ONE.get('eyes',1),skin=C['skin'])
if '--write' in ARGS: exec(open(HERE+'/out.py').read())
if '--shots' in ARGS: exec(open(HERE+'/shot.py').read())
