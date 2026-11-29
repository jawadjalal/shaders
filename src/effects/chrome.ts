import type { Effect } from '../core';

/** Liquid chrome: the photo's tones become a flowing mirror. Banding after paper-design/shaders' liquid metal (Apache-2.0). */
export const chrome: Effect = {
  id: 'chrome',
  name: 'Liquid chrome',
  kind: 'base',
  params: [
    { id: 'depth', label: 'Depth', value: 0.5 },
    { id: 'flow', label: 'Flow', value: 0.5 },
    { id: 'tint', label: 'Tint', value: 0.25 },
  ],
  glsl: `
float H(vec2 u){vec2 a=vec2(R.x/R.y,1),p=u*a*1.1+seed(),o=orbit(.35,1.);
vec2 q=p+(.6+P.y*1.4)*vec2(noise(ROT*p*.6+o),noise(p*.6-o.yx+4.));
return lum(imgL(u+(q-p)*.04,4.5))*.8+1.1*noise(ROT*q*.9-o*.5);}
vec3 fx(vec2 u,vec2 px){
float e=4./R.y,h=H(u);
vec2 n=vec2(H(u+vec2(e,0))-h,H(u+vec2(0,e))-h)/e*.01*(.3+P.x*1.4);
float t=h*1.45+n.y*.7-n.x*.3+u.y*.55;
vec3 c=.5+.5*cos(TAU*(t+vec3(0,.012,.024)));
c=pow(c,vec3(1.4));
float sh=pow(max(0.,1.-length(n-vec2(.15,.35))*1.4),6.);
c=mix(vec3(lum(c)),c,.5)*vec3(.93,.95,.97)+sh*.35;
vec3 tint=img(u);
return mix(c,c*(.35+tint*1.3),P.z);}
`,
};
