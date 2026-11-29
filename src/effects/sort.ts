import type { Effect } from '../core';

/** Pixel sort: runs of bright pixels are sorted into streaks. A one-pass approximation: each pixel finds its run's ends and takes its place in the sorted gradient. The threshold breathes once per loop. */
export const sort: Effect = {
  id: 'sort',
  name: 'Pixel sort',
  kind: 'finish',
  params: [
    { id: 'threshold', label: 'Threshold', value: 0.3 },
    { id: 'length', label: 'Length', value: 0.55 },
    { id: 'angle', label: 'Angle', value: 0.75 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
float th=.15+P.x*.7+.06*sin(T),an=P.z*3.1416;
vec2 d=vec2(cos(an),sin(an))*D*(1.5+P.y*2.)/R;
vec3 c=texture(I,u).rgb;if(lum(c)<th)return c;
vec2 s=u,e=u;int a=0,b=0;
for(int i=0;i<40;i++){vec2 q=s-d;if(lum(textureLod(I,q,1.).rgb)<th||q.y<0.||q.y>1.||q.x<0.||q.x>1.)break;s=q;a++;}
for(int i=0;i<40;i++){vec2 q=e+d;if(lum(textureLod(I,q,1.).rgb)<th||q.y<0.||q.y>1.||q.x<0.||q.x>1.)break;e=q;b++;}
vec3 cs=textureLod(I,s,2.).rgb,ce=textureLod(I,e,2.).rgb;
bool o=lum(cs)<lum(ce);
return mix(o?cs:ce,o?ce:cs,float(a)/max(1.,float(a+b)));}
`,
};
