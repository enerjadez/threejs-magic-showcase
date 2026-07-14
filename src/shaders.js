/** Shared GLSL snippets & materials for the Arcane showcase */

export const noiseGLSL = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(
    i.z+vec4(0.0,i1.z,i2.z,1.0))
    +i.y+vec4(0.0,i1.y,i2.y,1.0))
    +i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`

export const portalVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPos;
void main(){
  vUv=uv;
  vNormal=normalize(normalMatrix*normal);
  vec4 world=modelMatrix*vec4(position,1.0);
  vWorldPos=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}
`

export const portalFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPos;

${noiseGLSL}

void main(){
  float n=snoise(vec3(vUv*4.0,uTime*0.35));
  float n2=snoise(vec3(vUv*8.0-uTime*0.2,uTime*0.5));
  float rings=sin((vUv.x+vUv.y)*18.0+uTime*2.0+n*3.0)*0.5+0.5;
  float fresnel=pow(1.0-abs(dot(normalize(vNormal),vec3(0.0,0.0,1.0))),2.5);
  vec3 col=mix(uColorA,uColorB,rings);
  col=mix(col,uColorC,n2*0.5+0.25);
  col+=fresnel*uColorC*1.4;
  float alpha=0.55+fresnel*0.4+rings*0.15;
  gl_FragColor=vec4(col,alpha);
}
`

export const runeVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
uniform float uTime;
${noiseGLSL}
void main(){
  vUv=uv;
  vNormal=normalize(normalMatrix*normal);
  float n=snoise(position*1.5+uTime*0.4)*0.12;
  vec3 pos=position+normal*n;
  vec4 mv=modelViewMatrix*vec4(pos,1.0);
  vView=-mv.xyz;
  gl_Position=projectionMatrix*mv;
}
`

export const runeFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uBase;
uniform vec3 uGlow;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;

${noiseGLSL}

float glyph(vec2 uv){
  vec2 g=fract(uv*6.0)-0.5;
  float d=length(g);
  float ring=smoothstep(0.22,0.18,d)-smoothstep(0.12,0.08,d);
  float cross=smoothstep(0.04,0.0,abs(g.x))+smoothstep(0.04,0.0,abs(g.y));
  float pulse=0.5+0.5*sin(uTime*3.0+uv.x*10.0);
  return (ring+cross*0.35)*pulse;
}

void main(){
  float n=snoise(vec3(vUv*3.0,uTime*0.25));
  float g=glyph(vUv+n*0.05);
  float fresnel=pow(1.0-max(dot(normalize(vNormal),normalize(vView)),0.0),3.0);
  vec3 col=uBase+uGlow*(g*1.8+fresnel*1.2);
  col+=uGlow*n*0.15;
  float alpha=0.75+g*0.25+fresnel*0.2;
  gl_FragColor=vec4(col,alpha);
}
`

export const particleVertex = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;
uniform float uTime;
uniform float uPixelRatio;
varying vec3 vColor;
varying float vAlpha;
void main(){
  vColor=aColor;
  float t=uTime*0.4+aPhase;
  vec3 pos=position;
  pos.y+=sin(t*1.5+position.x)*0.35;
  pos.x+=cos(t+position.z)*0.2;
  vec4 mv=modelViewMatrix*vec4(pos,1.0);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=aSize*uPixelRatio*(180.0/-mv.z);
  vAlpha=0.45+0.55*sin(t*2.0+position.y);
}
`

export const particleFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main(){
  vec2 c=gl_PointCoord-0.5;
  float d=length(c);
  if(d>0.5)discard;
  float soft=smoothstep(0.5,0.0,d);
  gl_FragColor=vec4(vColor,soft*vAlpha);
}
`
