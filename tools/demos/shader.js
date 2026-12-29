import { k, on, clamp, mix, $ } from './kit.js';
/* 빛을 계산해 그리는 3D 물체(레이마칭): 손, 사과, 바나나 */
export function gl(cv, frag, W, H) {
  cv.width = W; cv.height = H; const g = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false }), p = g.createProgram();
  for (const [t, s] of [[g.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;uniform vec2 R;uniform float T;out vec4 O;\n' + frag]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(p, o); }
  g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'a'); g.vertexAttribPointer(g.getAttribLocation(p, 'a'), 2, g.FLOAT, false, 0, 0); g.enableVertexAttribArray(g.getAttribLocation(p, 'a')); g.viewport(0, 0, W, H);
  const u = n => g.getUniformLocation(p, n); g.uniform2f(u('R'), W, H);
  return { f: (n, v) => g.uniform1f(u(n), v), v3: (n, a) => g.uniform3fv(u(n), a), v1: (n, a) => g.uniform1fv(u(n), a), draw: () => { g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); } };
}
export const COMMON = `
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.55+ns(p*2.1+3.)*.28+ns(p*4.3+7.)*.17;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float cap(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 q=p-a,d=b-a;float t=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*t)-mix(r1,r2,t);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
/* 흐릿한 교실 배경 */
vec3 room(vec2 u){vec3 c=mix(vec3(.80,.74,.66),vec3(.93,.91,.87),smoothstep(-.6,.7,u.y+u.x*.1));
 float w=smoothstep(.10,.0,abs(u.x+.62)-.34)*smoothstep(.12,.0,abs(u.y-.32)-.42);c=mix(c,vec3(.98,1.12,1.25),w);c=mix(c,vec3(.62,.60,.58),w*smoothstep(.05,.0,abs(u.x+.62)-.012)*.6);
 float b=smoothstep(.14,.0,abs(u.x-.75)-.42)*smoothstep(.14,.0,abs(u.y-.34)-.24);c=mix(c,vec3(.17,.36,.30),b*.9);
 c=mix(c,vec3(.55,.38,.25),smoothstep(-.24,-.44,u.y));c+=.05*exp(-8.*length(u-vec2(-.3,.1)));return c;}
`;
/* ── 이미지 분류: 사과 → 바나나 ── */
const FRUIT = COMMON + `
uniform float A,B,XA,XB;int mt;vec3 lp;
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
float apple(vec3 p){p=ry(p-vec3(XA,.05,0),A);lp=p;vec3 q=p;q.xz*=1.+.13*smoothstep(.2,-.9,q.y);q.xz*=1.+.02*cos(5.*atan(q.x,q.z))*smoothstep(0.,-.7,q.y);float d=(length(vec2(length(q.xz)-.29,q.y*.77))-.54)*.74;return d;}
float stem(vec3 p){p=ry(p-vec3(XA,.05,0),A);vec3 a=vec3(0,.46,0),b=vec3(.04,.78,.02),c=vec3(.11,.96,.03);return min(cap(p,a,b,.032,.028),cap(p,b,c,.028,.042))*.9;}
float ves(vec2 p,float r,float d){p=abs(p);float b=sqrt(r*r-d*d);return ((p.y-b)*d>p.x*b)?length(p-vec2(0,b)):length(p-vec2(-d,0))-r;}
float leaf(vec3 p){p=ry(p-vec3(XA,.05,0),A)-vec3(.05,.78,.05);float a=-.42;p.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xy;p.x-=.29;a=1.0;p.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.yz;float cv=.09*(1.-p.x*p.x*9.)-.05+abs(p.z)*.28;return max(ves(vec2(p.z,p.x),.36,.23),abs(p.y-cv)-.012)*.7;}
float ban(vec3 p,out float s){p=p-vec3(XB,-.20,0.);p=ry(p,B);float t=.42;p.xy=mat2(cos(t),-sin(t),sin(t),cos(t))*p.xy;p.y-=.72;float an=atan(p.x,-p.y);s=an/.98;float c=clamp(an,-.98,.98);vec3 q=vec3(sin(c),-cos(c),0.)*1.02;vec3 e=p-q;float rr=mix(.235,.06,smoothstep(.55,1.,abs(s)));vec2 k=vec2(dot(e,vec3(sin(c),-cos(c),0.)),e.z);float g=atan(k.y,k.x);rr*=1.+.045*cos(5.*g+.6);float d=length(e)-rr;
 vec3 a=vec3(sin(.98),-cos(.98),0.)*1.02,b=vec3(sin(1.2),-cos(1.2),0.)*1.05;d=smin(d,cap(p,a,b,.062,.052),.05);lp=vec3(s,g,0.);return d*.8;}
float map(vec3 p){float s,d=1e3,e;mt=0;if(XA<2.6){e=apple(p);if(e<d){d=e;mt=1;}e=stem(p);if(e<d){d=e;mt=2;}e=leaf(p);if(e<d){d=e;mt=3;}}if(XB<2.6){e=ban(p,s);if(e<d){d=e;mt=4;}}e=p.y+.66;if(e<d){d=e;mt=5;}return d;}
vec3 nor(vec3 p){vec2 e=vec2(.0012,0);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
float sh(vec3 o,vec3 d){float r=1.,t=.03;for(int i=0;i<46;i++){float h=map(o+d*t);r=min(r,7.*h/t);t+=clamp(h,.02,.18);if(r<.005||t>4.)break;}r=clamp(r,0.,1.);return r*r*(3.-2.*r);}
float ao(vec3 p,vec3 n){float a=0.,s=1.;for(int i=1;i<6;i++){float h=.05*float(i)*1.5;a+=(h-map(p+n*h))*s;s*=.72;}return clamp(1.-1.7*a,0.,1.);}
float box(vec3 r,vec3 c,vec2 s){float t=dot(c,c)/max(dot(r,c),1e-3);vec3 h=r*t-c;vec3 x=normalize(cross(vec3(0,1,0),c)),y=normalize(cross(c,x));return dot(r,c)<0.?0.:smoothstep(.25,-.05,abs(dot(h,x))-s.x)*smoothstep(.25,-.05,abs(dot(h,y))-s.y);}
vec3 pix(vec2 fc){vec2 u=(fc*2.-R)/R.y;vec3 ro=vec3(0,.52,4.1),f=normalize(vec3(0,.02,0)-ro),rt=normalize(cross(f,vec3(0,1,0))),up=cross(rt,f),rd=normalize(f*2.75+rt*u.x+up*u.y);
 vec3 bg=room(u*.55)*.95;float t=2.;for(int i=0;i<130;i++){float h=map(ro+rd*t);if(h<.0008*t||t>14.)break;t+=h;}if(t>11.)return bg;
 vec3 p=ro+rd*t;map(p);int m=mt;vec3 n=nor(p);map(p);vec3 L=lp;float s;if(m==4)ban(p,s);L=lp;vec3 al=vec3(.5);float gl=.5,ro2=.5;
 if(m==1){apple(p);L=lp;float a=atan(L.x,L.z),st=fb(vec2(a*9.,L.y*1.6));al=mix(vec3(.70,.025,.03),vec3(.86,.14,.05),st);al=mix(al,vec3(.93,.62,.16),smoothstep(.56,.82,st)*.55*smoothstep(-.7,.5,L.y));al=mix(al,vec3(.62,.60,.13),smoothstep(.30,.05,length(L.xz))*step(0.,L.y));al+=.16*smoothstep(.86,.97,ns(vec2(a*17.,L.y*24.)))*vec3(1.,.85,.6);gl=1.;}
 if(m==2){al=vec3(.23,.13,.06);gl=.2;}if(m==3){al=mix(vec3(.10,.34,.06),vec3(.26,.55,.10),fb(p.xz*9.));gl=.5;}
 if(m==4){float e=abs(L.x);al=mix(vec3(.96,.70,.07),vec3(.99,.80,.16),fb(vec2(L.x*4.,L.y*1.5)));al=mix(al,vec3(.60,.66,.12),smoothstep(.72,1.02,L.x)*.75);al*=1.-.20*smoothstep(.75,1.,cos(5.*L.y+.6));al=mix(al,vec3(.20,.12,.06),smoothstep(-.93,-.99,L.x)+.8*smoothstep(1.17,1.21,L.x));al=mix(al,vec3(.42,.24,.08),.8*smoothstep(.80,.88,ns(vec2(L.x*16.,L.y*6.)))*smoothstep(1.,.5,e));gl=.55;}
 if(m==5){float g=fb(vec2(p.x*1.2,p.z*9.))*.7+fb(vec2(p.x*3.,p.z*40.))*.3;al=mix(vec3(.42,.25,.13),vec3(.68,.46,.27),g);gl=.35;}
 vec3 l=normalize(vec3(-.72,1.05,.72)),rf=reflect(rd,n);float df=max(dot(n,l),0.)*sh(p+n*.01,l),o=ao(p,n),fr=pow(1.-max(dot(n,-rd),0.),5.);
 vec3 c=al*(df*vec3(2.7,2.45,2.1)+o*(vec3(.62,.72,.86)*(.55+.45*n.y)+vec3(.42,.32,.24)*max(-n.y*.5+.35,0.)));if(m==1||m==4)c+=al*al*.35*o;
 float sp=box(rf,normalize(vec3(-.75,.75,.7))*2.4,vec2(.62,.85))*1.9+box(rf,normalize(vec3(1.,.35,.35))*2.4,vec2(.3,.95))*.7;c+=(sp*(.045+.6*fr)*gl+vec3(.8,.9,1.)*fr*.35*gl*(.5+.5*rf.y))*o*mix(1.,df*.5+.5,.4);
 if(m==5){float fog=smoothstep(4.2,8.5,t);c=mix(c,bg*vec3(.95,.86,.76),fog);}return c;}
void main(){vec3 c=vec3(0);for(int j=0;j<2;j++)for(int i=0;i<2;i++)c+=pix(gl_FragCoord.xy+vec2(float(i),float(j))*.5-.25);c/=4.;vec2 v=gl_FragCoord.xy/R-.5;c*=1.-dot(v,v)*.45;c=aces(c*.82);O=vec4(pow(c,vec3(1./2.2))+(h1(gl_FragCoord.xy+T)-.5)*.018,1.);}`;
let F; const bar = (n, id) => `<div class="ai-r" id="${id}"><p><b>${n}</b><em>0%</em></p><div><i></i></div></div>`;
export const ai = { T: 5.4, xf: .4, poster: 1.4,
  html: `<div class="ai-v"><canvas></canvas><i class="ai-f"></i><span class="ai-l"></span><span class="ai-rec">카메라</span></div><div class="ai-p"><h4>무엇일까요?</h4>${bar('사과', 'r1')}${bar('바나나', 'r2')}${bar('귤', 'r3')}<p class="ai-n">물건을 바꿔 보여 주세요</p></div>`,
  init(el) { F = gl($(el, 'canvas'), FRUIT, 600, 600); },
  draw(t, el) { F.f('T', t); F.f('A', -.3 + t * .3); F.f('B', -.5 + (t - 2.6) * .42); F.f('XA', k(t, [[2.3, 0], [2.95, 3.2]], 'in')); F.f('XB', k(t, [[2.6, -3.2], [3.3, 0]], 'out') + (t < 2.6 ? 99 : 0)); F.draw();
    const a = k(t, [[.15, .34], [.8, .97], [2.35, .98], [2.8, .3], [3.3, .02]]), b = k(t, [[.15, .33], [.8, .02], [2.35, .01], [2.8, .4], [3.4, .96]]), v = [a, b, Math.max(0, 1 - a - b)];
    ['#r1', '#r2', '#r3'].forEach((s, i) => { const r = $(el, s); $(r, 'i').style.width = v[i] * 100 + '%'; $(r, 'em').textContent = Math.round(v[i] * 100) + '%'; r.classList.toggle('on', v[i] > .7); });
    const nm = a > .7 ? '사과' : b > .7 ? '바나나' : ''; $(el, '.ai-l').textContent = nm || '찾는 중…'; const f = $(el, '.ai-f'); f.classList.toggle('ok', !!nm); f.style.transform = `scale(${nm ? 1 : 1.05 + Math.sin(t * 9) * .012})`; } };

/* ── 웹캠 손동작 ── */
const HAND = COMMON + `
uniform vec3 J[21];uniform float RD[21];int mt;
float fing(vec3 p,int a,float k){float d=1e3;for(int i=0;i<3;i++)d=smin(d,cap(p,J[a+i],J[a+i+1],RD[a+i],RD[a+i+1]),.02);return d;}
float map(vec3 p){vec3 w=J[0];float d=cap(p,w+vec3(0,-.05,0),mix(J[9],J[13],.4)*vec3(1,.80,1)-vec3(0,.05,0),.29,.35);d=smin(d,cap(p,w+vec3(-.10,.12,0),J[5]-vec3(0,.12,0),.24,.175),.16);d=smin(d,cap(p,w+vec3(.12,.12,0),J[17]-vec3(0,.10,0),.23,.165),.16);d=smin(d,cap(p,J[5]-vec3(0,.10,.0),J[17]-vec3(0,.08,0),.17,.155),.14);d=smin(d,cap(p,w+vec3(-.12,.12,.06),J[2],.24,.16),.16);
 vec3 q=p;q.z=abs(p.z-.0)*1.0;d=smin(d,cap(p,w,w+vec3(.04,-.9,-.06),.235,.27),.16);
 float f=fing(p,1,.05);d=smin(d,f,.09);f=fing(p,5,.05);f=min(f,fing(p,9,.05));f=min(f,fing(p,13,.05));f=min(f,fing(p,17,.05));d=smin(d,f,.075);mt=1;
 vec3 c=p-w-vec3(.03,-.62,-.03);float s=max(length(vec2(c.x,c.z*1.05))-.335-.012*sin(c.y*70.),abs(c.y+.45)-.52)-.03;if(s<d){d=s;mt=2;}return d*.92;}
vec3 nor(vec3 p){vec2 e=vec2(.0015,0);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
float sh(vec3 o,vec3 d){float r=1.,t=.04;for(int i=0;i<34;i++){float h=map(o+d*t);r=min(r,6.*h/t);t+=clamp(h,.025,.2);if(r<.01||t>2.5)break;}r=clamp(r,0.,1.);return r*r*(3.-2.*r);}
float ao(vec3 p,vec3 n){float a=0.,s=1.;for(int i=1;i<5;i++){float h=.055*float(i);a+=(h-map(p+n*h))*s;s*=.7;}return clamp(1.-2.1*a,0.,1.);}
vec3 pix(vec2 fc){vec2 u=(fc*2.-R)/R.y;vec3 bg=room(u*.62+vec2(.12,0.));vec3 ro=vec3(0,0,6.),rd=normalize(vec3(u,-3.6));float t=4.4;bool hit=false;for(int i=0;i<90;i++){float h=map(ro+rd*t);if(h<.0012*t){hit=true;break;}t+=h;if(t>8.)break;}if(!hit)return bg;
 vec3 p=ro+rd*t;map(p);int m=mt;vec3 n=nor(p),l=normalize(vec3(-.62,.75,.85)),l2=normalize(vec3(.95,.2,.1));float o=ao(p,n),s=sh(p+n*.02,l),nl=dot(n,l),fr=pow(1.-max(dot(n,-rd),0.),4.);vec3 al,c;
 if(m==1){al=vec3(.88,.56,.42);float tip=0.;for(int i=0;i<5;i++)tip=max(tip,smoothstep(.26,.05,length(p-J[4+i*4])));al=mix(al,vec3(.93,.47,.38),tip*.55);al*=.96+.08*fb(p.xy*14.);vec3 wr=clamp((vec3(nl)+vec3(.55,.28,.18))/(1.+vec3(.55,.28,.18)),0.,1.);c=al*(wr*mix(vec3(.62,.40,.34),vec3(1.),s)*vec3(2.35,2.15,1.9)+vec3(.50,.55,.64)*mix(vec3(.62,.38,.32),vec3(1.),o));c+=.10*pow(max(dot(reflect(rd,n),l),0.),14.)*s*vec3(1.);c+=vec3(1.,.62,.45)*fr*.32*o;c+=al*max(dot(n,l2),0.)*.45*o;}
 else{al=vec3(.16,.34,.62)*(.92+.08*sin(p.x*90.));c=al*(max(nl,0.)*s*2.3+.75*o)+fr*.12;}
 return c;}
void main(){vec3 c=vec3(0);for(int j=0;j<2;j++)for(int i=0;i<2;i++)c+=pix(gl_FragCoord.xy+vec2(float(i),float(j))*.5-.25);c/=4.;vec2 v=gl_FragCoord.xy/R-.5;c*=1.-dot(v,v)*.5;c=aces(c*.72);O=vec4(pow(c,vec3(1./2.2))+(h1(gl_FragCoord.xy+T)-.5)*.022,1.);}`;
const RAD = Math.PI / 180, W0 = 640, H0 = 400;
/* 접힘(0 펴짐 ~ 1 접힘)으로 관절 21개의 자리를 구한다 */
function hand(c, sway) {
  const J = [[0, -.98, 0]], th = (o => { const p = [[-.27, -.72, .08], [mix(-.56, -.36, o), mix(-.40, -.36, o), mix(.10, .22, o)], [mix(-.79, -.16, o), mix(-.14, -.16, o), mix(.12, .44, o)], [mix(-.95, .10, o), mix(.10, -.10, o), mix(.12, .50, o)]]; return p; })(c[0]); J.push(...th);
  [[-.34, .06, -9, [.37, .25, .19]], [-.10, .12, -2, [.42, .28, .20]], [.13, .08, 5, [.39, .26, .19]], [.34, -.03, 13, [.30, .20, .17]]].forEach(([x, y, dir, len], f) => { const q = c[f + 1], d = dir * RAD * (1 - q * .8); let p = [x, y, 0], a = 0; J.push(p); [82, 98, 62].forEach((m, i) => { a += (m * q + 5 * (1 - q)) * RAD; const L = len[i], cs = Math.cos(a), sn = Math.sin(a); p = [p[0] + Math.sin(d) * cs * L, p[1] + Math.cos(d) * cs * L, p[2] + sn * L * .92]; J.push(p); }); });
  const s = Math.sin(sway) * .05, ry = Math.sin(sway * .7) * .16 + .10; return J.map(([x, y, z]) => { const X = x * Math.cos(s) - (y + 1) * Math.sin(s), Y = x * Math.sin(s) + (y + 1) * Math.cos(s) - 1; return [X * Math.cos(ry) + z * Math.sin(ry) - .42, Y + .02 + Math.sin(sway * 1.3) * .012, -X * Math.sin(ry) + z * Math.cos(ry)]; });
}
const RD = [.27, .17, .135, .118, .095, .125, .112, .102, .085, .13, .117, .106, .088, .125, .112, .102, .084, .11, .095, .088, .074], BONE = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
let G;
export const cam = { T: 5, xf: .4, poster: 3.2,
  html: `<canvas></canvas><svg class="lm" viewBox="0 0 640 400"></svg><div class="cm-q"><span>손가락으로 답하세요</span><b>1 + 2 = ?</b></div><div class="cm-a"><span>펼친 손가락</span><b>2</b><em></em></div><p class="cm-n">영상은 기기 안에서만 처리합니다</p>`,
  init(el) { G = gl($(el, 'canvas'), HAND, 960, 600); G.v1('RD', RD); },
  draw(t, el) { const r = k(t, [[1.7, 1], [2.25, 0], [4.55, 0], [5, 1]]), th = 1, J = hand([th, 0, 0, r, 1], t * 1.6 + .4); G.f('T', t); G.v3('J', J.flat()); G.draw();
    const P = J.map(([x, y, z]) => { const s = 3.6 / (6 - z) * 200; return [320 + x * s, 200 - y * s]; }), tips = [4, 8, 12, 16, 20];
    $(el, '.lm').innerHTML = BONE.map(([a, b]) => `<path d="M${P[a]} L${P[b]}"/>`).join('') + P.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${tips.includes(i) ? 6 : 4.4}" class="${tips.includes(i) ? 't' : ''}"/>`).join('');
    const n = r < .5 ? 3 : 2, b = $(el, '.cm-a'); $(b, 'b').textContent = n; $(b, 'em').textContent = n === 3 ? '정답이에요!' : '하나 더 펴 볼까요?'; b.classList.toggle('ok', n === 3); const q = on(t, 2.0, .35, 'back'); $(b, 'b').style.transform = `scale(${n === 3 ? .7 + .3 * q : 1})`; } };
