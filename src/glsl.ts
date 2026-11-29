// The shared GLSL every effect is compiled with. An effect only writes `vec3 fx(vec2 u, vec2 px)`:
// u is 0..1 across the canvas (y up), px is the pixel position.
//
// Uniforms
//   R   canvas size in pixels            T  loop phase, 0..2π (every effect loops seamlessly on it)
//   S   seed (an integer)                D  pixels per CSS pixel, so cell sizes hold at 4K
//   P   the effect's three params, 0..1  I  the input: the photo for a base, the base for a finish
//   IR  the input's size in pixels       K  palette by role: ground, ink, accent, support
//   G   the same four colours sorted dark to light
//
// Noise: smooth value noise from a 256x256 texture N (one fetch per call, Inigo Quilez's hardware-filtered
// trick). The texture is filled by the engine from the PCG hash, so it is the same on every machine.
// Hash: PCG (Jarzynski and Olano, "Hash Functions for GPU Rendering", 2020), integer-only so the
// same seed gives the same pixels on any GPU that does IEEE integer maths.

export const VERTEX = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}`;

export const PRELUDE = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 R,IR;
uniform float T,S,D;
uniform vec3 P;
uniform vec3 K[4],G[4];
uniform sampler2D I,N;
out vec4 O;
#define TAU 6.2831853
vec2 fit(vec2 u){float a=R.x/R.y,b=IR.x/IR.y;return(u-.5)*(a>b?vec2(1,b/a):vec2(a/b,1))+.5;}
vec3 img(vec2 u){return texture(I,fit(u)).rgb;}
vec3 imgL(vec2 u,float l){return textureLod(I,fit(u),l).rgb;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float ct(float l,float k){return clamp((l-.5)*k+.5,0.,1.);}
uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return(w>>22u)^w;}
float hash(vec2 p){uvec2 q=uvec2(ivec2(floor(p))+32768);return float(pcg(q.x+pcg(q.y+pcg(uint(S)))))/4294967295.;}
vec2 hash2(vec2 p){return vec2(hash(p),hash(p+vec2(37,91)));}
vec2 seed(){return vec2(float(pcg(uint(S))&1023u),float(pcg(uint(S)+7u)&1023u))*.137;}
vec2 orbit(float r,float k){return r*vec2(cos(T*k),sin(T*k));}
float bayer(vec2 p){uvec2 q=uvec2(p)&7u;uint x=q.x^q.y,y=q.y;return float(((x&1u)<<5)|((y&1u)<<4)|((x&2u)<<2)|((y&2u)<<1)|((x&4u)>>1)|((y&4u)>>2))/64.+1./128.;}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(N,(i+f+.5)/256.,0.).r*2.-1.;}
const mat2 ROT=mat2(.8,.6,-.6,.8);
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p+orbit(.4,float(i+1)));p=ROT*p*2.03+17.;a*=.5;}return s*1.6;}
`;

export const MAIN = `
void main(){O=vec4(clamp(fx(gl_FragCoord.xy/R,gl_FragCoord.xy),0.,1.),1);}`;

/** The full fragment shader for one effect's GLSL. */
export const fragment = (glsl: string): string => PRELUDE + glsl + MAIN;
