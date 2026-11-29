import type { Effect } from '../core';

/** Halftone lines: an engraved line screen, thick in the shadows, bent by the image's large shapes. */
export const lines: Effect = {
  id: 'lines',
  name: 'Halftone lines',
  kind: 'finish',
  inks: true,
  params: [
    { id: 'spacing', label: 'Spacing', value: 0.3 },
    { id: 'contrast', label: 'Contrast', value: 0.45 },
    { id: 'angle', label: 'Angle', value: 0.5 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
float sp=(3.+P.x*14.)*D,an=(P.z-.5)*3.1416;vec2 d=vec2(cos(an),sin(an));
float lo=log2(sp);float l=ct(lum(textureLod(I,u,lo).rgb),.8+P.y*1.6);
bool dk=lum(K[0])<lum(K[1]);float t=dk?l:1.-l;
float y=dot(px,vec2(-d.y,d.x))/sp+(lum(textureLod(I,u,lo+3.).rgb)-.5)*1.1;
float f=abs(fract(y)-.5)*2.,aa=fwidth(y)*1.5;
float on=1.-smoothstep(1.-t-aa,1.-t+aa,f);
return mix(K[0],K[1],on*step(.02,t));}
`,
};
