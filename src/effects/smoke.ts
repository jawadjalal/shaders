import type { Effect } from '../core';

/** Smoke: domain-warped noise (after Inigo Quilez's warping article) drifts the photo through a veil. */
export const smoke: Effect = {
  id: 'smoke',
  name: 'Smoke',
  kind: 'base',
  params: [
    { id: 'drift', label: 'Drift', value: 0.5 },
    { id: 'density', label: 'Density', value: 0.55 },
    { id: 'scale', label: 'Scale', value: 0.35 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
vec2 p=u*vec2(R.x/R.y,1)*(.7+P.z*1.8)+seed();
vec2 q=vec2(fbm(p),fbm(p+vec2(5.2,1.3)));
vec2 r=vec2(fbm(p+1.3*q+vec2(1.7,9.2)),fbm(p+1.3*q+vec2(8.3,2.8)));
float d=fbm(p+1.4*r)*.5+.5;
vec3 col=img(.5+(u-.5)*.94+r*.03*P.x)*(1.-.35*P.y);
float w=smoothstep(.42,.88,d)*(.25+P.y*.75);
return mix(col,vec3(lum(col))*.5+.5,w);}
`,
};
