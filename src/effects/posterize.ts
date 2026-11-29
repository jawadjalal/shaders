import type { Effect } from '../core';

/** Posterize: tones cut into bands and mapped through the palette, dark to light, with a little dither between bands. */
export const posterize: Effect = {
  id: 'posterize',
  name: 'Posterize',
  kind: 'finish',
  inks: true,
  params: [
    { id: 'bands', label: 'Bands', value: 0.35 },
    { id: 'contrast', label: 'Contrast', value: 0.4 },
    { id: 'dither', label: 'Dither', value: 0.3 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
float n=2.+floor(P.x*6.);
float l=ct(lum(textureLod(I,u,.5).rgb),.8+P.y*1.6)+(bayer(floor(px/max(1.,floor(D+.5))))-.5)/n*P.z;
float q=clamp(floor(l*n)/(n-1.),0.,1.)*3.;
int i=int(min(floor(q),2.));return mix(G[i],G[i+1],q-float(i));}
`,
};
