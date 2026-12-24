// Extra finishes for Blood XR's liquid shader. All sampling is in vessel space.
// Negative capture radii are reserved for these untextured materials.
export const DRINK_FINISH = `
#if SHADE == LIQUID
highp vec3 tapHash(highp vec2 p) {
  highp vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1077, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
vec3 tapReflect(vec3 n, vec3 v) {
  vec3 r = reflect(-v, n);
  float strip = smoothstep(0.944,0.978,abs(r.x)) * (1.0-smoothstep(0.06,0.38,abs(r.y)));
  float window = smoothstep(0.958,0.99,dot(r,vec3(-0.477,0.826,0.3)));
  vec3 gleam = vec3(8.0,6.7,4.7)*window + vec3(3.1,3.8,5.0)*strip;
  return min(around(r,0.1),vec3(6.0))*0.32+gleam;
}
vec3 tapFinish(vec3 base, vec3 n, vec3 v, inout float alpha) {
  float nv = clamp(dot(n,v),0.0,1.0);
  float fres = pow(1.0-nv,3.0);
  float kind = -m_params.w;
  vec3 reflection = tapReflect(n,v);
  if (kind < 1.5) {
    // Glass. The vertical streaks are reflections of two tall softboxes.
    float frame = smoothstep(0.978,0.996,abs(dot(n,vec3(0.68,0.04,0.732))));
    float trim = 1.0-smoothstep(0.012,0.033,abs(v_uv.y-0.78));
    highp vec2 uv = v_uv*vec2(33.0,37.0);
    highp vec3 rnd = tapHash(floor(uv));
    vec2 p = fract(uv)-0.5-(rnd.xy-0.5)*0.54;
    p.y *= mix(0.61,1.0,rnd.x);
    float size = 0.035+0.145*rnd.z;
    float softness = clamp(length(fwidth(uv))*0.3,0.012,0.28);
    float bead = (1.0-smoothstep(size-softness,size+softness,length(p)))*step(0.65,rnd.z);
    bead *= 1.0-smoothstep(0.15,0.27,softness);
    float dotLight = 1.0-smoothstep(0.02,0.10,length(p-vec2(-0.045,0.045)));
    float shine = frame*0.68 + fres*0.85 + 0.2*trim;
    alpha = clamp(alpha+shine*0.46+bead*0.32+0.06*length(reflection),0.04,0.89);
    return base*0.46+reflection*0.47+vec3(1.6,1.85,2.2)*(shine+bead*dotLight*2.4);
  }
  if (kind < 2.5) {
    // Graduated absorption, a bright caustic foot and backlit rim.
    float h = clamp(v_uv.y,0.0,1.0);
    float band = exp2(-32.0*abs(h-0.06));
    float edge = pow(1.0-nv,1.45);
    vec3 light = base*(1.35+1.25*h+1.7*band+2.1*edge);
    light *= mix(vec3(1.0),vec3(1.9,0.4+0.56*h,0.23),smoothstep(0.22,0.48,base.r-base.g));
    vec3 amber = mix(light,light*light/(vec3(0.57)+light),0.52-0.25*h);
    alpha = mix(alpha,0.99,edge*0.72);
    return amber*1.08+lit(base*0.3,n,v)*0.49+reflection*(0.04+fres*0.55)+m_emissive.rgb;
  }
  if (kind < 3.5) {
    // Pores follow the froth, fading smoothly below pixel size.
    highp vec2 p = vec2(v_from.x+v_from.y*0.6,v_from.z+v_from.y)*270.0;
    highp vec3 rnd = tapHash(floor(p));
    vec2 dp = fract(p)-0.5-(rnd.xy-0.5)*0.33;
    float hole = (1.0-smoothstep(0.07,0.3,length(dp)))*rnd.z;
    hole *= 1.0-smoothstep(0.15,1.05,length(fwidth(p)));
    return (base*2.85 + lit(base*0.45,n,v))*(1.0-0.52*hole)+reflection*0.05;
  }
  alpha = mix(alpha,0.96,fres);
  return lit(base*0.6,n,v)+vec3(0.22,0.29,0.38)+reflection*(0.5+fres);
}
#endif
`;

