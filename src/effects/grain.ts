import type { Effect } from '../core';

/** Film grain: per-frame grain, red halation around highlights, gate weave and a soft vignette. */
export const grain: Effect = {
  id: 'grain',
  name: 'Film grain',
  kind: 'base',
  params: [
    { id: 'grain', label: 'Grain', value: 0.55 },
    { id: 'halation', label: 'Halation', value: 0.45 },
    { id: 'weave', label: 'Weave', value: 0.3 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
float f=floor(T*48.);
vec2 wv=(hash2(vec2(f,3))-.5)*.0025*P.z;
vec3 c=img(u+wv),b=imgL(u+wv,4.5);
c+=max(lum(b)-.5,0.)*P.y*vec3(1.,.3,.12)*.9;
c=mix(c,c*c*(3.-2.*c),.35);
vec2 q=px/(D*1.4)+f*vec2(17,59);
float g=hash(q)+hash(q+vec2(.5,113))-1.;
c+=g*P.x*.2*(1.-abs(lum(c)-.5)*1.3);
vec2 v=u-.5;return c*(1.-dot(v,v)*.6);}
`,
};
