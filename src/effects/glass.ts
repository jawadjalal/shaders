import type { Effect } from '../core';

/** Fluted glass: reeded flutes that refract the image underneath, sliding one flute per loop. After paper-design/shaders' fluted glass (Apache-2.0). */
export const glass: Effect = {
  id: 'glass',
  name: 'Glass',
  kind: 'finish',
  params: [
    { id: 'flutes', label: 'Flutes', value: 0.35 },
    { id: 'refract', label: 'Refract', value: 0.55 },
    { id: 'angle', label: 'Angle', value: 0.5 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
float n=5.+P.x*45.,an=(P.z-.5)*1.5708;vec2 a=vec2(R.x/R.y,1),d=vec2(cos(an),sin(an));
float x=dot(u*a,d)*n+T/TAU,f=fract(x)-.5;
vec2 v=u-d/a*f/n*(.4+P.y*2.4);
vec2 b=d/a*.0012;
vec3 col=(texture(I,v).rgb*2.+texture(I,v+b).rgb+texture(I,v-b).rgb)*.25;
float s=f*2.;col*=.86+.2*(1.-s*s);
return col+pow(max(0.,1.-abs(s-.55)*4.),3.)*.1+pow(max(0.,1.-abs(s+.9)*10.),2.)*-.12;}
`,
};
