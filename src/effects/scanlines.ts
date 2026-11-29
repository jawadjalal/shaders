import type { Effect } from '../core';

/** Scanlines: a curved CRT with an aperture grille, soft bloom and a roll bar that passes once per loop. */
export const scanlines: Effect = {
  id: 'scanlines',
  name: 'Scanlines',
  kind: 'finish',
  params: [
    { id: 'lines', label: 'Lines', value: 0.35 },
    { id: 'curve', label: 'Curve', value: 0.3 },
    { id: 'bloom', label: 'Bloom', value: 0.4 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
vec2 c=u-.5;c*=1.+P.y*.22*dot(c,c);vec2 v=c+.5;
if(v.x<0.||v.y<0.||v.x>1.||v.y>1.)return vec3(0);
float n=R.y/((2.+P.x*6.)*D);
vec3 col=texture(I,v).rgb;
col*=.42+.58*pow(.5+.5*cos(TAU*v.y*n),.7);
float m=mod(floor(px.x/D),3.);col*=vec3(m==0.?1.:.72,m==1.?1.:.72,m==2.?1.:.72)*1.18;
col+=textureLod(I,v,5.).rgb*.38*P.z;
float bar=fract(v.y-T/TAU);col*=1.+.07*smoothstep(.0,.1,bar)*smoothstep(.25,.1,bar);
vec2 e=min(v,1.-v)*vec2(R.x/R.y,1);return col*smoothstep(0.,.03,min(e.x,e.y));}
`,
};
