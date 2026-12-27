/** Tekent de 3D-figuur met WebGL2. Model en bewegingen komen uit `tools/beelden`; zie daar voor het bestandsformaat. */

interface Motion {
  hand: [number, number]; frames: number; still: number[]; act: number[]; floor: [number, number, number]
  /** Vaste vormen als [soort, materiaal, maten]: B half-x, half-y, half-z, afronding; C straal, afronding, lengte. */
  gear: [string, number, ...number[]][]
  /** Draaiing, hoogte, afstand en middelpunt. */
  cam: [number, number, number, number, number, number]
}
interface Loaded { head: Motion; bones: number; data: Float32Array }
interface Model { verts: number; ranges: number[]; bones: number; body: ArrayBuffer; at: number; /** Oppervlak: richting per punt, en helderheid, kleurbaarheid en schaduw. */ shape: ImageBitmap; paint: ImageBitmap }

const FOV = (22 * Math.PI) / 180
const SHADOW = 1024
const LOOP = 3800
/** Lichte achtergrond, gelijk aan --color-paper. */
const PAPER = [236 / 255, 238 / 255, 242 / 255] as const

async function unpack(url: string): Promise<{ head: unknown; buffer: ArrayBuffer; at: number }> {
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`${response.status} ${url}`)
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const size = new DataView(buffer).getUint32(0, true)
  return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))), buffer, at: 4 + size }
}

let model: Promise<Model> | null = null
const loadModel = (base: string): Promise<Model> => {
  const picture = async (name: string) => {
    const response = await fetch(`${base}${name}.webp`)
    if (!response.ok) throw new Error(`${response.status} ${name}`)
    return createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  }
  model ??= Promise.all([unpack(`${base}figuur.bin`), picture('figuur-vorm'), picture('figuur-kleur')])
    .then(([{ head, buffer, at }, shape, paint]) => ({ ...(head as Pick<Model, 'verts' | 'ranges' | 'bones'>), body: buffer, at, shape, paint }))
  model.catch(() => { model = null })
  return model
}

/** Per bot en per moment een matrix van 3 x 4. */
async function loadMotion(url: string, bodyBones: number): Promise<Loaded> {
  const { head: raw, buffer, at } = await unpack(url)
  const head = raw as Motion
  const n = head.frames
  const bones = bodyBones + head.gear.length
  const values = new Int16Array(buffer.slice(at))
  const still = new Set(head.still)
  const data = new Float32Array(bones * n * 12)
  let from = 0
  for (const b of head.still) { for (let f = 0; f < n; f++) for (let k = 0; k < 12; k++) data[(f * bones + b) * 12 + k] = values[from + k]! / 8192; from += 12 }
  for (let b = 0; b < bones; b++) {
    if (still.has(b)) continue
    for (let k = 0; k < 12; k++) for (let f = 0; f < n; f++) data[(f * bones + b) * 12 + k] = values[from++]! / 8192
  }
  return { head, bones, data }
}

/** Afgeronde blokken en cilinders, elk vast aan één bot. */
function buildGear(gear: Motion['gear'], firstBone: number) {
  const pos: number[] = []; const norm: number[] = []; const info: number[] = []; const index: number[] = []
  const point = (p: number[], n: number[], bone: number, mat: number) => { pos.push(...p); norm.push(...n); info.push(bone, mat); return pos.length / 3 - 1 }
  gear.forEach(([kind, mat, ...m], i) => {
    const bone = firstBone + i
    if (kind === 'B') {
      const [hx, hy, hz, r] = m as [number, number, number, number]
      const half = [hx, hy, hz]
      // Elk vlak is een raster; punten in de rand buigen mee met de afronding.
      for (let axis = 0; axis < 3; axis++) for (const side of [1, -1]) {
        const u = (axis + 1) % 3; const v = (axis + 2) % 3
        const line = (h: number) => [-h, -h + r * 0.3, -h + r, h - r, h - r * 0.3, h]
        const us = line(half[u]!); const vs = line(half[v]!); const start = pos.length / 3
        for (const a of us) for (const b of vs) {
          const p = [0, 0, 0]; p[axis] = side * half[axis]!; p[u] = a; p[v] = b
          const core = p.map((x, k) => Math.max(-(half[k]! - r), Math.min(half[k]! - r, x)))
          const d = p.map((x, k) => x - core[k]!); const l = Math.hypot(...d) || 1; const n = d.map((x) => x / l)
          point(core.map((x, k) => x + n[k]! * r), n, bone, mat)
        }
        for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) { const q = start + a * 6 + b; index.push(q, q + 6, q + 1, q + 1, q + 6, q + 7) }
      }
      return
    }
    const [radius, edge, length] = m as [number, number, number]
    const seg = radius > 0.1 ? 40 : radius > 0.03 ? 24 : radius > 0.012 ? 14 : 8
    const e = Math.min(edge, length / 2) / length
    const ring: [number, number, number, number][] = [[0, 0, 0, -1], [radius - edge, 0, 0, -1], [radius - edge * 0.3, e * 0.3, 0.7, -0.7], [radius, e, 1, 0], [radius, 1 - e, 1, 0], [radius - edge * 0.3, 1 - e * 0.3, 0.7, 0.7], [radius - edge, 1, 0, 1], [0, 1, 0, 1]]
    const start = pos.length / 3
    for (const [r, y, nr, ny] of ring) for (let s = 0; s <= seg; s++) { const a = (s / seg) * Math.PI * 2; point([r * Math.cos(a), y, r * Math.sin(a)], [nr * Math.cos(a), ny, nr * Math.sin(a)], bone, mat) }
    for (let j = 0; j < ring.length - 1; j++) for (let s = 0; s < seg; s++) { const q = start + j * (seg + 1) + s; index.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2) }
  })
  return { pos: new Float32Array(pos), norm: new Float32Array(norm), info: new Uint8Array(info), index: new Uint32Array(index) }
}

const SKIN = `#version 300 es
precision highp float;precision highp int;
layout(location=0)in vec4 aPos;layout(location=1)in vec4 aNorm;layout(location=2)in uvec4 aBone;layout(location=3)in vec4 aWeight;layout(location=4)in vec4 aInfo;
uniform highp sampler2D uBones;uniform mat4 uView;uniform mat4 uLight;uniform bool uGear;uniform float uAct[11];
out vec3 vPos,vNorm,vK0,vK1,vK2;out vec2 vUv;out vec4 vShadow;out vec4 vMat;
void bone(uint b,out vec4 r0,out vec4 r1,out vec4 r2){int y=int(b);r0=texelFetch(uBones,ivec2(0,y),0);r1=texelFetch(uBones,ivec2(1,y),0);r2=texelFetch(uBones,ivec2(2,y),0);}
void main(){vec4 a,b,c,x,y,z;
if(uGear){bone(uint(aInfo.x),a,b,c);}else{a=b=c=vec4(0);for(int i=0;i<4;i++){bone(aBone[i],x,y,z);a+=x*aWeight[i];b+=y*aWeight[i];c+=z*aWeight[i];}}
vec4 p=vec4(uGear?aPos.xyz:aPos.xyz*3.99988,1);vPos=vec3(dot(a,p),dot(b,p),dot(c,p));
// Normaal via de cofactoren, zodat uitrekken klopt.
mat3 m=mat3(a.x,b.x,c.x,a.y,b.y,c.y,a.z,b.z,c.z);mat3 k=mat3(cross(m[1],m[2]),cross(m[2],m[0]),cross(m[0],m[1]));vNorm=uGear?k*aNorm.xyz:vec3(0);vK0=k[0];vK1=k[1];vK2=k[2];vUv=aNorm.xy;
vShadow=uLight*vec4(vPos,1);gl_Position=uView*vec4(vPos,1);
if(uGear)vMat=vec4(1,0,aInfo.y,1);else{int i=int(aInfo.x),j=int(aInfo.y);vMat=vec4(((i==8?uAct[8]*aInfo.z:0.)+(j==8?uAct[8]*aInfo.w:0.))/255.,(i<10?uAct[i]*aInfo.z:0.)/255.+(j<10?uAct[j]*aInfo.w:0.)/255.,((i==10?aInfo.z:0.)+(j==10?aInfo.w:0.))/255.,0);}}`

const LIGHT = `
uniform highp sampler2DShadow uShadow;uniform vec3 uKey;
float shade(vec4 s,float bias){vec3 q=s.xyz/s.w*.5+.5;if(q.z>1.||any(lessThan(q.xy,vec2(0)))||any(greaterThan(q.xy,vec2(1))))return 1.;q.z-=bias;float t=0.;
for(int i=0;i<4;i++)for(int j=0;j<4;j++)t+=texture(uShadow,vec3(q.xy+(vec2(i,j)-1.5)*SPREAD/1024.,q.z));return t/16.;}
vec3 tone(vec3 x){x=max(x,0.);x=x*(1.+x*.12)/(1.+x*.62);return mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));}`

const BODY = `#version 300 es
precision highp float;precision highp sampler2DShadow;
#define SPREAD 1.3
in vec3 vPos,vNorm,vK0,vK1,vK2;in vec2 vUv;in vec4 vShadow,vMat;uniform vec3 uEye,uRim,uFill;uniform sampler2D uShape,uPaint;out vec4 o;${LIGHT}
void main(){vec3 n,alb,v=normalize(uEye-vPos);float ao=1.,gloss=24.,spec=.10;
if(vMat.w<.5){vec3 t=texture(uShape,vUv).xyz*2.-1.,q=texture(uPaint,vUv).xyz;n=normalize(vK0*t.x+vK1*t.y+vK2*t.z);ao=q.z;
float l=q.x,a=clamp(vMat.y,0.,1.);a=a<.5?smoothstep(.12,.38,a)*.5:.5+.5*smoothstep(.6,.88,a);
alb=vec3(.93,.96,1.)*pow(l,2.1);
// Actieve spieren rood met zichtbare vezels; helpende spieren lichter.
vec3 hot=mix(vec3(.17,.004,.003),vec3(.98,.105,.050),clamp(l*1.7,0.,1.)),warm=mix(vec3(.16,.035,.025),vec3(.86,.30,.21),clamp(l*1.6,0.,1.));
alb=mix(alb,a>.5?mix(warm,hot,a*2.-1.):warm,q.y*min(1.,a*2.));
// Bilspieren schijnen door de broek.
if(l<.075){float g=vMat.x;alb=mix(alb,g>.6?vec3(.50,.022,.010):vec3(.17,.022,.014),smoothstep(.12,.45,g)*.92);}}
else{n=normalize(vNorm);int m=int(vMat.z+.5);alb=m==0?vec3(.36,.37,.39):m==1?vec3(.03,.03,.034):m==2?vec3(.05,.052,.058):m==3?vec3(.13,.135,.15):vec3(.045,.046,.05);gloss=m==0?80.:m==1?18.:40.;spec=m==0?.7:m==1?.10:.2;}
ao*=smoothstep(-.02,.16,vPos.y+.5*max(n.y,0.))*.3+.7;
float nk=max(dot(n,uKey),0.),ks=nk>0.?shade(vShadow,.0022+.004*(1.-nk)):0.,nf=max(dot(n,uFill),0.),nr=max(dot(n,uRim),0.);
vec3 c=alb*(vec3(2.05,2.0,1.95)*nk*ks+vec3(.42,.44,.50)*nf*ao+vec3(.62,.64,.68)*ao*(.62+.38*n.y)+vec3(.75,.78,.85)*nr*ao);
c+=spec*(pow(max(dot(n,normalize(uKey+v)),0.),gloss)*ks*.6+pow(max(dot(n,normalize(uRim+v)),0.),gloss)*ao*.4);
float f=pow(1.-clamp(dot(n,v),0.,1.),4.);c+=vec3(.10,.105,.115)*f*ao;
o=vec4(tone(c),1);}`

const FLOOR_V = `#version 300 es
layout(location=0)in vec4 aPos;uniform mat4 uView,uLight;uniform vec3 uFloor;out vec3 vPos;out vec4 vShadow;
void main(){vPos=vec3(uFloor.x+aPos.x*uFloor.z*2.6,0,uFloor.y+aPos.z*uFloor.z*2.6);vShadow=uLight*vec4(vPos,1);gl_Position=uView*vec4(vPos,1);}`
const FLOOR_F = `#version 300 es
precision highp float;precision highp sampler2DShadow;
#define SPREAD 5.
in vec3 vPos;in vec4 vShadow;uniform vec3 uFloor;uniform vec3 uBack;out vec4 o;${LIGHT}
void main(){vec2 d=(vPos.xz-uFloor.xy)/uFloor.z;float g=1.-smoothstep(.9,2.2,length(d));float s=shade(vShadow,.001);
o=vec4(uBack*(1.-(1.-s)*.15*g),1);}`
const DEPTH_F = `#version 300 es
precision highp float;out vec4 o;void main(){o=vec4(1);}`

type Vec = [number, number, number]
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: Vec): Vec => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }
const mix3 = (r: Vec, u: Vec, f: Vec, a: number, b: number, c: number): Vec => unit([0, 1, 2].map((i) => r[i]! * a + u[i]! * b + f[i]! * c) as Vec)
function times(a: number[], b: number[]): number[] { const o = Array<number>(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r]! += a[k * 4 + r]! * b[c * 4 + k]!; return o }
function look(eye: Vec, to: Vec): { m: number[]; r: Vec; u: Vec; f: Vec } {
  const f = unit(sub(to, eye)); const r = unit(cross(f, [0, 1, 0])); const u = cross(r, f)
  return { m: [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1], r, u, f }
}

/** Heen en terug, met een korte rust in beide houdingen. */
const phase = (time: number): number => Math.max(0, Math.min(1, (0.5 - 0.5 * Math.cos(((time % LOOP) / LOOP) * Math.PI * 2) - 0.04) / 0.92))

interface Shot { t: number; yaw: number; width: number; height: number; ratio: number; top: number; bottom: number; /** Vult het vlak en snijdt zo nodig af. */ zoom?: number }
interface Actor { draw: (shot: Shot) => void; free: () => void }

/** Eén WebGL-toneel met het model erop; elke oefening is een speler. */
function createStage(gl: WebGL2RenderingContext, body: Model): (motion: Loaded) => Actor {
  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, text); gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'programma')
    const found = new Map<string, WebGLUniformLocation | null>()
    return { p, at: (name: string) => { if (!found.has(name)) found.set(name, gl.getUniformLocation(p, name)); return found.get(name)! } }
  }
  const main = program(SKIN, BODY)
  const depth = program(SKIN, DEPTH_F)
  const ground = program(FLOOR_V, FLOOR_F)

  const buffer = (target: number, content: BufferSource) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, content, gl.STATIC_DRAW); return b }
  const attribute = (slot: number, size: number, type: number, normal: boolean, offset = 0) => { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, type, normal, 0, offset) }

  // Lichaam: punten, plek op de textuur, botten, gewichten en spieren staan achter elkaar in het bestand.
  const n = body.verts
  const bodyArray = gl.createVertexArray()
  gl.bindVertexArray(bodyArray)
  buffer(gl.ARRAY_BUFFER, new Uint8Array(body.body, body.at, n * 24))
  attribute(0, 4, gl.SHORT, true, 0)
  attribute(1, 2, gl.UNSIGNED_SHORT, true, n * 8)
  gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 0, n * 12)
  attribute(3, 4, gl.UNSIGNED_BYTE, true, n * 16)
  attribute(4, 4, gl.UNSIGNED_BYTE, false, n * 20)
  buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(body.body, body.at + n * 24))
  const surface = (unit: number, image: ImageBitmap) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 4)
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic')
    if (sharp) gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4)
  }
  surface(2, body.shape); surface(3, body.paint)
  gl.activeTexture(gl.TEXTURE0)
  const floorArray = gl.createVertexArray()
  gl.bindVertexArray(floorArray)
  buffer(gl.ARRAY_BUFFER, new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0, 1])); attribute(0, 3, gl.FLOAT, false)
  gl.bindVertexArray(null)

  const shadowTexture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, shadowTexture)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW)
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, key, value)
  const shadowBuffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTexture, 0)
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)


  return ({ head, bones, data }) => {
    // Stukken: romp, dan per hand een vuist en een open hand.
    const parts: [number, number][] = []
    body.ranges.reduce((start, count, i) => {
      const wanted = i === 0 || (i <= 2 ? head.hand[0] === i - 1 : head.hand[1] === i - 3)
      if (wanted) parts.push([start * 2, count])
      return start + count
    }, 0)

    const gear = buildGear(head.gear, body.bones)
    const gearArray = gl.createVertexArray()
    gl.bindVertexArray(gearArray)
    const owned = [buffer(gl.ARRAY_BUFFER, gear.pos)]; attribute(0, 3, gl.FLOAT, false)
    owned.push(buffer(gl.ARRAY_BUFFER, gear.norm)); attribute(1, 3, gl.FLOAT, false)
    owned.push(buffer(gl.ARRAY_BUFFER, gear.info)); attribute(4, 2, gl.UNSIGNED_BYTE, false)
    // Niet gebruikt voor materiaal, maar WebGL eist hier gehele getallen.
    gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 2, gl.UNSIGNED_BYTE, 0, 0)
    owned.push(buffer(gl.ELEMENT_ARRAY_BUFFER, gear.index))
    gl.bindVertexArray(null)
    const boneTexture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, boneTexture)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 3, bones)
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]] as const) gl.texParameteri(gl.TEXTURE_2D, key, value)
    const [yaw0, pitch, distance, ...centre] = head.cam
    const goal = centre as Vec
    const pose = new Float32Array(bones * 12)
    const setPose = (t: number) => {
      const at = t * (head.frames - 1); const f = Math.min(head.frames - 2, Math.floor(at)); const k = at - f
      const a = f * bones * 12; const b = a + bones * 12
      for (let i = 0; i < pose.length; i++) pose[i] = data[a + i]! * (1 - k) + data[b + i]! * k
    }

    const act = new Float32Array([...head.act, 0])
    const draw = ({ t, yaw, width, height, ratio, top, bottom, zoom }: Shot) => {
      setPose(t)
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, boneTexture)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 3, bones, gl.RGBA, gl.FLOAT, pose)

      const free = Math.max(60, height - top - bottom)
      // Een klein beeld in een lijst mag aan de zijkanten iets afsnijden; anders past alles erin.
      const far = distance * (zoom ? 1 / zoom : Math.max(1, 4 / 3 / (width / free)))
      const a = ((yaw0 + yaw) * Math.PI) / 180; const b = (pitch * Math.PI) / 180
      const eye: Vec = [goal[0] + Math.sin(a) * Math.cos(b) * far, Math.max(0.06, goal[1] + Math.sin(b) * far), goal[2] + Math.cos(a) * Math.cos(b) * far]
      const view = look(eye, goal)
      // Het vrije vlak bepaalt de schaal; het beeld loopt eromheen door.
      const th = Math.tan(FOV / 2) * (height / free); const near = 0.3; const end = 40
      const shift = (bottom - top) / height
      const camera = times([1 / (th * (width / height)), 0, 0, 0, 0, 1 / th, 0, 0, 0, -shift, -(end + near) / (end - near), -1, 0, 0, (-2 * end * near) / (end - near), 0], view.m)
      const key = mix3(view.r, view.u, view.f, -0.55, 0.85, -0.62); const rim = mix3(view.r, view.u, view.f, 0.75, 0.45, 0.75); const fill = mix3(view.r, view.u, view.f, 0.7, 0.1, -0.7)
      if (key[1] < 0.35) key[1] = 0.35
      const size = 1.75; const mid: Vec = [head.floor[0], 0.85, head.floor[1]]
      const from = look([mid[0] + key[0] * 4, mid[1] + key[1] * 4, mid[2] + key[2] * 4], mid)
      const light = times([1 / size, 0, 0, 0, 0, 1 / size, 0, 0, 0, 0, -2 / 7, 0, 0, 0, -1.2, 1], from.m)

      const figure = (p: typeof main, cam: number[]) => {
        gl.useProgram(p.p)
        gl.uniform1i(p.at('uBones'), 0); gl.uniformMatrix4fv(p.at('uView'), false, cam); gl.uniformMatrix4fv(p.at('uLight'), false, light); gl.uniform1fv(p.at('uAct'), act)
        if (p === main) { gl.uniform1i(p.at('uShadow'), 1); gl.uniform1i(p.at('uShape'), 2); gl.uniform1i(p.at('uPaint'), 3); gl.uniform3fv(p.at('uKey'), key); gl.uniform3fv(p.at('uRim'), rim); gl.uniform3fv(p.at('uFill'), fill); gl.uniform3fv(p.at('uEye'), eye) }
        gl.uniform1i(p.at('uGear'), 0); gl.bindVertexArray(bodyArray)
        for (const [offset, count] of parts) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, offset)
        if (gear.index.length) { gl.uniform1i(p.at('uGear'), 1); gl.bindVertexArray(gearArray); gl.drawElements(gl.TRIANGLES, gear.index.length, gl.UNSIGNED_INT, 0) }
      }
      gl.enable(gl.DEPTH_TEST)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT)
      figure(depth, light)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, Math.round(width * ratio), Math.round(height * ratio))
      gl.clearColor(...PAPER, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shadowTexture)
      gl.useProgram(ground.p); gl.uniform1i(ground.at('uShadow'), 1); gl.uniformMatrix4fv(ground.at('uView'), false, camera); gl.uniformMatrix4fv(ground.at('uLight'), false, light)
      gl.uniform3fv(ground.at('uFloor'), head.floor); gl.uniform3f(ground.at('uBack'), ...PAPER)
      gl.bindVertexArray(floorArray); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      figure(main, camera)
      gl.bindVertexArray(null)
    }

    return { draw, free: () => { for (const b of owned) gl.deleteBuffer(b); gl.deleteVertexArray(gearArray); gl.deleteTexture(boneTexture) } }
  }
}

const openGL = (canvas: HTMLCanvasElement): WebGL2RenderingContext => {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' })
  if (!gl) throw new Error('geen WebGL')
  return gl
}

export interface Figure { turn: (degrees: number) => void; play: (on: boolean) => void; destroy: () => void }
interface Options {
  playing: boolean
  /** Ruimte vrijhouden voor koppen, in CSS-pixels. */
  area: () => { top: number; bottom: number }
  /** De telefoon kan het beeld weggooien, bijvoorbeeld op de achtergrond. */
  onLost: () => void
  signal: AbortSignal
}

/** Zet de figuur groot op het canvas, draaibaar met de vinger. */
export async function showFigure(canvas: HTMLCanvasElement, base: string, id: string, { playing, area, onLost, signal }: Options): Promise<Figure> {
  const body = await loadModel(base)
  const motion = await loadMotion(`${base}${id}.bin`, body.bones)
  if (signal.aborted) throw new Error('gestopt')
  const gl = openGL(canvas)
  const actor = createStage(gl, body)(motion)
  let yaw = 0
  let target = 0
  let speed = 0
  let drag: { id: number; x: number; time: number } | null = null
  let frame = 0
  let visible = true
  let clock = 0
  let last = 0
  const draw = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5)
    const width = canvas.clientWidth; const height = canvas.clientHeight
    const w = Math.round(width * ratio); const h = Math.round(height * ratio)
    if (!w || !h) return
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    actor.draw({ t: phase(clock), yaw, width, height, ratio, ...area() })
  }
  const tick = (now: number) => {
    const step = last ? Math.min(60, now - last) : 16; last = now
    if (playing) clock += step
    if (!drag) { target += speed * step; speed *= Math.exp(-step / 260); if (Math.abs(speed) < 0.002) speed = 0 }
    yaw += (target - yaw) * (1 - Math.exp(-step / (drag ? 25 : 110)))
    draw()
    // Stil en uitgedraaid: niets te doen, dus geen batterij verbruiken.
    if (playing || drag || speed !== 0 || Math.abs(target - yaw) > 0.05) frame = requestAnimationFrame(tick)
    else frame = 0
  }
  const run = () => { cancelAnimationFrame(frame); frame = 0; if (visible && !document.hidden) { last = 0; frame = requestAnimationFrame(tick) } }
  const wake = () => { if (!frame) run() }
  const watch = new IntersectionObserver((entries) => { visible = entries.at(-1)!.isIntersecting; run() })
  watch.observe(canvas)

  // Opzij vegen draait; op en neer blijft gewoon scrollen (touch-action: pan-y).
  const stop = new AbortController()
  const on = { signal: stop.signal }
  canvas.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, time: e.timeStamp }; speed = 0; canvas.setPointerCapture(e.pointerId); wake() }, on)
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    const move = -(e.clientX - drag.x) * 0.55
    target += move
    speed = speed * 0.6 + (move / Math.max(4, e.timeStamp - drag.time)) * 0.4
    drag = { id: e.pointerId, x: e.clientX, time: e.timeStamp }
  }, on)
  for (const name of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(name, (e) => { if (drag && e.timeStamp - drag.time > 80) speed = 0; drag = null }, on)
  canvas.addEventListener('webglcontextlost', onLost, on)
  document.addEventListener('visibilitychange', run, on)
  draw()
  run()

  return {
    turn: (degrees) => { speed = 0; target += degrees; wake() },
    play: (next) => { playing = next; wake() },
    destroy: () => { stop.abort(); watch.disconnect(); cancelAnimationFrame(frame); gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}

/** Kleine bewegende beelden in lijsten: samen één toneel, want een telefoon kan er maar een paar aan. */
interface Small { canvas: HTMLCanvasElement; id: string; visible: boolean; actor: Actor | null; loading: boolean; onReady: () => void }
interface Shared { canvas: HTMLCanvasElement; cast: (motion: Loaded) => Actor; body: Model }
const small = new Set<Small>()
let shared: Promise<Shared> | null = null
let smallFrame = 0
let smallLast = 0
/** Vloeiend genoeg voor een klein beeld en zuinig met de batterij. */
const SMALL_STEP = 1000 / 26

function openShared(base: string): Promise<Shared> {
  shared ??= loadModel(base).then((body) => {
    const canvas = document.createElement('canvas')
    const gl = openGL(canvas)
    canvas.addEventListener('webglcontextlost', () => { shared = null; for (const s of small) s.actor = null })
    return { canvas, body, cast: createStage(gl, body) }
  })
  return shared
}

function drawSmall(stage: Shared, s: Small, t: number): void {
  const ratio = Math.min(window.devicePixelRatio || 1, 3)
  const width = s.canvas.clientWidth; const height = s.canvas.clientHeight
  const w = Math.round(width * ratio); const h = Math.round(height * ratio)
  if (!w || !h || !s.actor) return
  if (stage.canvas.width < w || stage.canvas.height < h) { stage.canvas.width = Math.max(w, stage.canvas.width); stage.canvas.height = Math.max(h, stage.canvas.height) }
  if (s.canvas.width !== w || s.canvas.height !== h) { s.canvas.width = w; s.canvas.height = h }
  s.actor.draw({ t, yaw: 0, width, height, ratio, top: 0, bottom: 0, zoom: 1.12 })
  s.canvas.getContext('2d', { alpha: false })?.drawImage(stage.canvas, 0, stage.canvas.height - h, w, h, 0, 0, w, h)
}

function smallTick(base: string) {
  const loop = (now: number) => {
    smallFrame = 0
    if (document.hidden || ![...small].some((s) => s.visible)) return
    smallFrame = requestAnimationFrame(loop)
    if (now - smallLast < SMALL_STEP - 4) return
    smallLast = now
    // Achter een open venster hoeft niets te bewegen.
    const front = [...document.querySelectorAll('dialog[open]')].at(-1)
    void openShared(base).then((stage) => {
      for (const s of small) {
        if (!s.visible || (front && !front.contains(s.canvas))) continue
        if (s.actor) { drawSmall(stage, s, phase(now)); s.onReady(); continue }
        if (s.loading) continue
        s.loading = true
        loadMotion(`${base}${s.id}.bin`, stage.body.bones)
          .then(async (motion) => { const current = await openShared(base); if (small.has(s)) s.actor = current.cast(motion) })
          .catch(() => { small.delete(s) }).finally(() => { s.loading = false })
      }
    }).catch(() => { small.clear() })
  }
  if (!smallFrame && !document.hidden) smallFrame = requestAnimationFrame(loop)
}

/** Meldt een klein beeld aan; geeft terug hoe je het weer afmeldt. */
export function addSmallFigure(canvas: HTMLCanvasElement, base: string, id: string, onReady: () => void): () => void {
  const entry: Small = { canvas, id, visible: false, actor: null, loading: false, onReady }
  small.add(entry)
  const watch = new IntersectionObserver((entries) => { entry.visible = entries.at(-1)!.isIntersecting; if (entry.visible) smallTick(base) }, { rootMargin: '80px' })
  watch.observe(canvas)
  const wake = () => { if (entry.visible) smallTick(base) }
  document.addEventListener('visibilitychange', wake)
  return () => { small.delete(entry); watch.disconnect(); document.removeEventListener('visibilitychange', wake); entry.actor?.free() }
}
