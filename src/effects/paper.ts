import type { Effect } from '../core';

/** Paper: the photo printed on crumpled, fibrous stock, lit by a light that circles once per loop. After paper-design/shaders' paper texture (Apache-2.0). */
export const paper: Effect = {
  id: 'paper',
  name: 'Paper',
  kind: 'base',
  inks: true,
  params: [
    { id: 'crumple', label: 'Crumple', value: 0.5 },
    { id: 'fibre', label: 'Fibre', value: 0.45 },
    { id: 'ink', label: 'Ink', value: 0.8 },
  ],
  glsl: `
float cr(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*(1.-abs(noise(p)));p=p*2.13+3.1;a*=.5;}return s;}
vec3 fx(vec2 u,vec2 px){
vec2 p=u*vec2(R.x/R.y,1)*2.2+seed();
float e=.004,h=cr(p);
vec2 n=vec2(cr(p+vec2(e,0))-h,cr(p+vec2(0,e))-h)/e*(.05+P.x*.25);
vec3 L=normalize(vec3(orbit(1.,1.),1.6));
float l=dot(normalize(vec3(-n,1)),L);
vec2 fq=px/D;float fb=noise(fq*vec2(.9,.12))*.5+noise(fq*vec2(.13,.7)+9.)*.5;
vec3 ink=img(u+n*.003);
vec3 c=K[0]*mix(vec3(1),ink,.25+P.z*.72);
c*=.82+.3*l;
return c-fb*.045*P.y;}
`,
};
