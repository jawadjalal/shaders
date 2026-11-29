import type { Effect } from '../core';

/** Water caustics: the photo under moving water, light netting across it. After paper-design/shaders' water (Apache-2.0). */
export const caustics: Effect = {
  id: 'caustics',
  name: 'Water caustics',
  kind: 'base',
  params: [
    { id: 'scale', label: 'Scale', value: 0.35 },
    { id: 'light', label: 'Light', value: 0.55 },
    { id: 'refract', label: 'Refract', value: 0.5 },
  ],
  glsl: `
float cz(vec2 p){float c=0.;
for(int i=0;i<3;i++){float k=float(i);vec2 o=orbit(.6+.25*k,float(i+1));
c+=pow(1.-abs(noise(p*(1.+k*.55)+o+k*7.3)*1.6),7.);p=ROT*p;}return c;}
vec3 fx(vec2 u,vec2 px){
vec2 p=u*vec2(R.x/R.y,1)*(2.+P.x*7.)+seed();
float e=.015,c=cz(p);
vec2 g=vec2(cz(p+vec2(e,0))-c,cz(p+vec2(0,e))-c)/e;
vec3 col=img(u+g*.0018*(.2+P.z*1.6));
col=col*vec3(.86,.95,.97)+vec3(0,.012,.02);
return col*(1.-.18*P.y)+c*c*(.12+P.y*.4)*vec3(1,.99,.93);}
`,
};
