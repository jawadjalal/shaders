import type { Effect } from '../core';

/** Topographic lines: contours of the photo's tones, drawn in ink, flowing one line per loop. */
export const topo: Effect = {
  id: 'topo',
  name: 'Topographic',
  kind: 'base',
  inks: true,
  params: [
    { id: 'lines', label: 'Lines', value: 0.25 },
    { id: 'weight', label: 'Weight', value: 0.3 },
    { id: 'photo', label: 'Photo', value: 0.15 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
vec2 e=vec2(6.,-6.)/R.y*D;float h=.25*lum(imgL(u+e.xx,4.2)+imgL(u+e.xy,4.2)+imgL(u+e.yx,4.2)+imgL(u+e.yy,4.2))+.035*noise(u*vec2(R.x/R.y,1)*2.5+orbit(.5,1.)+seed());
float v=h*(10.+P.x*46.)-T/TAU,f=fract(v),w=fwidth(v)*(.9+P.y*2.6);
float line=1.-smoothstep(0.,w,min(f,1.-f));
float mj=fract(v/5.);float major=1.-smoothstep(0.,w*1.9/5.,min(mj,1.-mj)*1.);
vec3 g=mix(K[0],img(u)*.92,P.z);
return mix(g,K[1],max(line*.8,major));}
`,
};
