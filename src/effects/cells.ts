import type { Effect } from '../core';

/** Cells: a moving Voronoi mosaic, each cell filled from the photo under its seed. */
export const cells: Effect = {
  id: 'cells',
  name: 'Cells',
  kind: 'base',
  params: [
    { id: 'size', label: 'Size', value: 0.45 },
    { id: 'edge', label: 'Edge', value: 0.35 },
    { id: 'motion', label: 'Motion', value: 0.5 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
vec2 a=vec2(R.x/R.y,1);float sc=5.+(1.-P.x)*42.;vec2 p=u*a*sc,ip=floor(p),best=vec2(0);
float d1=9.,d2=9.;
for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=ip+vec2(i,j),h=hash2(c);
vec2 pt=c+.5+(h-.5)*.7+vec2(cos(T+TAU*h.x),sin(T+TAU*h.y))*.22*P.z;
float d=length(p-pt);if(d<d1){d2=d1;d1=d;best=pt;}else if(d<d2)d2=d;}
vec3 col=imgL(best/sc/a,1.5);
float e=smoothstep(0.,.03+.12*P.y,d2-d1);
return col*mix(.12,1.,e)*(1.04-.12*d1);}
`,
};
