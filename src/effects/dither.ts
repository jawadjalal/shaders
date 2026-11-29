import type { Effect } from '../core';

/** Ordered dither to two, three or four palette tones. Remixed from opencoredev/dithercn (MIT): its Bayer 8x8 screen, contrast curve and newsprint and riso palettes. */
export const dither: Effect = {
  id: 'dither',
  name: 'Dither',
  kind: 'finish',
  inks: true,
  params: [
    { id: 'cell', label: 'Cell', value: 0.2 },
    { id: 'contrast', label: 'Contrast', value: 0.45 },
    { id: 'tones', label: 'Tones', value: 0 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
float cs=max(1.,floor((1.+P.x*7.)*D+.5));vec2 c=floor(px/cs);
float l=ct(lum(textureLod(I,(c+.5)*cs/R,log2(cs)).rgb),.8+P.y*1.8);
float n=P.z<.34?1.:P.z<.67?2.:3.,q=l*n,k=min(floor(q)+step(bayer(c),fract(q)),n);
int i=int(k*3./n+.5);return G[i];}
`,
};
