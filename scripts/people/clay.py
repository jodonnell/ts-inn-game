"""Shapes of clay: distances in numpy, turned into meshes by OpenVDB. x: their left, y: up, z: ahead."""
import numpy as np, bpy, openvdb
A=np.array
def L(*v): return np.sqrt(sum(a*a for a in v))
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def ell(P,c,r):
    q=[(P[i]-c[i])/r[i] for i in range(3)]; k0=L(*q); k1=L(*[q[i]/r[i] for i in range(3)])
    return k0*(k0-1)/np.maximum(k1,1e-6)
def cap(P,a,b,ra,rb):
    a,b=A(a,float),A(b,float); d=b-a; n=max(d@d,1e-12)
    t=np.clip(sum((P[i]-a[i])*d[i] for i in range(3))/n,0,1)
    return L(*[P[i]-a[i]-d[i]*t for i in range(3)])-(ra+(rb-ra)*t)
def box(P,c,h,r):
    q=[np.abs(P[i]-c[i])-h[i]+r for i in range(3)]
    return L(*[np.maximum(v,0) for v in q])+np.minimum(np.maximum.reduce(q),0)-r
def rot(P,c,ax,ay,az):
    """P turned about c, the other way round, as the shape is turned this way."""
    x,y,z=[P[i]-c[i] for i in range(3)]
    ca,sa=np.cos(-az),np.sin(-az); x,y=ca*x-sa*y,sa*x+ca*y
    ca,sa=np.cos(-ay),np.sin(-ay); x,z=ca*x+sa*z,-sa*x+ca*z
    ca,sa=np.cos(-ax),np.sin(-ax); y,z=ca*y-sa*z,sa*y+ca*z
    return x+c[0],y+c[1],z+c[2]
def h3(i,j,k,s):
    n=(i*73856093)^(j*19349663)^(k*83492791)^(s*2654435761&0x7fffffff)
    n=(n^(n>>13))*1274126177&0x7fffffff
    return (n%100003)/100003.
def noise(P,f,s=0):
    q=[np.asarray(P[i],float)*f+100 for i in range(3)]; b=[np.floor(v).astype(np.int64) for v in q]
    w=[(v-c) for v,c in zip(q,b)]; w=[t*t*(3-2*t) for t in w]; out=0
    for dx in (0,1):
        for dy in (0,1):
            for dz in (0,1):
                out=out+h3(b[0]+dx,b[1]+dy,b[2]+dz,s)*(w[0] if dx else 1-w[0])*(w[1] if dy else 1-w[1])*(w[2] if dz else 1-w[2])
    return out*2-1
def wool(P,size=1.): # lumps and short fibres
    return .6*noise(P,75/size,1)+.6*noise((P[0]*1.0,P[1]*.45,P[2]),150/size,2)
def curve(pts,n):
    p=A(pts,float); p=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); out=[]
    m=len(pts)-1
    for t in np.linspace(0,m,n):
        i=min(int(t),m-1); u=t-i; a,b,c,d=p[i:i+4]
        out.append(.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u**3))
    return A(out)
class Clay:
    def __init__(s,lo,hi,v):
        s.lo=A(lo,float); s.v=v; s.n=np.ceil((A(hi)-s.lo)/v).astype(int)+1
        ax=[s.lo[i]+np.arange(s.n[i])*v for i in range(3)]
        s.P=np.meshgrid(*ax,indexing='ij'); s.d=np.full(s.n,1.,np.float32)
    def add(s,f,k=.01): s.d=smin(s.d,f(s.P),k).astype(np.float32); return s
    def cut(s,f,k=.004): s.d=smax(s.d,-f(s.P),k).astype(np.float32); return s
    def local(s,lo,hi):
        a=np.clip(((A(lo)-s.lo)/s.v).astype(int),0,s.n-1); b=np.clip(((A(hi)-s.lo)/s.v).astype(int)+2,1,s.n)
        return tuple(slice(x,y) for x,y in zip(a,b))
    def tube(s,pts,rad,k=.006,cut=False,flat=None):
        for i in range(len(pts)-1):
            a,b,ra,rb=pts[i],pts[i+1],rad[i],rad[i+1]; m=max(ra,rb)+k*2+s.v*2
            sl=s.local(np.minimum(a,b)-m,np.maximum(a,b)+m); 
            if any(x.stop-x.start<=0 for x in sl): continue
            Q=[c[sl] for c in s.P]; f=cap(Q,a,b,ra,rb)
            s.d[sl]=smax(s.d[sl],-f,k) if cut else smin(s.d[sl],f,k)
        return s
    def push(s,f): s.d=(s.d-f(s.P)).astype(np.float32); return s
    def mesh(s):
        g=openvdb.FloatGrid(1.); g.copyFromArray(np.clip(s.d,-.05,.05).astype(np.float32))
        p,t,q=g.convertToPolygons(0.,0.); p=p*s.v+s.lo
        tri=[t] if len(t) else []
        if len(q): tri+= [q[:,[0,1,2]],q[:,[0,2,3]]]
        return p,np.vstack(tri)
    def way(s,p):
        q=(p-s.lo)/s.v; g=[]
        def at(u):
            u=np.clip(u,0,s.n-1.001); b=u.astype(int); w=u-b; o=0
            for dx in (0,1):
                for dy in (0,1):
                    for dz in (0,1):
                        o=o+s.d[b[:,0]+dx,b[:,1]+dy,b[:,2]+dz]*(w[:,0] if dx else 1-w[:,0])*(w[:,1] if dy else 1-w[:,1])*(w[:,2] if dz else 1-w[:,2])
            return o
        for i in range(3):
            e=np.zeros(3); e[i]=.8; g.append(at(q+e)-at(q-e))
        g=np.stack(g,1); return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
def rgb(h): return A([(h>>16&255)/255,(h>>8&255)/255,(h&255)/255])
def lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def painted(p,base,rough=.12,fleck=None,much=.0,s=0):
    P=[p[:,0],p[:,1],p[:,2]]; c=np.tile(rgb(base),(len(p),1))
    by=1+rough*(.7*noise(P,14,s+3)+.8*noise(P,90,s+4)+.6*noise(P,190,s+5)); c=c*by[:,None]
    if fleck is not None:
        m=np.clip((noise(P,120,s+6)-.35)*4,0,1)[:,None]*much; c=c*(1-m)+rgb(fleck)*m
    return np.clip(c,0,1)
PARTS=[]
SMALL=dict(m=.0,)
def done(name,clay,paint,tris,joint):
    p,t=clay.mesh(); me=bpy.data.meshes.new(name); me.from_pydata([(a,-c,b) for a,b,c in p.tolist()],[],t.tolist())
    # what floats about by itself goes
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
    many=len(t)
    if tris and many>tris:
        m=ob.modifiers.new('d','DECIMATE'); m.ratio=tris/many
        dg=bpy.context.evaluated_depsgraph_get(); new=bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.data=new; me=new
    v=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); p=np.stack([v[:,0],v[:,2],-v[:,1]],1)
    n=clay.way(p)
    # out of the clay is where the distance grows
    me.update(); fl=me.polygons
    c=paint(p,n); a=me.color_attributes.new('Col','FLOAT_COLOR','POINT')
    a.data.foreach_set('color',np.hstack([lin(np.clip(c,0,1)),np.ones((len(p),1))]).ravel())
    fn=np.empty(len(fl)*3); fl.foreach_get('normal',fn); fn=fn.reshape(-1,3); vi=np.empty(len(fl)*3,int); fl.foreach_get('vertices',vi) if all(len(f.vertices)==3 for f in fl[:5]) else None
    nb=np.stack([n[:,0],-n[:,2],n[:,1]],1)
    if (fn*nb[vi.reshape(-1,3)[:,0]]).sum(1).mean()<0: me.flip_normals()
    me.shade_smooth(); me.normals_split_custom_set_from_vertices(nb.tolist())
    ob['joint']=joint; PARTS.append(ob); print('PART',name,many,'->',len(me.polygons)); return ob
