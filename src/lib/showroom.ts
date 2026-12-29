// The 3D showroom: a car on a measuring turntable, and the driver's seat behind one click.
// Plain Three.js with no framework in it. The React side is components/Showroom.tsx.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export const PAINTS = { green: ["#06402a", 0.72], silver: ["#b9bdbd", 0.85], graphite: ["#1d2023", 0.7], red: ["#8a0a10", 0.6], blue: ["#0d2b66", 0.6], sand: ["#b89b6a", 0.7] } as const;
export const TRIMS = { cognac: "#6a3d22", ivory: "#d9cfbd", green: "#0c4a35", black: "#17181a" } as const;
export type Paint = keyof typeof PAINTS; export type Trim = keyof typeof TRIMS;
export type View = "front" | "side" | "rear" | "wheel";
export type Mode = "out" | "in" | "moving";
export type Opts = { url: string; still?: boolean; phone?: boolean; dpr?: number; manual?: boolean; keep?: boolean; onAngle?: (deg: number) => void; onMode?: (m: Mode) => void; onSpeed?: (kmh: number) => void; onSpot?: (name: Spot, x: number, y: number, seen: boolean) => void; onProgress?: (p: number) => void };

/** Points on the car that the page can pin a button to: position, and which way they face. */
const SPOTS = { seat: [[0.98, 0.66, 0.12], [1, 0.1, 0]], wheel: [[1.1, 0.38, 1.49], [1, 0, 0.1]] } as const; export type Spot = keyof typeof SPOTS;
/** Everything that belongs to one particular car. A different model needs its own numbers here, and nothing else in this file.
 *  Metres, front towards +z, left side +x. `up` is the hinge axis in the door's own parent, leaning in a little so the door also rises. */
const CAR = {
  doors: [["BodyDoorLColor1", -1, [-0.1, 0, 1]], ["BodyDoorRColor1", 1, [0.1, 0, 1]]], swing: 1.12, out: 0.045,
  wheels: ["WheelFrontL", "WheelFrontR", "WheelRearL", "WheelRearR"], steering: "InteriorSteeringCylinder",
  seat: [0, 0.985, 0.3], stand: [3.15, 1.42, -1.25], step: [1.85, 1.3, -0.72], sill: [0.92, 1.06, -0.2],
} as const;
/** The way in, as parts of 0..1: walk up, door opens, step in and sit, door shuts. Leaving plays it backwards. */
const WALK = [0, 0.3], OPEN = [0.16, 0.44], SIT = [0.4, 0.8], SHUT = [0.8, 0.96], T_IN = 6.2;
const part = (x: number, [a, b]: number[]) => T.MathUtils.clamp((x - a) / (b - a), 0, 1);
/** A door leaves the latch first, then swings and settles against its stop. */
const swing = (k: number) => (k <= 0 ? 0 : k < 0.14 ? 0.05 * T.MathUtils.smoothstep(k, 0, 0.14) : 0.05 + 0.95 * (1 - Math.pow(1 - (k - 0.14) / 0.86, 3) * Math.cos((k - 0.14) * 2.6)));
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const VIEWS: Record<View, { yaw: number; pitch: number; zoom: number; at: [number, number, number] }> = {
  front: { yaw: 0.62, pitch: 0.17, zoom: 1, at: [0, 0.46, 0] }, side: { yaw: 1.571, pitch: 0.1, zoom: 0.97, at: [0, 0.46, 0] },
  rear: { yaw: 2.6, pitch: 0.2, zoom: 0.98, at: [0, 0.46, 0] }, wheel: { yaw: 1.08, pitch: 0.06, zoom: 0.36, at: [0.95, 0.42, 1.35] },
};

/** A photo studio made of light panels, used only for reflections: long soft boxes give car paint its shape. */
function studio(r: T.WebGLRenderer, night: boolean) {
  const s = new T.Scene(), p = new T.PMREMGenerator(r), k = night ? 0.16 : 1;
  const room = new T.Mesh(new T.SphereGeometry(20, 32, 24), new T.ShaderMaterial({ side: T.BackSide, uniforms: { k: { value: k } }, vertexShader: "varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 d;uniform float k;void main(){float h=d.y;vec3 c=mix(vec3(.17,.175,.175),vec3(.40,.41,.405),smoothstep(-.02,.75,h));c=mix(vec3(.36,.37,.36),c,smoothstep(-.30,-.02,h));c*=1.-.86*exp(-pow((h-.03)*8.,2.));gl_FragColor=vec4(c*k,1.);}" }));
  s.add(room);
  const box = (w: number, h: number, pos: T.Vector3, i: number, tint = "#ffffff") => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(i), side: T.DoubleSide })); m.position.copy(pos); m.lookAt(0, 0, 0); s.add(m); };
  if (night) { box(1.8, 14, V(-6, 8, 0), 7, "#e6f5ec"); box(1.8, 14, V(6, 8, 0), 7, "#e6f5ec"); box(0.7, 14, V(0, 11, 0), 6, "#e6f5ec"); box(11, 0.7, V(0, 3, -12), 5, "#ffdca4"); box(11, 0.6, V(0, 2.6, 12), 4, "#c6ecd9"); }
  else { box(2.6, 16, V(-6.5, 9, 0), 8.5); box(2.6, 16, V(6.5, 9, 0), 8.5); box(1.1, 16, V(0, 11.5, 0), 10); box(13, 0.9, V(0, 4.2, 13), 5); box(13, 0.9, V(0, 4.2, -13), 5); box(0.5, 9, V(-13, 3.4, 4), 3.4); box(0.5, 9, V(13, 3.4, 4), 3.4); }
  const t = p.fromScene(s, night ? 0.012 : 0.004, 0.1, 60, { size: 512 }).texture; p.dispose(); return t;
}

/** The turntable's face: 360 marks, one per degree, like the scale on a measuring caliper. */
function scaleFace(size: number) {
  const c = document.createElement("canvas"); c.width = c.height = size; const x = c.getContext("2d")!, m = size / 2;
  x.fillStyle = "#9fa3a1"; x.fillRect(0, 0, size, size); x.translate(m, m);
  for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(0, 0, m * (0.05 + i * 0.031), 0, 7); x.strokeStyle = `rgba(255,255,255,${i % 2 ? 0.16 : 0.05})`; x.lineWidth = size / 340; x.stroke(); }
  x.beginPath(); x.arc(0, 0, m * 0.905, 0, 7); x.strokeStyle = "#15181a"; x.lineWidth = size / 900; x.stroke();
  x.fillStyle = "#15181a"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `${size / 62}px Michroma, sans-serif`;
  for (let d = 0; d < 360; d++) { x.save(); x.rotate((d * Math.PI) / 180); const L = d % 10 === 0 ? 0.052 : d % 5 === 0 ? 0.034 : 0.019; x.fillRect(-size / 2600, -m * 0.985, size / 1300, m * L); if (d % 30 === 0) { x.translate(0, -m * 0.873); x.rotate(Math.PI); x.fillText(String(d), 0, 0); } x.restore(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

const DOME_V = "varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const DOME_F = `varying vec3 d;uniform float mixv,t,alpha,bend,dim;
float h(float n){return fract(sin(n)*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec3 v=normalize(d);float y=v.y,a=atan(v.x,v.z);
 vec3 room=mix(vec3(.66,.67,.665),vec3(.93,.935,.93),smoothstep(-.05,.55,y));
 float fin=abs(fract(a*7.0)-.5);room*=1.-.10*smoothstep(.06,.0,fin)*smoothstep(.62,.1,y)*smoothstep(-.02,.05,y);
 float strip=smoothstep(.035,.02,abs(fract(a*2.2282+.5)-.5))*smoothstep(.02,.1,y)*smoothstep(.72,.45,y);room+=strip*.5;
 room=mix(room,vec3(.60,.61,.605),smoothstep(.015,-.03,y));
 float s=max(y,0.);vec3 sky=mix(vec3(.98,.72,.40),vec3(.46,.55,.42),smoothstep(0.,.14,s));sky=mix(sky,vec3(.085,.20,.17),smoothstep(.08,.36,s));sky=mix(sky,vec3(.012,.035,.035),smoothstep(.28,.9,s));
 sky*=mix(.42,1.,smoothstep(3.1,.2,abs(a-.35)));sky+=vec3(1.,.75,.42)*exp(-dot(vec2((a-.35)*2.2,s*7.),vec2((a-.35)*2.2,s*7.)))*.55;
 vec2 g=vec2(a*90.,y*110.);float st=step(.992,h2(floor(g)))*smoothstep(.45,.0,length(fract(g)-.5));sky+=st*smoothstep(.3,.7,s)*(.5+.5*sin(t*2.+h2(floor(g))*40.));
 float aa=a+bend*.25;
 float m1=.055+.05*n1(aa*4.+3.)+.018*n1(aa*17.);float m2=.028+.034*n1(aa*7.+9.)+.010*n1(aa*31.);
 sky=mix(sky,vec3(.24,.29,.235),smoothstep(m1+.004,m1-.004,y));sky=mix(sky,vec3(.035,.062,.052),smoothstep(m2+.003,m2-.003,y));
 sky=pow(sky,vec3(1.45))*1.12;room*=mix(1.,.035+.05*strip,dim);room+=vec3(.05,.085,.07)*dim*exp(-abs(y)*9.);vec3 c=mix(room,sky,mixv);gl_FragColor=vec4(c,alpha);
 #include <colorspace_fragment>
}`;
const BEND = "float bendX(float z){return bend*z*z*.0011;}float hill(float z){return sin(z*.012+dist*.012)*min(z*z*.00006,1.1)*.8;}";
const ROAD_V = `uniform float bend,dist;varying vec2 w;varying float fz;${BEND}void main(){vec3 p=position;w=vec2(p.x,p.z);p.x+=bendX(p.z);p.y+=hill(p.z);vec4 m=modelViewMatrix*vec4(p,1.);fz=-m.z;gl_Position=projectionMatrix*m;}`;
const ROAD_F = `varying vec2 w;varying float fz;uniform float dist,alpha,lamp,beam;
float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float n2(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){float z=w.y+dist,x=w.x;float g=n2(vec2(x*9.,z*2.2))*.5+n2(vec2(x*2.,z*.35))*.5;
 vec3 c=vec3(.022,.028,.027)*(.75+.6*g);
 float on=smoothstep(4.9,4.75,abs(x-1.75));vec3 grass=vec3(.014,.026,.018)*(.6+.9*n2(vec2(x*1.2,z*.5)));c=mix(grass,c,on);
 float aw=fwidth(x)*.8;float mid=smoothstep(.075+aw,.075-aw,abs(x-1.75))*step(fract(z/9.),.42);
 float ed=smoothstep(.07+aw,.07-aw,abs(abs(x-1.75)-3.45));float line=max(mid,ed);
 float cone=beam*exp(-pow(max(w.y-3.,0.)*.036,1.5))*smoothstep(1.,7.,w.y)*exp(-pow((x-.25)/(2.2+w.y*.10),2.));
 vec3 lit=vec3(1.,.97,.88)*cone;float lz=mod(z+18.,36.)-18.;float pool=exp(-(lz*lz*.016+pow((x+1.2)*.24,2.)))*lamp;
 c+=(c*7.+.012)*lit*1.7+line*(vec3(.10)+lit*.95+vec3(1.,.72,.42)*pool*.6);c+=(c*4.+.016)*vec3(1.,.70,.40)*pool;
 vec3 fog=vec3(.17,.17,.115);c=mix(c,fog,smoothstep(18.,170.,fz)*.92);gl_FragColor=vec4(c,alpha);
 #include <colorspace_fragment>
}`;

export class Showroom {
  r: T.WebGLRenderer; scene = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, 0.03, 260); table = new T.Group(); car = new T.Group(); road = new T.Group();
  mode: Mode = "out"; ready = false; angle = 0; speed = 0; engine = false; night = 0;
  private spin = 0.16; private drag = 0; private view: View = "front"; private yaw = VIEWS.front.yaw; private pitch = VIEWS.front.pitch; private zoom = 1; private at = V(0, 0.46, 0); private free = false;
  private look = { yaw: 0, pitch: -0.05, ty: 0, tp: -0.05 }; private go = 0; private goTo = 0; private from = { p: V(0, 0, 0), q: new T.Quaternion(), fov: 30 };
  private doors = 0; private doorsTo = 0; private doorK = 0; private body?: T.Object3D; private sink = 0; private rock = 0; private rockV = 0; private lean = 0; private gas = false; private brake = false; private dist = 0; private world = 0; private worldTo = 0; private bend = 0; private light = 0; private lightTo = 0; private nightTo = 0; private boot = 0;
  private parts: Record<string, T.Object3D> = {}; private mats: Record<string, T.MeshPhysicalMaterial> = {}; private glass: T.MeshPhysicalMaterial[] = []; private dayEnv!: T.Texture; private nightEnv!: T.Texture;
  private dome!: T.Mesh<T.SphereGeometry, T.ShaderMaterial>; private roadM!: T.ShaderMaterial; private posts!: T.InstancedMesh; private lamps!: T.InstancedMesh; private heads!: T.InstancedMesh; private dash = document.createElement("canvas"); private dashT!: T.CanvasTexture; private dashKey = "";
  private sweep = new T.PointLight("#ffd3a6", 0, 9, 1.6); private glow = new T.PointLight("#8fd8b4", 0, 1.6, 2); private key = new T.DirectionalLight("#ffffff", 1.1); private cabin = new T.HemisphereLight("#ffffff", "#8d8f8c", 0); private ringM!: T.MeshBasicMaterial; private fader: T.Material[] = [];
  private raf = 0; private last = 0; private on = false; private slow = 0; private dpr: number; private w = 1; private h = 1; private lastDeg = -1; private lastKmh = -1; private audio: null | { c: AudioContext; g: GainNode; o: OscillatorNode[]; f: BiquadFilterNode; n: GainNode } = null; muted = false;
  private shadowT?: T.WebGLRenderTarget; private mirror?: { rt: T.WebGLRenderTarget; cam: T.PerspectiveCamera; m: T.ShaderMaterial; mesh: T.Mesh };

  constructor(public canvas: HTMLCanvasElement, public o: Opts) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: !!o.keep });
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 0.92; this.dpr = o.dpr ?? Math.min(devicePixelRatio || 1, o.phone ? 1.75 : 2);
    this.dayEnv = studio(this.r, false); this.nightEnv = studio(this.r, true); this.scene.environment = this.dayEnv;
    this.table.add(this.car); this.scene.add(this.table, this.road, this.key, this.cabin); this.key.position.set(2.5, 6, 3); this.buildTable(); this.buildWorld();
  }

  async load() {
    const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(this.o.url, (e) => this.o.onProgress?.(e.total ? e.loaded / e.total : 0));
    const keep: Record<string, T.MeshPhysicalMaterial> = {};
    g.scene.traverse((n) => {
      if (n.name) this.parts[n.name] = n; const m = n as T.Mesh; if (!m.isMesh) return;
      const src = m.material as T.MeshStandardMaterial, key = src.name;
      m.material = keep[key] ??= this.finish(src, key);
    });
    this.mats = keep; this.body = g.scene; this.car.add(g.scene); this.dashT = new T.CanvasTexture(this.dash); this.dash.width = 1024; this.dash.height = 256; this.dashT.flipY = false; this.dashT.colorSpace = T.SRGBColorSpace;
    if (keep.Dashboard) { keep.Dashboard.emissiveMap = this.dashT; keep.Dashboard.emissive.set("#ffffff"); }
    this.glow.position.set(0, 0.86, 1.18); this.car.add(this.glow, this.sweep);
    this.setPaint("green"); this.setTrim("cognac"); this.contactShadow(); this.drawDash(true); this.ready = true; this.resize(); this.tick(0);
  }
  private finish(s: T.MeshStandardMaterial, name: string) {
    const m = new T.MeshPhysicalMaterial(); T.MeshStandardMaterial.prototype.copy.call(m, s); m.name = name; m.defines = { STANDARD: "", PHYSICAL: "" };
    if (name === "Glass") { m.transparent = true; m.color.set("#0d1512"); m.opacity = 0.42; m.roughness = 0.02; m.metalness = 0; m.depthWrite = false; m.envMapIntensity = 1.25; m.side = T.FrontSide; this.glass.push(m); }
    else if (/^Paint 1/.test(name)) { m.clearcoat = 1; m.clearcoatRoughness = 0.012; m.roughness = 0.3; m.normalMap = null; m.envMapIntensity = 1.1; this.flakes(m); }
    else if (/^Paint 2/.test(name)) { m.color.set("#101213"); m.clearcoat = 0.6; m.roughness = 0.4; m.metalness = 0.4; m.normalMap = null; }
    else if (/^Interior 3/.test(name)) { m.roughness = 0.55; m.sheen = 0.35; m.sheenRoughness = 0.5; m.normalScale?.set(0.55, 0.55); }
    else if (name === "Interior 1" || name === "Interior 2" || name === "Panel Sides" || name === "Panel") { m.color.set("#121415"); m.roughness = 0.62; m.emissiveMap = null; m.emissive.set(0); }
    else if (name === "Floormat") m.color.set("#0b0c0c");
    else if (name === "Mechanical") m.color.set("#141617");
    else if (name === "Rim1") { m.color.set("#0b0c0d"); m.metalness = 0.6; m.roughness = 0.3; }
    else if (name === "Rim2") { m.color.set("#c9cbca"); m.roughness = 0.16; }
    else if (name === "Mirror") { m.color.set("#dfe3e2"); m.metalness = 1; m.roughness = 0.02; m.emissiveMap = null; m.emissive.set(0); }
    else if (name === "License") m.emissive.set(0);
    if (/Hardware|Rim|Panel/.test(name)) { m.emissiveMap = null; m.emissive.set(0); }
    return m;
  }

  /** Metallic paint: tiny flakes under the lacquer that each catch the light at their own angle, and fade out with distance. */
  private flakes(m: T.MeshPhysicalMaterial) {
    m.onBeforeCompile = (h) => {
      h.vertexShader = h.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFl=position;");
      h.fragmentShader = h.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vFl;vec3 fl3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nvec3 flp=vFl*620.;float flw=length(fwidth(flp));vec3 flr=fl3(floor(flp))-.5;normal=normalize(normal+flr*.30*smoothstep(2.2,.35,flw));")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.24,.5);");
    };
    m.customProgramCacheKey = () => "flakes";
  }

  /** The car seen from under the floor, laid softly over the polished turntable. */
  private buildMirror(mat: T.MeshStandardMaterial) {
    if (this.o.phone) return; const rt = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples: 2 }), cam = new T.PerspectiveCamera(), u = { map: { value: rt.texture }, res: { value: new T.Vector2(1, 1) }, k: { value: 0 } }; this.floorMirror = { rt, cam, u };
    mat.onBeforeCompile = (h) => { h.uniforms.fmMap = u.map; h.uniforms.fmRes = u.res; h.uniforms.fmK = u.k;
      h.fragmentShader = h.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D fmMap;uniform vec2 fmRes;uniform float fmK;")
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\nif(fmK>.001){vec2 q=gl_FragCoord.xy/fmRes;vec4 m=vec4(0.);float ws=0.;for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++){float w=exp(-float(i*i+j*j)*.16);m+=texture2D(fmMap,q+vec2(float(i),float(j)*1.5)*.0022)*w;ws+=w;}m/=ws;float f=.16+.55*pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);gl_FragColor.rgb=mix(gl_FragColor.rgb,m.rgb/max(m.a,.001),clamp(m.a*f*fmK,0.,1.));}");
    };
  }
  private floorMirror?: { rt: T.WebGLRenderTarget; cam: T.PerspectiveCamera; u: { map: { value: T.Texture }; res: { value: T.Vector2 }; k: { value: number } } };
  private drawMirror() {
    const f = this.floorMirror; if (!f) return; f.u.k.value = this.lite ? 0 : 1 - T.MathUtils.smoothstep(this.go, 0.45, 0.6); if (f.u.k.value < 0.002) return;
    const size = this.r.getDrawingBufferSize(new T.Vector2()), k = 0.5; if (f.rt.width !== Math.round(size.x * k) || f.rt.height !== Math.round(size.y * k)) f.rt.setSize(Math.round(size.x * k), Math.round(size.y * k)); f.u.res.value.copy(size);
    this.cam.updateMatrixWorld(); const flip = new T.Matrix4().makeScale(1, -1, 1); f.cam.projectionMatrix.copy(this.cam.projectionMatrix); f.cam.projectionMatrixInverse.copy(this.cam.projectionMatrixInverse); f.cam.matrixAutoUpdate = false; f.cam.matrixWorldAutoUpdate = false;
    // mirror the world instead of the camera, so that triangles keep their front side
    f.cam.matrixWorld.copy(this.cam.matrixWorld); f.cam.matrixWorldInverse.copy(this.cam.matrixWorldInverse);
    const hid = this.scene.children.filter((x) => x !== this.table && !(x as T.Light).isLight && x.visible).concat(this.table.children.filter((x) => x !== this.car && x.visible)); hid.forEach((x) => (x.visible = false));
    const au = this.table.matrixAutoUpdate; this.table.updateMatrix(); const keep = this.table.matrix.clone(); this.table.matrixAutoUpdate = false; this.table.matrix.premultiply(flip); this.table.matrixWorldNeedsUpdate = true;
    const tm = this.r.toneMapping; this.r.toneMapping = T.NoToneMapping; this.r.setRenderTarget(f.rt); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(this.scene, f.cam); this.r.setRenderTarget(null); this.r.toneMapping = tm;
    this.table.matrix.copy(keep); this.table.matrixAutoUpdate = au; this.table.matrixWorldNeedsUpdate = true; hid.forEach((x) => (x.visible = true));
  }

  private buildTable() {
    const face = scaleFace(this.o.phone ? 1024 : 2048), disc = new T.Mesh(new T.CircleGeometry(3.02, 128), new T.MeshStandardMaterial({ map: face, metalness: 0.35, roughness: 0.36, envMapIntensity: 0.62 }));
    this.buildMirror(disc.material);
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.001; this.table.add(disc);
    const side = new T.Mesh(new T.CylinderGeometry(3.02, 3.02, 0.075, 160, 1, true), new T.MeshStandardMaterial({ color: "#8d918f", metalness: 0.9, roughness: 0.25 })); side.position.y = -0.037; this.table.add(side);
    this.ringM = new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.95 }); const ring = new T.Mesh(new T.TorusGeometry(3.05, 0.011, 8, 200), this.ringM); ring.rotation.x = Math.PI / 2; ring.position.y = -0.066; this.scene.add(ring);
    // the floor fades into the page, so the canvas has no visible edge
    const fl = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: 1 }, n: { value: 0 } }, vertexShader: "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec2 p;uniform float a,n;void main(){float r=length(p);float sh=exp(-pow(max(r-3.0,0.)*2.6,1.1))*.34+exp(-max(r-3.0,0.)*.9)*.10;float lit=n*exp(-pow(max(r-3.02,0.)*1.7,.8))*.5;vec3 c=mix(vec3(.05,.06,.055),vec3(.75,1.,.88),lit/(lit+sh+.001));gl_FragColor=vec4(c,(sh*(1.-n*.5)+lit)*a*smoothstep(8.,4.5,r));}" });
    const floor = new T.Mesh(new T.CircleGeometry(8, 96), fl); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.075; floor.renderOrder = -2; this.scene.add(floor); this.floorM = fl;
  }
  private floorM!: T.ShaderMaterial;

  /** One picture of the car from below, blurred: the soft dark patch that makes it sit on the table. */
  private contactShadow() {
    const S = 512, rt = new T.WebGLRenderTarget(S, S), rt2 = new T.WebGLRenderTarget(S, S), c = new T.OrthographicCamera(-1.75, 1.75, 2.75, -2.75, 0, 0.9), s = new T.Scene(), wasParent = this.car.parent!;
    c.position.set(0, -0.01, 0.24); c.up.set(0, 0, 1); c.lookAt(0, 1, 0.24); const m = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: "varying float y;void main(){vec4 w=modelMatrix*vec4(position,1.);y=w.y;gl_Position=projectionMatrix*viewMatrix*w;}", fragmentShader: "varying float y;void main(){gl_FragColor=vec4(0.,0.,0.,clamp(1.-y*1.15,0.,1.));}" });
    const hid = [this.glow, this.sweep]; hid.forEach((x) => (x.visible = false)); s.add(this.car); s.overrideMaterial = m; const tm = this.r.toneMapping, old = this.r.getRenderTarget(); this.r.toneMapping = T.NoToneMapping; this.r.setClearColor(0, 0); this.r.setRenderTarget(rt); this.r.clear(); this.r.render(s, c); wasParent.add(this.car); s.overrideMaterial = null; hid.forEach((x) => (x.visible = true));
    const q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { m: { value: null }, d: { value: V(0, 0, 0) } }, blending: T.NoBlending, depthTest: false, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 u;uniform sampler2D m;uniform vec3 d;void main(){vec4 c=vec4(0.);float s=0.;for(int i=-6;i<=6;i++){float w=exp(-float(i*i)/16.);c+=texture2D(m,u+d.xy*float(i))*w;s+=w;}gl_FragColor=c/s;}" })), qs = new T.Scene(), qc = new T.Camera(); qs.add(q); q.frustumCulled = false; const qm = q.material;
    let a = rt, b = rt2; for (const k of [1, 1, 2.2, 2.2, 1, 1]) { qm.uniforms.m.value = a.texture; const horiz = [0, 2, 4].includes([1, 1, 2.2, 2.2, 1, 1].indexOf(k)); void horiz; for (const dir of [V(k / S, 0, 0), V(0, k / S, 0)]) { qm.uniforms.m.value = a.texture; qm.uniforms.d.value = dir; this.r.setRenderTarget(b); this.r.clear(); this.r.render(qs, qc); [a, b] = [b, a]; } }
    this.r.setRenderTarget(old); this.r.toneMapping = tm; this.shadowT = a; b.dispose(); m.dispose(); qm.dispose();
    const pl = new T.Mesh(new T.PlaneGeometry(3.5, 5.5), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: a.texture } }, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 u;uniform sampler2D m;void main(){float a=texture2D(m,vec2(1.-u.x,1.-u.y)).a;gl_FragColor=vec4(.01,.015,.013,pow(a,.85)*.92);}" }));
    pl.rotation.x = -Math.PI / 2; pl.position.set(0, 0.004, 0.24); pl.renderOrder = 1; this.table.add(pl);
  }

  /** What the driver sees: first the showroom, then an evening road. */
  private buildWorld() {
    this.dome = new T.Mesh(new T.SphereGeometry(200, 48, 32), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, toneMapped: false, uniforms: { mixv: { value: 0 }, t: { value: 0 }, alpha: { value: 0 }, bend: { value: 0 }, dim: { value: 0 } }, vertexShader: DOME_V, fragmentShader: DOME_F }));
    this.dome.renderOrder = -10; this.dome.visible = false; this.scene.add(this.dome);
    const geo = new T.PlaneGeometry(120, 230, 40, 160); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, 100); const un = { bend: { value: 0 }, dist: { value: 0 }, alpha: { value: 0 }, lamp: { value: 1 }, beam: { value: 1 } };
    this.roadM = new T.ShaderMaterial({ transparent: true, toneMapped: false, uniforms: un, vertexShader: ROAD_V, fragmentShader: ROAD_F }); const plane = new T.Mesh(geo, this.roadM); plane.frustumCulled = false; plane.renderOrder = -5; this.road.add(plane); this.road.visible = false;
    const inst = (g: T.BufferGeometry, n: number, col: string, bright: number, glow = false) => { const m = new T.ShaderMaterial({ transparent: true, toneMapped: false, side: T.DoubleSide, blending: glow ? T.AdditiveBlending : T.NormalBlending, depthWrite: !glow, uniforms: { ...un, col: { value: new T.Color(col).multiplyScalar(bright) } }, vertexShader: `uniform float bend,dist;varying float fz;varying vec2 u;${BEND}void main(){u=uv;vec4 p=instanceMatrix*vec4(position,1.);p.x+=bendX(p.z);p.y+=hill(p.z);vec4 v=modelViewMatrix*p;fz=-v.z;gl_Position=projectionMatrix*v;}`, fragmentShader: `uniform vec3 col;uniform float alpha,beam;varying float fz;varying vec2 u;void main(){${glow ? "float r=length(u-.5)*2.;float a=pow(max(0.,1.-r),2.2);gl_FragColor=vec4(col*a*alpha*smoothstep(170.,90.,fz),a*alpha);" : "vec3 c=mix(col,vec3(.17,.17,.115),smoothstep(18.,170.,fz)*.9);gl_FragColor=vec4(c,alpha);"}\n#include <colorspace_fragment>\n}` });
      const x = new T.InstancedMesh(g, m, n); x.frustumCulled = false; this.road.add(x); return x; };
    const post = new T.BoxGeometry(0.11, 0.9, 0.05); post.translate(0, 0.45, 0); this.posts = inst(post, 44, "#5b605c", 0.55);
    const pole = new T.CylinderGeometry(0.05, 0.08, 7.2, 6); pole.translate(0, 3.6, 0); this.lamps = inst(pole, 7, "#0d1412", 1); this.heads = inst(new T.PlaneGeometry(3.4, 3.4), 7, "#ffb066", 1.5, true); this.cats = inst(new T.PlaneGeometry(0.42, 0.42), 44, "#ffd9a8", 1.4, true);
  }
  private cats!: T.InstancedMesh;

  // ---------- what the page can ask for ----------
  setPaint(p: Paint) { const m = Object.entries(this.mats).find(([k]) => /^Paint 1/.test(k))?.[1]; if (m) { m.color.set(PAINTS[p][0]); m.metalness = PAINTS[p][1]; } this.nudge(); }
  setTrim(p: Trim) { const m = Object.entries(this.mats).find(([k]) => /^Interior 3/.test(k))?.[1]; if (m) { m.color.set(TRIMS[p]); m.sheenColor.set(TRIMS[p]); } this.nudge(); }
  setDoors(open: boolean) { this.doorsTo = open ? 1 : 0; this.nudge(); }
  setLights(on: boolean) { this.lightTo = on ? 1 : 0; this.nudge(); }
  setNight(on: boolean) { this.nightTo = on ? 1 : 0; if (on) this.lightTo = 1; this.nudge(); }
  setView(v: View) { this.view = v; this.free = false; this.spin = 0; this.nudge(); }
  resume() { this.free = false; this.view = "front"; this.spin = this.o.still || this.lite ? 0 : 0.16; }
  enter() { if (this.mode !== "out" || !this.ready) return; this.grab(); this.setMode("moving"); this.goTo = 1; this.spin = 0; this.look.yaw = this.look.ty = 0; this.look.pitch = this.look.tp = -0.05; if (this.o.still) this.go = 0.999; else this.click("open"); this.nudge(); }
  leave() { if (this.mode !== "in") return; this.stopEngine(); this.setMode("moving"); this.goTo = 0; this.worldTo = 0; this.speed = 0; if (this.o.still) this.go = 0.001; this.nudge(); }
  startEngine(sound = true) { if (this.engine) return; this.engine = true; this.boot = 0; this.worldTo = 1; this.lightTo = 1; if (sound) this.startSound(); this.nudge(); }
  stopEngine() { this.engine = false; this.gas = this.brake = false; this.worldTo = 0; this.lightTo = this.nightTo; this.stopSound(); this.nudge(); }
  pedal(k: "gas" | "brake", down: boolean) { if (k === "gas") this.gas = down && this.engine; else this.brake = down; this.nudge(); }
  dragBy(dx: number, dy: number) {
    if (this.mode === "in") { this.look.ty = T.MathUtils.clamp(this.look.ty + dx * 0.0042, -2.5, 2.5); this.look.tp = T.MathUtils.clamp(this.look.tp + dy * 0.0032, -0.75, 0.5); }
    else if (this.mode === "out") { this.free = true; this.drag = dx * 0.0062 * (this.view === "wheel" ? 0.35 : 1); this.angle += this.drag; this.spin = 0; this.pitch = T.MathUtils.clamp(this.pitch + dy * 0.0016, 0.03, 0.62); }
    this.nudge();
  }
  release() { this.spin = T.MathUtils.clamp(this.drag * 42, -3.2, 3.2); this.drag = 0; }
  private setMode(m: Mode) { this.mode = m; this.o.onMode?.(m); }
  private grab() { this.cam.updateMatrixWorld(); this.from = { p: this.cam.position.clone(), q: this.cam.quaternion.clone(), fov: this.cam.fov }; }

  // ---------- every frame ----------
  resize(w = this.canvas.clientWidth, h = this.canvas.clientHeight) { if (!w || !h) return; this.w = w; this.h = h; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.nudge(); }
  start() { if (this.on) return; this.on = true; this.last = 0; const f = (ms: number) => { if (!this.on) return; const dt = this.last ? Math.min(0.05, (ms - this.last) / 1000) : 0.016, raw = this.last ? ms - this.last : 16; this.last = ms; this.tune(raw); this.tick(dt); this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); }
  stop() { this.on = false; cancelAnimationFrame(this.raf); if (this.audio) this.audio.g.gain.value = 0; }
  private lite = false; private dirty = 3; private drawn = "";
  private nudge() { this.dirty = 3; if (!this.on && this.ready && !this.o.manual) requestAnimationFrame(() => !this.on && this.tick(0.016)); }
  /** Slow graphics chip: first fewer pixels, then simpler paint and no idle turning, so nothing is drawn while nothing moves. */
  private tune(ms: number) {
    if (this.lite) return; if (ms > 34) this.slow += ms > 120 ? 6 : 1; else this.slow = Math.max(0, this.slow - 0.25); if (this.slow <= 24) return; this.slow = 0;
    if (this.dpr > 0.85) { this.dpr = Math.max(0.8, this.dpr * 0.72); this.resize(); return; }
    this.lite = true; if (this.mode === "out") this.spin = 0; for (const m of Object.values(this.mats)) { m.clearcoat = 0; m.sheen = 0; m.normalMap = null; m.needsUpdate = true; } this.nudge();
  }
  private still() { const n = (x: number) => x.toFixed(3), k = [this.angle, this.yaw, this.pitch, this.zoom, this.at.x, this.at.y, this.go, this.doors, this.sink, this.light, this.night, this.world, this.dist, this.look.yaw, this.look.pitch, this.look.ty].map(n).join(); const same = k === this.drawn && this.dirty <= 0; this.drawn = k; this.dirty--; return same; }

  tick(dt: number, draw = true) {
    if (!this.ready) return;
    const narrow = this.w / this.h < 0.9 || this.w < 640, v = VIEWS[this.view];
    // turntable
    if (this.mode === "out" && !this.drag) { if (!this.free && this.view === "front" && this.spin) this.spin = damp(this.spin, 0.16, 1.2, dt); else if (this.free) this.spin = damp(this.spin, 0, 1.5, dt); this.angle += this.spin * dt; }
    if (!this.free && (this.view !== "front" || !this.spin)) { const want = Math.round(this.angle / (Math.PI * 2)) * Math.PI * 2; this.angle = damp(this.angle, want, 3.2, dt); }
    this.table.rotation.y = this.angle;
    this.yaw = damp(this.yaw, v.yaw, 3.2, dt); if (!this.free) this.pitch = damp(this.pitch, v.pitch, 3.2, dt); this.zoom = damp(this.zoom, v.zoom, 3.2, dt); this.at.set(damp(this.at.x, v.at[0], 3.2, dt), damp(this.at.y, v.at[1], 3.2, dt), damp(this.at.z, v.at[2], 3.2, dt));
    // in and out of the car
    if (this.go !== this.goTo) { this.go = T.MathUtils.clamp(this.go + Math.sign(this.goTo - this.go) * (dt / T_IN), 0, 1); if (Math.abs(this.go - this.goTo) < 1e-4) { this.go = this.goTo; this.setMode(this.go ? "in" : "out"); if (!this.go) this.resume(); } }
    // the driver's door opens before you step in and shuts once you sit; a door left open by hand shuts too
    const seated = part(this.go, SHUT), walkIn = this.go > 0 && this.go < 1 ? (this.go < SHUT[0] ? swing(part(this.go, OPEN)) : 1 - T.MathUtils.smoothstep(seated, 0, 1) * (0.75 + 0.25 * seated)) : 0;
    this.doorK = T.MathUtils.clamp(this.doorK + Math.sign(this.doorsTo - this.doorK) * Math.min(Math.abs(this.doorsTo - this.doorK), dt / 1.25), 0, 1);
    const open = this.doorsTo ? swing(this.doorK) : T.MathUtils.smoothstep(this.doorK, 0, 1), byHand = open * (1 - T.MathUtils.smoothstep(this.go, 0.02, 0.14)), kept = open * (this.go < OPEN[1] ? 1 : 0); this.doors = byHand;
    CAR.doors.forEach(([name, side, up], n) => {
      const d = this.parts[name], k = n === 0 ? Math.max(kept, walkIn) : byHand; if (!d) return; d.userData.q ??= d.quaternion.clone(); d.userData.p ??= d.position.clone();
      d.quaternion.copy(d.userData.q).premultiply(new T.Quaternion().setFromAxisAngle(V(...(up as unknown as [number, number, number])).normalize(), side * CAR.swing * k)); d.position.copy(d.userData.p); d.position.x -= side * CAR.out * Math.min(1, k * 4);
      const was = d.userData.k ?? 0; if (was <= 0.002 && k > 0.002) this.click("latch"); if (was > 0.012 && k <= 0.012) { this.click("shut"); this.rock += 0.55; } d.userData.k = k;
    });
    // springs: the body sinks when you sit down, rocks when the door shuts, squats and dives with the pedals
    const load = T.MathUtils.smoothstep(this.go, SIT[1] - 0.1, SIT[1] + 0.02), wantY = -0.012 * load, acc = this.engine && this.speed > 0 ? (this.gas && this.speed < 205 ? 1 : this.brake ? -1.3 : 0) : 0;
    this.rockV += ((wantY - this.sink) * 210 - this.rockV * 11 - this.rock * 1.1) * dt; this.rock = damp(this.rock, 0, 16, dt); this.sink += this.rockV * dt; this.lean = damp(this.lean, acc * -0.006, 3, dt);
    if (this.body) { this.body.position.y = this.sink; this.body.rotation.x = this.lean; this.body.rotation.z = -0.004 * load * (1 - seated); }
    CAR.wheels.forEach((name, n) => { const w = this.parts[name]; if (!w) return; w.userData.p ??= w.position.clone(); w.position.copy(w.userData.p); w.position.z -= this.sink; });
    this.light = damp(this.light, this.lightTo, 5, dt); this.night = damp(this.night, this.nightTo, 2.4, dt); this.world = damp(this.world, this.worldTo, 1.5, dt); if (Math.abs(this.world - this.worldTo) < 0.002) this.world = this.worldTo;
    this.place(narrow); this.drive(dt); this.lighting(); this.drawDash();
    if (draw && !(this.lite && !this.engine && this.still())) { this.drawMirror(); this.r.render(this.scene, this.cam); }
    if (this.o.onSpot) for (const k of Object.keys(SPOTS) as Spot[]) { const [p, n] = SPOTS[k], w = V(...(p as unknown as [number, number, number])).applyAxisAngle(V(0, 1, 0), this.angle), d = V(...(n as unknown as [number, number, number])).applyAxisAngle(V(0, 1, 0), this.angle), seen = this.mode === "out" && d.dot(this.cam.position.clone().sub(w).normalize()) > 0.18; w.project(this.cam); this.o.onSpot(k, (w.x * 0.5 + 0.5) * this.w, (0.5 - w.y * 0.5) * this.h, seen); }
    const deg = Math.round((((this.angle * 180) / Math.PI) % 360 + 360) % 360); if (deg !== this.lastDeg) { this.lastDeg = deg; this.o.onAngle?.(deg); }
  }
  private place(narrow: boolean) {
    const fovOut = narrow ? 34 : 27, dist = Math.max(narrow ? 8.5 : 10.4, (narrow ? 2.42 : 3.3) / (Math.tan((fovOut * Math.PI) / 360) * (this.w / this.h))) * this.zoom;
    const cy = Math.cos(this.pitch), out = V(Math.sin(this.yaw) * cy * dist, Math.sin(this.pitch) * dist + this.at.y, Math.cos(this.yaw) * cy * dist); out.x += this.at.x; out.z += this.at.z;
    const e = this.go;
    if (e === 0) { this.cam.position.copy(out); this.cam.fov = fovOut; this.cam.lookAt(this.at); }
    else {
      const seat = V(...(CAR.seat as unknown as [number, number, number])), inW = (p: T.Vector3) => p.applyAxisAngle(V(0, 1, 0), this.angle);
      this.look.yaw += (this.look.ty - this.look.yaw) * 0.16; this.look.pitch += (this.look.tp - this.look.pitch) * 0.16;
      const dir = V(Math.sin(this.look.yaw) * Math.cos(this.look.pitch), Math.sin(this.look.pitch) - 0.07, Math.cos(this.look.yaw) * Math.cos(this.look.pitch)), head = seat.clone().add(V(Math.sin(this.look.yaw) * 0.07, 0, (Math.cos(this.look.yaw) - 1) * -0.03));
      const shake = this.speed / 220; head.y += Math.sin(this.dist * 1.7) * 0.0016 * shake; head.x += Math.sin(this.dist * 0.9) * 0.0012 * shake;
      const end = inW(head.clone()), endT = inW(head.clone().add(dir)), fovIn = narrow ? 84 : 66;
      if (e === 1) { this.cam.position.copy(end); this.cam.lookAt(endT); this.cam.fov = fovIn + this.speed * 0.03; }
      else {
        const P = (p: readonly number[]) => inW(V(p[0], p[1], p[2])), a = this.goTo ? this.from.p : out, k1 = ease(part(e, WALK)), k2 = ease(part(e, SIT)), stand = P(CAR.stand);
        // walk around the car, never through it: distance and angle move separately
        const pa = Math.atan2(a.x, a.z); let pb = Math.atan2(stand.x, stand.z) - pa; pb = Math.atan2(Math.sin(pb), Math.cos(pb)); const ra = Math.hypot(a.x, a.z), rb = Math.hypot(stand.x, stand.z), an = pa + pb * k1, ra1 = T.MathUtils.lerp(ra, rb, k1);
        const path = new T.CatmullRomCurve3([stand, P(CAR.step), P(CAR.sill), end], false, "centripetal"); if (k2 > 0) this.cam.position.copy(path.getPoint(k2)); else this.cam.position.set(Math.sin(an) * ra1, T.MathUtils.lerp(a.y, stand.y, k1), Math.cos(an) * ra1);
        this.cam.position.y += Math.sin(part(e, [0, SIT[1]]) * Math.PI * 9) * 0.006 * Math.sin(part(e, [0, SIT[1]]) * Math.PI);
        const m = new T.Matrix4(), rot = (p: T.Vector3, q: T.Vector3) => new T.Quaternion().setFromRotationMatrix(m.lookAt(p, q, V(0, 1, 0))), q0 = this.goTo ? this.from.q : rot(out, this.at), handle = rot(this.cam.position, inW(V(0.8, narrow ? 0.62 : 0.72, narrow ? 0.42 : 0.12))), wheel = rot(this.cam.position, inW(V(0.1, 0.72, 0.95))), q1 = rot(end, endT);
        this.cam.quaternion.copy(q0.clone().slerp(handle, T.MathUtils.smoothstep(k1, 0, 0.9)).slerp(wheel, T.MathUtils.smoothstep(k2, 0.15, 0.62)).slerp(q1, T.MathUtils.smoothstep(k2, 0.6, 1)));
        // glance at the door as it shuts
        const gl = Math.sin(part(e, [SHUT[0] - 0.02, 0.995]) * Math.PI); if (gl > 0) this.cam.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), 0.95 * gl * gl));
        this.cam.fov = T.MathUtils.lerp(T.MathUtils.lerp(this.goTo ? this.from.fov : fovOut, narrow ? 72 : 44, k1), fovIn, k2);
      }
    }
    // the car sits a little above the middle, so the controls have room below it
    const up = (narrow ? -0.085 : 0.085) * (1 - T.MathUtils.smoothstep(e, 0.05, 0.3)); if (up) this.cam.setViewOffset(this.w, this.h, 0, up * this.h, this.w, this.h); else this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
  }
  private drive(dt: number) {
    if (this.engine) this.boot = Math.min(3, this.boot + dt);
    const top = 214, a = this.gas ? 34 * (1 - Math.pow(this.speed / top, 1.6)) : this.brake ? -78 : this.speed > 0 ? -5.5 : 0; this.speed = T.MathUtils.clamp(this.speed + a * dt, 0, top); if (!this.engine) this.speed = damp(this.speed, 0, 3, dt);
    this.dist += (this.speed / 3.6) * dt; const wantBend = Math.sin(this.dist * 0.0041) * 0.75 + Math.sin(this.dist * 0.0017 + 1) * 0.55; this.bend = damp(this.bend, wantBend * Math.min(1, this.speed / 40), 1.4, dt);
    const st = this.parts[CAR.steering]; if (st) { st.userData.q ??= st.quaternion.clone(); st.quaternion.copy(st.userData.q).multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), 0.30 * T.MathUtils.smoothstep(this.go, 0.45, 0.8) + this.bend * 0.42 * (this.go > 0.5 ? 1 : 0))); }
    const vis = this.go > 0.3; this.dome.visible = vis; const fade = T.MathUtils.smoothstep(this.go, 0.5, 0.74), u = this.dome.material.uniforms; u.alpha.value = fade; u.mixv.value = this.world; u.dim.value = this.night; u.t.value += dt; u.bend.value += this.bend * this.speed * dt * 0.0006; this.dome.rotation.y = this.angle; this.dome.position.copy(this.cam.position); this.dome.position.y -= 0.35;
    this.road.visible = this.world > 0.01 && this.go > 0.5; this.road.rotation.y = this.angle; const w = this.roadM.uniforms; w.alpha.value = this.world; w.dist.value = this.dist; w.bend.value = this.bend; w.beam.value = this.light;
    const M = new T.Matrix4(); if (this.road.visible) {
      for (let i = 0; i < 44; i++) { const s = 9, z = (Math.floor(i / 2) + 1) * s - (this.dist % s) - 6, x = i % 2 ? 6.2 : -2.7; this.posts.setMatrixAt(i, M.makeTranslation(x, 0, z)); const near = this.light * T.MathUtils.smoothstep(z, 2, 14) * (1 - T.MathUtils.smoothstep(z, 90, 170)); this.cats.setMatrixAt(i, M.makeScale(near, near, near).setPosition(x, 0.74, z - 0.06)); }
      for (let i = 0; i < 7; i++) { const z = (i + 1) * 36 - ((this.dist + 18) % 36) - 18; this.lamps.setMatrixAt(i, M.makeTranslation(-4.4, 0, z)); this.heads.setMatrixAt(i, M.makeTranslation(-3.6, 7.0, z)); }
      for (const x of [this.posts, this.lamps, this.heads, this.cats]) x.instanceMatrix.needsUpdate = true;
    }
    // each street lamp washes over the cabin as it passes
    const lz = 18 - ((this.dist + 18) % 36); this.sweep.position.set(-0.75, 1.45, lz * 0.12 + 0.6); this.sweep.intensity = this.world * 2.1 * Math.exp(-lz * lz * 0.02);
    const kmh = Math.round(this.speed); if (kmh !== this.lastKmh) { this.lastKmh = kmh; this.o.onSpeed?.(kmh); } this.sound();
  }
  private lighting() {
    const dark = Math.max(this.night, this.world), inside = T.MathUtils.smoothstep(this.go, 0.55, 0.8); this.scene.environment = dark > 0.5 ? this.nightEnv : this.dayEnv; const edge = Math.abs(dark - 0.5) * 2;
    this.scene.environmentIntensity = (dark > 0.5 ? 1.0 : 1) * (0.35 + 0.65 * edge) * (inside > 0 && this.world > 0.5 ? 0.34 : 1); this.key.intensity = 1.1 * (1 - dark); this.cabin.intensity = inside * (1 - this.world) * (0.9 - 0.72 * this.night) + inside * this.world * 0.10;
    this.glow.intensity = inside * (0.05 + (this.engine ? 0.35 : 0)); this.floorM.uniforms.n.value = this.night * (1 - this.world); this.floorM.uniforms.a.value = 1 - inside * this.world; this.ringM.opacity = 0.35 + 0.6 * Math.max(this.night, 0.2);
    this.ringM.color.set("#ffffff").multiplyScalar(1 + this.night * 1.4); this.table.children.forEach((c) => { if (c !== this.car) c.visible = !(inside > 0.5 && this.world > 0.5); });
    for (const g of this.glass) { g.opacity = T.MathUtils.lerp(0.42, 0.05, inside); g.envMapIntensity = T.MathUtils.lerp(1.25, 0.12, inside); g.side = T.FrontSide; }
    const hl = this.mats.Headlight, bl = this.mats.Brakelight, sl = this.mats.Signallight; if (hl) hl.emissiveIntensity = 0.25 + this.light * 9; if (bl) bl.emissiveIntensity = 0.12 + this.light * 1.6 + (this.brake ? 4 : 0); if (sl) sl.emissiveIntensity = 0.08 + this.light * 0.5;
    this.r.toneMappingExposure = T.MathUtils.lerp(0.92, 1.12, dark);
  }
  /** The live instrument panel, drawn on a canvas that the dashboard glass shows. */
  private drawDash(force = false) {
    const on = this.engine ? Math.min(1, this.boot / 1.6) : 0, kmh = Math.round(this.speed), key = `${on.toFixed(2)}|${kmh}|${this.gas}|${this.brake}`; if (key === this.dashKey && !force) return; this.dashKey = key;
    const x = this.dash.getContext("2d")!; x.fillStyle = "#020303"; x.fillRect(0, 0, 1024, 256); x.textBaseline = "middle"; const G = "#9ff0c8", W = "#f4f6f2";
    if (!this.engine) { x.fillStyle = "#e9ebe6"; x.textAlign = "center"; x.font = "44px Michroma, sans-serif"; x.fillText("KALIBËR", 512, 116); x.fillStyle = "#7fd3ab"; x.font = "19px Michroma, sans-serif"; x.fillText("START", 512, 172); }
    else {
      const swing = this.boot < 1.6 ? Math.sin((this.boot / 1.6) * Math.PI) : 0, sp = swing ? swing * 214 : this.speed, f = sp / 214, x0 = 120, x1 = 904, y = 196; x.globalAlpha = on < 0.15 ? on / 0.15 : 1;
      for (let i = 0; i <= 56; i++) { const k = i / 56, X = x0 + (x1 - x0) * k, big = i % 8 === 0; x.fillStyle = k <= f ? (k > 0.8 ? "#ff5a3c" : G) : "#3c4643"; x.fillRect(X - 2, y - (big ? 34 : 20), 4, big ? 34 : 20); if (big) { x.fillStyle = "#8d9894"; x.font = "15px Michroma, sans-serif"; x.textAlign = "center"; x.fillText(String(Math.round(k * 210 / 30) * 30), X, y + 18); } }
      x.fillStyle = W; x.textAlign = "right"; x.font = "92px Michroma, sans-serif"; x.fillText(String(Math.round(sp)), 590, 86); x.textAlign = "left"; x.font = "20px Michroma, sans-serif"; x.fillStyle = "#9aa5a1"; x.fillText("km/h", 610, 112); const gear = this.speed < 1 ? "P" : String(Math.min(7, 1 + Math.floor(this.speed / 32))); x.fillStyle = G; x.font = "44px Michroma, sans-serif"; x.textAlign = "center"; x.fillText(gear, 190, 84); x.globalAlpha = 1;
    }
    this.dashT.needsUpdate = true; const m = this.mats.Dashboard; if (m) m.emissiveIntensity = this.engine ? 1.7 : 1.05;
  }

  // ---------- sound: made here, nothing to download ----------
  /** Latch and door: short knocks through a low filter, like a heavy door in a quiet room. */
  private click(kind: "open" | "latch" | "shut") {
    if (this.muted || this.o.still || this.o.manual) return;
    try { if (kind === "open") { this.knocks ??= new AudioContext(); void this.knocks.resume(); return; } const c = this.knocks; if (!c) return; const now = c.currentTime + 0.01, out = c.createGain(); out.gain.value = 0.5; out.connect(c.destination);
      const hit = (t: number, hz: number, len: number, v: number) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(hz * 1.7, t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.03); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); };
      const air = (t: number, hz: number, len: number, v: number) => { const b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = "lowpass"; f.frequency.value = hz; g.gain.value = v; s.connect(f).connect(g).connect(out); s.start(t); };
      if (kind === "latch") { air(now, 1700, 0.035, 0.35); hit(now, 210, 0.05, 0.16); air(now + 0.055, 1200, 0.05, 0.25); } else { hit(now, 62, 0.24, 0.85); hit(now, 118, 0.12, 0.32); air(now, 640, 0.1, 0.55); air(now + 0.045, 1500, 0.03, 0.16); }
    } catch { /* no sound is fine */ }
  }
  private knocks?: AudioContext;
  private startSound() {
    try { const c = new AudioContext(), g = c.createGain(), f = c.createBiquadFilter(), o: OscillatorNode[] = []; g.gain.value = 0; f.type = "lowpass"; f.frequency.value = 400; f.connect(g).connect(c.destination);
      for (const [k, type, v] of [[1, "sawtooth", 0.35], [1.5, "triangle", 0.4], [2, "sawtooth", 0.16], [0.5, "sine", 0.55]] as const) { const q = c.createOscillator(), w = c.createGain(); q.type = type; q.frequency.value = 60 * k; w.gain.value = v; q.connect(w).connect(f); q.start(); o.push(q); }
      const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = l * 6; } const s = c.createBufferSource(), n = c.createGain(); s.buffer = b; s.loop = true; n.gain.value = 0; s.connect(n).connect(g); s.start(); this.audio = { c, g, o, f, n }; } catch { this.audio = null; }
  }
  private stopSound() { const a = this.audio; this.audio = null; if (!a) return; a.g.gain.setTargetAtTime(0, a.c.currentTime, 0.15); setTimeout(() => a.c.close().catch(() => {}), 900); }
  private sound() {
    const a = this.audio; if (!a) return; const gear = Math.min(6, Math.floor(this.speed / 32)), inG = this.speed / 32 - gear, blip = this.boot < 0.9 ? Math.sin((this.boot / 0.9) * Math.PI) * 0.8 : 0, rpm = 46 + (this.speed < 1 ? 0 : 26 + inG * 58) + blip * 70, k = [1, 1.5, 2, 0.5], now = a.c.currentTime;
    a.o.forEach((q, i) => q.frequency.setTargetAtTime(rpm * k[i], now, 0.06)); a.f.frequency.setTargetAtTime(260 + rpm * 5 + (this.gas ? 520 : 0), now, 0.08); a.n.gain.setTargetAtTime(Math.min(0.5, this.speed / 260), now, 0.2); a.g.gain.setTargetAtTime(this.muted ? 0 : 0.05 + (this.gas ? 0.05 : 0) + blip * 0.03, now, 0.08);
  }
  dispose() { this.stop(); this.stopSound(); this.knocks?.close().catch(() => {}); this.floorMirror?.rt.dispose(); this.scene.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose(); const a = m.material as T.Material | T.Material[]; (Array.isArray(a) ? a : a ? [a] : []).forEach((x) => { for (const v of Object.values(x)) if (v instanceof T.Texture) v.dispose(); x.dispose(); }); }); this.shadowT?.dispose(); this.dayEnv.dispose(); this.nightEnv.dispose(); this.r.dispose(); }
}
