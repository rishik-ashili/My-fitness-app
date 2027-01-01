import cv2,sys;from common import *
R=pickle.load(open('rest.pkl','rb'));P=R['P0'];T=tris(R['body']+R['eyes'])[:,:,0];N=vnormals(P,T)
out=[]
for v,box in(('front',(-.75,.75,-1.02,.9)),('back',(-.75,.75,-1.02,.9)),('side',(-.45,.45,-1.02,.9))):
    i,b=ortho(P,T,v,box,400);m=i>=0;t=T[i[m]];bb=b[m];w=np.c_[bb,1-bb.sum(1)];n=(N[t]*w[...,None]).sum(1);n/=np.linalg.norm(n,axis=1,keepdims=True)
    r,f=(np.array(a,float) for a in VIEWS[v]);l=f*.8+np.array([0,.6,0])+r*.5;l/=np.linalg.norm(l)
    im=np.full(i.shape+(3,),255,np.uint8);im[m]=(70+170*np.clip(n@l,0,1))[:,None]
    for g in np.arange(-1,.91,.1):
        y=int((box[3]-g)*400);cv2.line(im,(0,y),(im.shape[1],y),(255,190,120) if abs(g)>.01 else (0,0,255),1);cv2.putText(im,f'{g:.1f}',(2,y-2),0,.38,(200,90,0),1)
    for g in np.arange(-.7,.71,.1):
        x=int((g-box[0])*400)
        if 0<x<im.shape[1]:cv2.line(im,(x,0),(x,im.shape[0]),(255,210,160),1);cv2.putText(im,f'{g*(-1 if v!="front" else 1):.1f}',(x+2,10),0,.35,(200,90,0),1)
    out.append(im)
cv2.imwrite('look1.png',np.hstack(out));print(np.hstack(out).shape)
