import ctypes,numpy as np,pickle
_l=ctypes.CDLL('/home/claude/build/body/rast.so')
def rast(T,w,h):
    T=np.ascontiguousarray(T,dtype=np.float64);n=len(T);i=np.empty(w*h,np.int32);b=np.zeros((w*h,2),np.float32);z=np.empty(w*h)
    _l.rast(T.ctypes.data_as(ctypes.c_void_p),n,w,h,i.ctypes.data_as(ctypes.c_void_p),b.ctypes.data_as(ctypes.c_void_p),z.ctypes.data_as(ctypes.c_void_p))
    return i.reshape(h,w),b.reshape(h,w,2)
def tris(F):return np.array([[f[0],f[k],f[k+1]] for f in F for k in range(1,len(f)-1)])   # (n,3,2) v,vt
def vnormals(P,T):
    n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);N=np.zeros_like(P)
    for k in range(3):np.add.at(N,T[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
VIEWS={'front':((1,0,0),(0,0,1)),'back':((-1,0,0),(0,0,-1)),'side':((0,0,-1),(1,0,0)),'f34':((.707,0,-.707),(.707,0,.707)),'b34':((-.707,0,-.707),(.707,0,-.707)),'top':None}
def ortho(P,T,view,box,ppu):
    """box=(u0,u1,y0,y1)"""
    r,f=(np.array(a,float) for a in VIEWS[view]);u0,u1,y0,y1=box;w,h=int((u1-u0)*ppu),int((y1-y0)*ppu)
    Q=np.stack([(P@r-u0)*ppu,(y1-P[:,1])*ppu,P@f],1);return rast(Q[T],w,h)
