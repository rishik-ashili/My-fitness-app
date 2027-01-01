#include <math.h>
// tris: n*3*3 (x,y px, z bigger=nearer); out: id (-1 none), bary b0,b1
void rast(const double*t,int n,int w,int h,int*id,float*b,double*zb){
 for(int i=0;i<w*h;i++){id[i]=-1;zb[i]=-1e30;}
 for(int k=0;k<n;k++){const double*p=t+9*k;double x0=p[0],y0=p[1],x1=p[3],y1=p[4],x2=p[6],y2=p[7];
  double d=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);if(fabs(d)<1e-12)continue;
  int a0=floor(fmin(x0,fmin(x1,x2))),a1=ceil(fmax(x0,fmax(x1,x2))),c0=floor(fmin(y0,fmin(y1,y2))),c1=ceil(fmax(y0,fmax(y1,y2)));
  if(a0<0)a0=0;if(c0<0)c0=0;if(a1>=w)a1=w-1;if(c1>=h)c1=h-1;
  for(int y=c0;y<=c1;y++)for(int x=a0;x<=a1;x++){double X=x+.5,Y=y+.5;double u=((y1-y2)*(X-x2)+(x2-x1)*(Y-y2))/d,v=((y2-y0)*(X-x2)+(x0-x2)*(Y-y2))/d,q=1-u-v;
   if(u<-1e-6||v<-1e-6||q<-1e-6)continue;double z=u*p[2]+v*p[5]+q*p[8];int i=y*w+x;if(z>zb[i]){zb[i]=z;id[i]=k;b[2*i]=u;b[2*i+1]=v;}}}
}
