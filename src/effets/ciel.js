/* =====================================================================
   Effet « la photo respire » (accueil) : la photo du village prend la lumière
   de l'heure du visiteur — lever du soleil, matinée, plein soleil, coucher,
   nuit étoilée — et la végétation bouge doucement.
   WebGL seul, sans bibliothèque : un rectangle plein écran et un shader.
   La photo (img.bandeau__photo) reste dessous : sans WebGL, ou si l'effet
   échoue, on la voit telle quelle.
   Chargé à la demande par src/app.js (chargerEffets), jamais sur l'appareil
   qui demande moins d'animations.
   Aperçu d'un moment : ?ciel=aube | matin | ete | soir | nuit, ou ?ciel=journee
   (une journée en 48 secondes).
   ===================================================================== */
(() => {
  // Les cinq moments : lumière de la terre, couleurs du ciel, soleil (ou lune), brume, étoiles
  const MOMENTS = {
    aube: { tint: [1.04, .86, .84], sat: .82, con: .94, bri: .86, skyT: [.40, .50, .78], skyH: [1.0, .68, .52], skyAmt: .9, sun: [.13, .665], sunC: [1.0, .62, .36], sunA: .75, mist: .6, stars: 0, moon: 0, shad: .25, night: 0 },
    matin: { tint: [.94, 1.0, 1.07], sat: .88, con: .93, bri: 1.04, skyT: [.48, .68, .93], skyH: [.86, .92, .98], skyAmt: .6, sun: [.3, .92], sunC: [1.0, .97, .9], sunA: .28, mist: .42, stars: 0, moon: 0, shad: .75, night: 0 },
    ete: { tint: [1.07, 1.03, .88], sat: 1.28, con: 1.15, bri: 1.08, skyT: [.08, .32, .82], skyH: [.52, .74, .95], skyAmt: .75, sun: [.55, 1.12], sunC: [1.0, 1.0, .9], sunA: .14, mist: 0, stars: 0, moon: 0, shad: 1.0, night: 0 },
    soir: { tint: [1.13, .88, .7], sat: 1.06, con: 1.05, bri: .93, skyT: [.34, .30, .60], skyH: [1.0, .52, .26], skyAmt: .92, sun: [.87, .665], sunC: [1.0, .52, .2], sunA: .85, mist: .15, stars: 0, moon: 0, shad: .3, night: 0 },
    nuit: { tint: [.4, .48, .7], sat: .5, con: 1.02, bri: .7, skyT: [.02, .04, .12], skyH: [.08, .13, .28], skyAmt: 1.0, sun: [.5, .75], sunC: [.78, .85, 1.0], sunA: .16, mist: .18, stars: 1, moon: 1, shad: 0, night: 1 },
  };
  // Heure de début de chaque moment ; on passe de l'un à l'autre en une demi-heure
  const DEBUTS = [[6.5, 'aube'], [8.5, 'matin'], [12, 'ete'], [18, 'soir'], [20.5, 'nuit']];
  // Écran en hauteur (téléphone) : le titre occupe le haut du ciel, la lune se lève plus bas, à droite, derrière les arbres
  const LUNE_PORTRAIT = [.8, .7];
  const momentA = h => DEBUTS.reduce((n, [s, k]) => (h >= s ? k : n), 'nuit');
  const lerp = (a, b, k) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : a + (b - a) * k);
  const melange = (A, B, k) => Object.fromEntries(Object.keys(A).map(c => [c, lerp(A[c], B[c], k)]));
  function lumiere(h) {
    for (const [s] of DEBUTS) {
      if (Math.abs(h - s) < .25) { const k = (h - (s - .25)) / .5; return melange(MOMENTS[momentA(s - .01)], MOMENTS[momentA(s + .01)], k * k * (3 - 2 * k)); }
    }
    return { ...MOMENTS[momentA(h)] };
  }

  const VS = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uTex;
uniform float uTime,uI,uDpr,uSat,uCon,uBri,uSkyAmt,uSunA,uMist,uStars,uMoon,uShad,uNight;
uniform vec2 uPtr,uSun;
uniform vec4 uWin;
uniform vec3 uTint,uSkyT,uSkyH,uSunC;
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float h11(float x){return fract(sin(x*127.1)*43758.5453);}
float vn1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h11(i),h11(i+1.),f);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.03)*.3+vn(p*4.1)*.15;}
void main(){
  vec2 uv=uWin.xy+vUv*uWin.zw;               // cadrage de la photo, comme object-fit: cover
  vec3 orig=texture2D(uTex,uv).rgb;
  float t=uTime;
  float d=smoothstep(.8,.0,uv.y);             // profondeur : le bas de la photo est le plus proche
  float fm=smoothstep(.02,.16,orig.g-max(orig.r,orig.b));   // feuillage
  vec2 off=uPtr*.008*(d-.35);
  float sw=(sin(uv.y*60.+t*1.8+uv.x*10.)*.0024+sin(t*.7+uv.x*3.5)*.0014)*fm*(.35+.9*d);
  vec3 col=texture2D(uTex,uv+off+vec2(sw,sw*.4)).rgb;
  float lum=dot(col,vec3(.299,.587,.114));
  float sky=clamp(smoothstep(.04,.14,col.b-max(col.r,col.g)*.92)+smoothstep(.72,.86,lum)*smoothstep(.7,.8,uv.y),0.,1.)*smoothstep(.56,.67,uv.y);
  // la terre : couleur, contraste, lumière du moment, ombres de nuages qui passent
  vec3 g=mix(vec3(lum),col,uSat);g=(g-.5)*uCon+.5;g*=uTint*uBri;
  float n=fbm(uv*vec2(2.6,1.8)+vec2(t*.018,0.));
  g*=1.-.2*smoothstep(.5,.72,n)*smoothstep(.62,.45,uv.y)*uShad;
  // le ciel du moment, qui garde le dessin des nuages
  float hy=clamp((uv.y-.62)/.38,0.,1.);
  vec3 skyC=mix(uSkyH,uSkyT,pow(hy,.75))*(.86+.35*(lum-.62));
  g=mix(g,mix(g,skyC,uSkyAmt),sky);
  // soleil bas (lever, coucher) ou lune ; x compté dans la partie visible, pour qu'on les voie aussi sur téléphone
  vec2 sp=vec2(uWin.x+uSun.x*uWin.z,uSun.y);
  vec2 dv=(uv-sp)*vec2(uI,1.);float ds=length(dv);
  float glow=exp(-ds*ds*9.)*uSunA;
  g+=uSunC*glow*(.35+.65*sky)*(1.-uNight*.6);
  float disc=(1.-smoothstep(.038,.046,ds))*sky*smoothstep(.5,.7,uSunA)*(1.-uNight);
  g=mix(g,vec3(1.,.93,.75),disc);
  float lune=(1.-smoothstep(.028,.034,ds))*sky*uMoon;
  float creux=1.-smoothstep(.026,.032,length(dv-vec2(.012,.008)));
  g=mix(g,vec3(.96,.95,.86),lune*(1.-creux*.85));
  // étoiles : dessinées en pixels de l'écran (nettes sur tous les écrans), chacune sa taille, son éclat, sa couleur
  // et son propre scintillement — irrégulier, plus vif près de l'horizon où l'air est plus épais ; cachées par les nuages
  if(uStars>.01){
    vec2 px=gl_FragCoord.xy/uDpr;
    vec2 cel=floor(px/9.);
    float hs=h21(cel+17.);
    if(hs>.93){
      vec2 c=(cel+.22+.56*vec2(h21(cel+3.1),h21(cel+7.7)))*9.;
      float mag=pow(h21(cel+11.3),4.);                  // beaucoup de petites, quelques brillantes
      float r=.7+1.1*mag;
      float dd=length(px-c);
      float coeur=exp(-dd*dd/(r*r));
      float alt=smoothstep(.6,1.,uv.y);
      float vit=.7+2.8*h21(cel+5.5);
      float amp=mix(.85,.3,alt)*(.6+.4*h21(cel+9.9));
      float s1=vn1(t*vit+hs*91.),s2=vn1(t*vit*2.9+hs*37.),s3=vn1(t*.23+hs*13.);
      float sc=1.-amp+amp*(s1*.6+s2*.4)*1.25;
      sc*=.75+.25*s3;                                   // lente respiration de l'air
      float tp=h21(cel+2.2);
      vec3 sc0=tp<.18?vec3(1.,.8,.62):tp>.78?vec3(.76,.85,1.):vec3(1.,.97,.93);
      sc0+=vec3(s2-.5,0.,.5-s2)*.35*(1.-alt);           // près de l'horizon, la couleur tremble un peu
      float nuage=1.-smoothstep(.16,.06,orig.b-orig.r)*smoothstep(.62,.8,dot(orig,vec3(.299,.587,.114)));   // nuages : blancs, peu bleus
      float vis=uStars*sky*smoothstep(.66,.8,uv.y)*nuage*(1.-lune)*(1.-exp(-ds*ds*40.));
      g+=sc0*coeur*(.45+1.4*mag)*sc*vis;
      g+=sc0*exp(-dd*dd/(r*r*9.))*.18*mag*sc*vis;      // léger halo des plus brillantes
    }
  }
  // brume au creux du vallon
  float m=fbm(uv*vec2(5.,12.)+vec2(t*.012,0.));
  float band=smoothstep(.42,.55,uv.y)*smoothstep(.7,.58,uv.y);
  g=mix(g,mix(uSkyH,vec3(1.),.55)*(1.-uNight*.65),uMist*band*smoothstep(.35,.75,m)*.75);
  g*=1.-.32*length(vUv-.5)*(.3+uNight*1.2);
  gl_FragColor=vec4(g,1.);
}`;

  // Une seule toile pour tout le site : quand la page d'accueil est réécrite (données relues), elle passe
  // dans la nouvelle bannière avec son contexte WebGL, sans recharger la photo ni refaire le fondu
  let E = null;

  function creer(img) {
    const canvas = document.createElement('canvas');
    canvas.className = 'bandeau__ciel';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, premultipliedAlpha: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ['uTex', 'uTime', 'uI', 'uDpr', 'uSat', 'uCon', 'uBri', 'uSkyAmt', 'uSunA', 'uMist', 'uStars', 'uMoon', 'uShad', 'uNight', 'uPtr', 'uSun', 'uWin', 'uTint', 'uSkyT', 'uSkyH', 'uSunC']
      .forEach(n => { U[n] = gl.getUniformLocation(prog, n); });
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
      .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    gl.uniform1i(U.uTex, 0);
    gl.uniform1f(U.uI, img.naturalWidth / img.naturalHeight);
    canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); arreter(); });
    return { canvas, gl, U, img, src: img.currentSrc || img.src, larg: 0, haut: 0, dpr: 1, ptr: { x: 0, y: 0, tx: 0, ty: 0 }, cur: null, t: 0, avant: 0, raf: 0, visible: false };
  }

  // Taille de la toile : celle de la photo à l'écran, en pixels réels, sans dépasser ~2,6 millions de pixels
  function dimensionner() {
    const { canvas, gl, U, img } = E;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h)));
    if (w !== E.larg || h !== E.haut || dpr !== E.dpr) {
      E.larg = w; E.haut = h; E.dpr = dpr;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    // Même cadrage que la photo (object-fit: cover ; object-position lu dans la feuille de styles)
    const I = img.naturalWidth / img.naturalHeight, A = w / h;
    const sx = A > I ? 1 : A / I, sy = A > I ? I / A : 1;
    const pos = (getComputedStyle(img).objectPosition || '50% 50%').split(' ').map(v => (v.endsWith('%') ? parseFloat(v) / 100 : .5));
    gl.uniform4f(U.uWin, pos[0] * (1 - sx), (1 - (pos[1] ?? .5)) * (1 - sy), sx, sy);
    gl.uniform1f(U.uDpr, dpr);
  }

  // Heure : celle du visiteur, ou l'aperçu demandé dans l'adresse
  const APERCU = new URLSearchParams(location.search).get('ciel');
  const HEURES = { aube: 7.5, matin: 10, ete: 15, soir: 19.3, nuit: 23 };
  function heure(t) {
    if (APERCU && HEURES[APERCU] !== undefined) return HEURES[APERCU];
    if (APERCU === 'journee') return (5 + t / 2) % 24;
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60;
  }

  function image(now) {
    E.raf = 0;
    if (!E.canvas.isConnected || document.hidden || document.documentElement.classList.contains('hero-parti')) { E.avant = 0; return; }
    const dt = E.avant ? Math.min((now - E.avant) / 1000, .05) : 0;
    E.avant = now; E.t = (E.t + dt) % 2000;
    const { gl, U, ptr } = E;
    dimensionner();
    ptr.x += (ptr.tx - ptr.x) * .06; ptr.y += (ptr.ty - ptr.y) * .06;
    const cible = lumiere(heure(E.t));
    if (E.larg < E.haut && cible.moon > 0) cible.sun = lerp(cible.sun, LUNE_PORTRAIT, cible.moon);
    if (!E.cur) E.cur = cible;
    else { const k = APERCU === 'journee' ? 1 : Math.min(1, dt * 2.2); for (const c in cible) E.cur[c] = lerp(E.cur[c], cible[c], k); }
    const c = E.cur;
    gl.uniform1f(U.uTime, E.t);
    gl.uniform2f(U.uPtr, ptr.x, ptr.y);
    gl.uniform3fv(U.uTint, c.tint); gl.uniform3fv(U.uSkyT, c.skyT); gl.uniform3fv(U.uSkyH, c.skyH); gl.uniform3fv(U.uSunC, c.sunC);
    gl.uniform2fv(U.uSun, c.sun);
    gl.uniform1f(U.uSat, c.sat); gl.uniform1f(U.uCon, c.con); gl.uniform1f(U.uBri, c.bri); gl.uniform1f(U.uSkyAmt, c.skyAmt);
    gl.uniform1f(U.uSunA, c.sunA); gl.uniform1f(U.uMist, c.mist); gl.uniform1f(U.uStars, c.stars); gl.uniform1f(U.uMoon, c.moon);
    gl.uniform1f(U.uShad, c.shad); gl.uniform1f(U.uNight, c.night);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!E.visible) { E.visible = true; requestAnimationFrame(() => E.canvas.classList.add('bandeau__ciel--visible')); }
    relancer();
  }
  function relancer() { if (E && !E.raf) E.raf = requestAnimationFrame(image); }
  function arreter() { if (!E) return; cancelAnimationFrame(E.raf); E.canvas.remove(); E = null; }

  // Souris : la photo bouge à peine, les plans proches plus que le fond (ordinateur seulement)
  window.addEventListener('pointermove', ev => {
    if (!E || ev.pointerType !== 'mouse') return;
    E.ptr.tx = ev.clientX / window.innerWidth * 2 - 1;
    E.ptr.ty = -(ev.clientY / window.innerHeight * 2 - 1);
  }, { passive: true });
  document.addEventListener('visibilitychange', relancer);
  new MutationObserver(relancer).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  function demarrer(img) {
    if (!img || !img.parentNode) return;
    const pret = () => {
      if (!img.isConnected || !img.naturalWidth) return;
      // Même photo qu'avant (page réécrite) : la toile passe dans la nouvelle bannière, déjà visible
      if (E && E.src === (img.currentSrc || img.src)) {
        E.img = img;
        img.after(E.canvas);
        relancer();
        return;
      }
      arreter();
      try { E = creer(img); } catch (e) { E = null; }
      if (!E) return;
      img.after(E.canvas);
      // Le fondu commence quand la photo a fini son entrée (léger zoom, voir src/styles.css)
      const anims = img.getAnimations ? img.getAnimations() : [];
      Promise.all(anims.map(a => a.finished.catch(() => {}))).then(relancer);
    };
    if (img.complete && img.naturalWidth) pret(); else img.addEventListener('load', pret, { once: true });
  }

  window.EffetsSoulaines = Object.assign(window.EffetsSoulaines || {}, { ciel: { demarrer } });
})();
