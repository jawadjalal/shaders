import type { Effect } from '../core';

/** Halftone dots on a 45° screen, sized by tone. After paper-design/shaders' halftone dots (Apache-2.0). */
export const halftone: Effect = {
  id: 'halftone',
  name: 'Halftone dots',
  kind: 'finish',
  inks: true,
  params: [
    { id: 'cell', label: 'Cell', value: 0.3 },
    { id: 'contrast', label: 'Contrast', value: 0.45 },
    { id: 'colour', label: 'Colour', value: 0 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
float cs=(4.+P.x*22.)*D;const float A=.7853982;mat2 m=mat2(cos(A),sin(A),-sin(A),cos(A));
vec2 p=m*px/cs,c=floor(p)+.5,cp=transpose(m)*c*cs;
vec3 s=textureLod(I,cp/R,log2(cs)).rgb;
float l=ct(lum(s),.8+P.y*1.6);bool dk=lum(K[0])<lum(K[1]);
float r=sqrt(dk?l:1.-l)*.74,d=length(p-c),aa=.75/cs*D+.01;
float on=1.-smoothstep(r-aa,r+aa,d);
return mix(K[0],mix(K[1],s*1.2,P.z),on);}
`,
};
