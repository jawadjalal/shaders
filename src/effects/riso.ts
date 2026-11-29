import type { Effect } from '../core';

/** Two-colour riso: shadows in the ink drum, mid-tones in the accent drum, grainy, slightly misregistered, overprinted on paper. Palette idea from dithercn's riso preset (MIT). */
export const riso: Effect = {
  id: 'riso',
  name: 'Riso',
  kind: 'finish',
  inks: true,
  params: [
    { id: 'register', label: 'Register', value: 0.35 },
    { id: 'grain', label: 'Grain', value: 0.5 },
    { id: 'balance', label: 'Balance', value: 0.5 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
vec2 o=(vec2(.0035,-.0025)+(seed()/140.-.5)*.004)*P.x*vec2(R.y/R.x,1);
vec3 a=textureLod(I,u,2.5).rgb,b=textureLod(I,u+o,2.5).rgb;
float la=lum(a),lb=lum(b),sb=max(b.r,max(b.g,b.b))-min(b.r,min(b.g,b.b));
float dA=smoothstep(.62-.2*P.z,.08,la);
float dB=smoothstep(.12,.95,(1.-lb)*(.55+P.z*.6)+sb*.35);
vec2 q=px/(D*(1.6+P.y*2.));
float gA=mix(bayer(q),hash(q),.3+.4*P.y),gB=mix(bayer(q+vec2(3,5)),hash(q+vec2(311,173)),.3+.4*P.y);
float nz=noise(px/D*.02+seed())*.12*P.y;
float mA=smoothstep(gA-.22,gA+.22,dA+nz),mB=smoothstep(gB-.22,gB+.22,dB-nz);
vec3 c=K[0]*mix(vec3(1),K[1],mA*.94);
return c*mix(vec3(1),K[2],mB*.88);}
`,
};
