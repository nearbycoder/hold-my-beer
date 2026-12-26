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
    alpha = clamp(alpha*0.55+shine*0.46+bead*0.32+0.035*length(reflection),0.03,0.89);
    return mix(base,vec3(1.0),0.5)*1.15+reflection*0.55+vec3(1.6,1.85,2.2)*(shine+bead*dotLight*2.4);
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
    // Threads of fizz climb the wall, each on its own track.
    highp vec2 up = vec2(v_uv.x*30.0,v_uv.y*12.0);
    highp float track = floor(up.x);
    highp vec3 tr = tapHash(vec2(track,7.0));
    up.y = up.y*(0.8+0.5*tr.y)-e_lamp_color.w*(0.9+0.9*tr.z)+tr.x*9.0;
    highp vec3 one = tapHash(vec2(track,floor(up.y)));
    vec2 fp = vec2(fract(up.x)-0.5-(one.x-0.5)*0.34,(fract(up.y)-0.5)*2.1);
    float fizz = 0.10+0.05*h+0.08*one.z;
    float near = 1.0-smoothstep(0.10,0.42,max(fwidth(up.x),fwidth(up.y)));
    float bubble = (1.0-smoothstep(fizz*0.7,fizz*1.25,length(fp)))*step(0.55,tr.x)*step(0.30,one.y)*near*(1.0-smoothstep(0.55,0.95,edge));
    amber += light*(0.9*bubble)+vec3(2.2,1.8,1.0)*bubble*(1.0-smoothstep(0.0,fizz*0.55,length(fp-vec2(-0.02,0.03))));
    return amber*1.08+lit(base*0.3,n,v)*0.49+reflection*(0.04+fres*0.55)+m_emissive.rgb;
  }
  if (kind < 3.5) {
    if (v_uv.y > 1.5) {
      // Lace: rings of old froth, torn into holes that grow as it dries.
      float left = v_uv.y-2.0;
      highp vec3 q = v_from;
      float around_ = atan(q.x,q.z);
      // Two sizes of hole, each row shifted, so no lattice shows.
      float wander = 0.35*sin(around_*4.0+q.y*60.0)+0.2*sin(around_*11.0);
      highp vec2 c = vec2(around_*5.0+wander,q.y*105.0+wander*1.6);
      c.x += 0.5*mod(floor(c.y),2.0);
      highp vec3 r1 = tapHash(floor(c)+3.0);
      float big = length((fract(c)-0.5-(r1.xy-0.5)*0.62)*vec2(1.0,0.86));
      highp vec2 c2 = vec2(around_*14.0-wander,q.y*290.0+wander);
      c2.x += 0.5*mod(floor(c2.y),2.0);
      highp vec3 r2 = tapHash(floor(c2)+11.0);
      float small = length(fract(c2)-0.5-(r2.xy-0.5)*0.5);
      float open = mix(0.66,0.20,left);
      float body = smoothstep(open*r1.z+0.02,open*r1.z+0.16,big)*mix(1.0,smoothstep(0.10,0.34,small*(0.6+r2.z)),0.65);
      // What is left hangs in legs that thin towards the top.
      float leg = 0.5+0.5*sin(around_*17.0+4.0*sin(around_*5.0));
      body *= mix(1.0,leg,(1.0-left)*0.75)*(1.0-smoothstep(0.55+0.4*leg,1.0,v_uv.x));
      alpha = clamp(body*(0.12+0.85*left)*0.82,0.0,0.88);
      return base*2.3+lit(base*0.35,n,v);
    }
    // Pores follow the froth, fading smoothly below pixel size.
    highp vec2 p = vec2(v_from.x+v_from.y*0.6,v_from.z+v_from.y)*270.0;
    highp vec3 rnd = tapHash(floor(p));
    vec2 dp = fract(p)-0.5-(rnd.xy-0.5)*0.33;
    float hole = (1.0-smoothstep(0.07,0.3,length(dp)))*rnd.z;
    hole *= 1.0-smoothstep(0.15,1.05,length(fwidth(p)));
    // Froth is lumpy: soft heaps with shade between them, and a few big bubbles that sit on top.
    highp vec2 heap = v_from.xz*vec2(150.0,150.0)+v_from.y*90.0;
    float lump = 0.5+0.25*(sin(heap.x+1.7*sin(heap.y*0.7))+sin(heap.y*1.13+1.9*sin(heap.x*0.61)));
    highp vec2 b = vec2(v_from.x+v_from.y*0.4,v_from.z-v_from.y*0.7)*92.0;
    highp vec3 br = tapHash(floor(b)+5.0);
    vec2 bp = fract(b)-0.5-(br.xy-0.5)*0.4;
    float size = 0.16+0.22*br.z;
    float seen = (1.0-smoothstep(0.2,0.8,length(fwidth(b))))*step(0.52,br.x);
    float ring = smoothstep(size*0.55,size*0.92,length(bp))*(1.0-smoothstep(size*0.92,size*1.12,length(bp)))*seen;
    float wink = (1.0-smoothstep(0.02,0.09,length(bp-vec2(-0.06,0.07))))*seen;
    float side = 1.0-smoothstep(0.35,0.85,n.y);
    // The beer under it shines up through the thin lower edge.
    vec3 gold = vec3(1.0,0.62,0.20);
    vec3 cream = mix(base,vec3(dot(base,vec3(0.34))),-0.35);
    cream *= vec3(1.16,1.0,0.76);
    vec3 warm = mix(cream,cream*gold,side*(1.0-v_uv.x)*0.75);
    // Keep a golden shadow under the rising collar even in very bright sets.
    float shade = (0.74+0.36*lump)*(1.0-0.54*hole)*(1.0-0.32*ring);
    shade *= 1.0-0.46*side*(1.0-v_uv.x);
    return (warm*6.5+lit(warm*0.7,n,v))*shade+vec3(2.2)*wink+reflection*0.05;
  }
  if (kind > 5.5) {
    // A falling thread or drop. Light goes straight through the middle and bends round the edge.
    float edge = pow(1.0-nv,1.7);
    vec3 thin = mix(base,vec3(1.5,1.25,0.8)*dot(base,vec3(0.4,0.5,0.1))*1.6,0.35);
    alpha = clamp(0.26+0.62*edge+0.25*fres,0.0,0.94);
    return thin*(0.85+1.7*edge)+reflection*(0.55+0.7*fres);
  }
  if (kind > 4.5) {
    // Beer on a counter: thin and dark in the middle, a bright lip where it curls up at the edge.
    float lip = smoothstep(0.62,0.95,v_uv.y);
    alpha = mix(0.26,0.70,lip)*alpha;
    return base*(0.62+1.5*lip)+reflection*(0.30+fres*0.9)+vec3(0.9,0.75,0.45)*lip*0.25;
  }
  alpha = mix(alpha,0.96,fres);
  return lit(base*0.6,n,v)+vec3(0.22,0.29,0.38)+reflection*(0.5+fres);
}
#endif
`;

