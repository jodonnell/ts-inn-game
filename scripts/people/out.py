import json,struct
def write(name):
    """All parts as they are drawn: places, ways, colours, and what each goes along with."""
    bpy.ops.object.select_all(action='DESELECT'); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=32
    if not sc.world: sc.world=bpy.data.worlds.new('b')
    sc.world.light_settings.distance=.22
    P=[];N=[];C_=[];I=[];parts=[];base=0
    for o in PARTS:
        me=o.data; me.color_attributes.new('AO','FLOAT_COLOR','POINT'); me.color_attributes.active_color=me.color_attributes['AO']
        me.materials.clear(); m=bpy.data.materials.new('x'); m.use_nodes=True; me.materials.append(m)
        o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type='AO',target='VERTEX_COLORS'); o.select_set(False)
        n=len(me.vertices); v=np.empty(n*3); me.vertices.foreach_get('co',v); v=v.reshape(-1,3)
        cn=np.empty(len(me.loops)*3); me.corner_normals.foreach_get('vector',cn); vi=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',vi); w=np.zeros((n,3)); w[vi]=cn.reshape(-1,3)
        c=np.empty(n*4); me.color_attributes['Col'].data.foreach_get('color',c); c=c.reshape(-1,4)[:,:3]
        ao=np.empty(n*4); me.color_attributes['AO'].data.foreach_get('color',ao); ao=ao.reshape(-1,4)[:,:1]; c=c*(.42+.62*np.clip(ao,0,1)**.8)
        me.calc_loop_triangles(); t=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('vertices',t)
        P.append(np.stack([v[:,0],v[:,2],-v[:,1]],1)); N.append(np.stack([w[:,0],w[:,2],-w[:,1]],1)); C_.append(c); I.append(t+base); parts.append([o['joint'],n]); base+=n
        me.materials.clear()
    P,N,C2,I=np.vstack(P),np.vstack(N),np.vstack(C_),np.concatenate(I)
    N=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9); N[~np.isfinite(N).all(1)]=[0,1,0]
    q=np.clip(np.round((P+[.5,.05,.5])*40000),0,65535).astype('<u2'); nn=np.round(N*127).astype('i1'); cc=np.round(np.clip(C2,0,1)**.5*255).astype('u1')
    head=json.dumps(dict(parts=parts,face=FACE,corners=len(P),index=len(I)),separators=(',',':')).encode(); head+=b' '*((-len(head)-4)%4)
    pad=lambda b:b+b'\0'*(-len(b)%4)
    open(HERE+'/../../src/game/render/refuge/people/'+name+'.bin','wb').write(struct.pack('<I',len(head))+head+pad(q.tobytes())+pad(nn.tobytes())+pad(cc.tobytes())+I.astype('<u2').tobytes())
    print('WROTE',len(P),'corners',len(I)//3,'triangles')
os.makedirs(HERE+'/../../src/game/render/refuge/people',exist_ok=True); write(NAME)
