import type { Effect } from '../core';

/** ASCII: each cell becomes a glyph from the ramp " .:-+=*%@#", by tone. The ramp and the dark-glass and paper looks come from opencoredev/asciicn (MIT); the glyphs are 5x5 bitmaps so no font or atlas is needed. */
export const ascii: Effect = {
  id: 'ascii',
  name: 'ASCII',
  kind: 'finish',
  inks: true,
  params: [
    { id: 'cell', label: 'Cell', value: 0.3 },
    { id: 'contrast', label: 'Contrast', value: 0.5 },
    { id: 'colour', label: 'Colour', value: 0 },
  ],
  glsl: `
const int GL[10]=int[10](0,4,131200,14336,145536,459200,703136,27070835,15261199,11512810);
vec3 fx(vec2 u,vec2 px){
float cs=floor((6.+P.x*18.)*D+.5);vec2 c=floor(px/cs),f=fract(px/cs);
vec3 s=textureLod(I,(c+.5)*cs/R,log2(cs)).rgb;
float l=ct(lum(s),.8+P.y*1.8);bool dk=lum(K[0])<lum(K[1]);
int g=GL[int(clamp(dk?l:1.-l,0.,1.)*9.+.5)];
ivec2 b=ivec2(floor(f*6.-.5));
float on=(b.x<0||b.y<0||b.x>4||b.y>4)?0.:float((g>>(24-((4-b.y)*5+b.x)))&1);
vec3 ink=mix(K[1],s*1.25+.05,P.z);
return mix(K[0],ink,on);}
`,
};
