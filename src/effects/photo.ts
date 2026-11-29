import type { Effect } from '../core';

/** The photo itself, slowly drifting. The ground for any finish. */
export const photo: Effect = {
  id: 'photo',
  name: 'Photo',
  kind: 'base',
  params: [
    { id: 'zoom', label: 'Zoom', value: 0.15 },
    { id: 'drift', label: 'Drift', value: 0.4 },
    { id: 'contrast', label: 'Contrast', value: 0.35 },
  ],
  glsl: `
vec3 fx(vec2 u,vec2 px){
float z=1.06+P.x*.6;
vec2 c=(u-.5)/z+(seed()/140.-.5)*.04*(z-1.)+orbit(.025*P.y,1.)/z;
vec3 col=img(c+.5);
return (col-.5)*(.8+P.z*.9)+.5;}
`,
};
