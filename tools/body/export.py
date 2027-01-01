import json,struct,cv2;from common import *
R=pickle.load(open('rest.pkl','rb'));TT=tris(R['body']+R['eyes']);WT=R['WT'];VT=R['VT'];T0=TT[:,:,0]
key=TT.reshape(-1,2);u,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.reshape(-1);I=inv.reshape(-1,3);v=u[:,0]
# order vertices by first use, for the GPU cache and for compression
first=np.full(len(u),1<<30);np.minimum.at(first,I.reshape(-1),np.arange(I.size));o=np.argsort(first);rk=np.empty_like(o);rk[o]=np.arange(len(o));u=u[o];v=u[:,0];I=rk[I]
print('verts',len(u),'tris',len(I));assert len(u)<65536
Q=32767/1.1;pos=lambda P:np.round(P[v]*Q).astype('<i2');nrm=lambda P:np.round(vnormals(P,T0)[v]*127).astype('i1')
pad4=lambda a:np.c_[a,np.zeros((len(a),1),a.dtype)]
W=WT[v];k=np.argsort(-W,axis=1)[:,:4];w=np.take_along_axis(W,k,1);w/=w.sum(1,keepdims=True);wi=np.round(w*255).astype(int);wi[:,0]+=255-wi.sum(1);assert wi.min()>=0
hv=np.where(W[:,[R['BN'].index('handL'),R['BN'].index('handR')]].sum(1)>.02)[0]
parts=[('pos',pad4(pos(R['P0']))),('nrm',pad4(nrm(R['P0']))),('uv',np.round(np.c_[VT[u[:,1],0],1-VT[u[:,1],1]]*65535).astype('<u2')),('si',k.astype('u1')),('sw',wi.astype('u1')),('idx',I.astype('<u2')),
 ('hv',hv.astype('<u2')),('gp',pad4(pos(R['P1'])[hv])),('gn',pad4(nrm(R['P1'])[hv])),('fp',pad4(pos(R['P2'])[hv])),('fn',pad4(nrm(R['P2'])[hv]))]
meta={'q':1/Q,'bones':R['BN'],'j':{a:[round(float(x),5) for x in b] for a,b in R['RJ'].items()},'parts':{}}
blob=b''
for n,a in parts:
    while len(blob)%4:blob+=b'\0'
    meta['parts'][n]=[len(blob),int(a.size)];blob+=a.tobytes()
h=json.dumps(meta,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
open('/home/claude/build/anim/body.bin','wb').write(struct.pack('<I',len(h))+h+blob)
m=np.load('maps.npz');im=np.stack([m['i'],np.round(m['t']*255).clip(0,255),np.round(m['h']*255).clip(0,255)],-1).astype(np.uint8)  # BGR: B=id, G=tone, R=height
cv2.imwrite('/home/claude/build/anim/body.png',im,[cv2.IMWRITE_PNG_COMPRESSION,9]);cv2.imwrite('/home/claude/build/anim/body.webp',im,[cv2.IMWRITE_WEBP_QUALITY,101])
