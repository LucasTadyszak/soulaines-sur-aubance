/* =====================================================================
   Effets en relief, avec three.js (servi depuis le site, voir scripts/build-site.mjs) :
   - confettis : page de remerciement après une réservation (canons de papier, cœurs, fanions,
     étoiles et paillettes dorées, serpentins) ;
   - lampion : page introuvable, un lampion allumé qui s'éteint en quatre secondes, jamais deux fois pareil.
   Chargé à la demande par src/app.js (chargerEffets), jamais sur l'appareil qui demande moins d'animations.
   La version de three.js est fixée dans package.json ; elle compte dans le nom du fichier (serveur/site.js).
   ===================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Shape, ShapeGeometry, PlaneGeometry,
  CircleGeometry, SphereGeometry, CylinderGeometry, TorusGeometry, MeshLambertMaterial, MeshPhongMaterial, MeshBasicMaterial,
  ShaderMaterial, SpriteMaterial, Sprite, InstancedMesh, Mesh, Group, Object3D, Vector3, Color, CanvasTexture,
  DoubleSide, AdditiveBlending, SRGBColorSpace, LinearSRGBColorSpace,
} from 'three';

const nouveauRendu = (canvas, alpha) => {
  const r = new WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'low-power' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  return r;
};

/* ---------- Confettis ---------- */
// Posés sur toute la fenêtre (body) : ils survivent à la page réécrite quand ses données sont relues,
// et s'arrêtent si l'on quitte la page (plus d'élément data-confettis)
function confettis() {
  const canvas = document.createElement('canvas');
  canvas.className = 'confettis';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const r = nouveauRendu(canvas, true);
  const scene = new Scene(), cam = new PerspectiveCamera(40, 1, .1, 100);
  cam.position.z = 12;
  let asp = 1;
  const taille = () => { const w = window.innerWidth, h = window.innerHeight; r.setSize(w, h, false); asp = w / h; cam.aspect = asp; cam.updateProjectionMatrix(); };
  taille();
  window.addEventListener('resize', taille);
  scene.add(new HemisphereLight(0xffffff, 0xcfe3d0, 2.4));
  const dl = new DirectionalLight(0xffffff, 1.9); dl.position.set(2, 4, 6); scene.add(dl);

  const forme = pts => { const s = new Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath(); return new ShapeGeometry(s); };
  const etoile = (R, ri) => forme([...Array(10)].map((_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? ri : R; return [Math.cos(a) * q, Math.sin(a) * q]; }));
  const coeur = s => {
    const h = new Shape(); h.moveTo(0, -.35 * s);
    h.bezierCurveTo(-.55 * s, .02 * s, -.32 * s, .42 * s, 0, .16 * s); h.bezierCurveTo(.32 * s, .42 * s, .55 * s, .02 * s, 0, -.35 * s);
    return new ShapeGeometry(h, 10);
  };
  const serpentin = () => {   // ruban de papier enroulé en hélice
    const g = new PlaneGeometry(.055, 1.5, 1, 70), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = (y / 1.5 + .5) * Math.PI * 6, R = .11 + x; p.setXYZ(i, Math.cos(a) * R, y, Math.sin(a) * R); }
    g.computeVertexNormals();
    return g;
  };
  // Couleurs du site : vert, soleil, rouge, olive, orangé, blanc, menthe, jaune ; et des ors
  const PAPIER = [0x1E6B4A, 0xF2A93B, 0xD70015, 0x4F7F1C, 0xE9965A, 0xFFFFFF, 0x7DC7A0, 0xF7D26A], OR = [0xD4A537, 0xE8C468, 0xC9962B, 0xF0D78C];
  const papier = new MeshLambertMaterial({ side: DoubleSide });
  const or = new MeshPhongMaterial({ side: DoubleSide, specular: 0xfff2c0, shininess: 90 });
  const petit = window.innerWidth < 720 ? .6 : 1;   // téléphone : moins de pièces
  const TYPES = [
    { geo: new PlaneGeometry(.34, .2), n: 100, drag: 1.6, term: 2.2, flut: .9, spin: 12, mat: papier, pal: PAPIER },
    { geo: new CircleGeometry(.12, 18), n: 55, drag: 2.0, term: 1.6, flut: 1.3, spin: 9, mat: papier, pal: PAPIER },
    { geo: coeur(.42), n: 26, drag: 2.3, term: 1.35, flut: 1.1, spin: 5, mat: papier, pal: [0xD70015, 0xE9965A, 0xF2A93B, 0xFFFFFF] },
    { geo: forme([[-.13, .13], [.13, .13], [0, -.17]]), n: 36, drag: 1.9, term: 1.7, flut: 1.0, spin: 8, mat: papier, pal: PAPIER },
    { geo: etoile(.2, .085), n: 30, drag: 1.5, term: 2.4, flut: .6, spin: 13, mat: or, pal: OR },
    { geo: new PlaneGeometry(.085, .085), n: 90, drag: 1.2, term: 2.8, flut: .3, spin: 22, mat: or, pal: OR },
    { geo: serpentin(), n: 12, drag: 2.8, term: 1.0, flut: .5, spin: 2.2, mat: papier, pal: [0x1E6B4A, 0xF2A93B, 0xD70015, 0xE9965A] },
  ];
  const col = new Color(), dum = new Object3D();
  TYPES.forEach(T => {
    T.n = Math.max(6, Math.round(T.n * petit));
    T.mesh = new InstancedMesh(T.geo, T.mat, T.n);
    T.parts = [];
    for (let i = 0; i < T.n; i++) {
      T.mesh.setColorAt(i, col.setHex(T.pal[i % T.pal.length]));
      T.parts.push({ p: new Vector3(), v: new Vector3(), r: new Vector3(), rv: new Vector3(), life: 0, wait: 0, s: 1, ph: Math.random() * 9 });
    }
    T.mesh.instanceColor.needsUpdate = true;
    T.mesh.frustumCulled = false;
    scene.add(T.mesh);
  });
  const demi = () => { const h = Math.tan(20 * Math.PI / 180) * 12; return [h * asp, h]; };
  // Deux canons, dans les coins du bas ; ensuite une petite pluie depuis le haut
  function canons() {
    const [w, h] = demi();
    TYPES.forEach(T => T.parts.forEach((p, i) => {
      const g = i % 2 === 0;
      p.p.set(g ? -w * .92 : w * .92, -h * .95, (Math.random() - .5) * 2);
      const a = (g ? 62 : 118) * Math.PI / 180 + (Math.random() - .5) * .6, sp = (10 + Math.random() * 9) * (T.term < 1.2 ? .7 : 1);
      p.v.set(Math.cos(a) * sp, Math.sin(a) * sp * (.85 + Math.random() * .4), (Math.random() - .5) * 3);
      p.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.rv.set((Math.random() - .5) * T.spin, (Math.random() - .5) * T.spin * .6, (Math.random() - .5) * T.spin * .4);
      p.life = 3.2 + Math.random() * 1.8; p.wait = Math.random() * .15; p.s = .75 + Math.random() * .6;
    }));
  }
  let raf = 0, avant = 0, t = 0, fin = 0;
  function fermer() {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', taille);
    TYPES.forEach(T => T.geo.dispose()); papier.dispose(); or.dispose();
    r.dispose(); canvas.remove();
  }
  function image(now) {
    raf = requestAnimationFrame(image);
    if (!document.querySelector('[data-confettis]')) { fermer(); return; }
    const dt = avant ? Math.min((now - avant) / 1000, .05) : 0;
    avant = now; t += dt;
    let vivantes = 0;
    TYPES.forEach(T => {
      T.parts.forEach((p, i) => {
        if (p.wait > 0) { p.wait -= dt; dum.scale.setScalar(0); vivantes++; }
        else if (p.life > 0) {
          p.life -= dt; vivantes++;
          p.v.y -= 9 * dt; p.v.x *= 1 - T.drag * dt; p.v.z *= 1 - T.drag * dt; p.v.y *= 1 - T.drag * .55 * dt; p.v.y = Math.max(p.v.y, -T.term);
          if (p.v.y < 0) p.p.x += Math.sin(t * 3 * T.flut + p.ph) * T.flut * .55 * dt;   // le papier hésite en tombant
          p.p.addScaledVector(p.v, dt);
          p.r.x += p.rv.x * dt; p.r.y += p.rv.y * dt; p.r.z += p.rv.z * dt;
          dum.position.copy(p.p); dum.rotation.set(p.r.x, p.r.y, p.r.z); dum.scale.setScalar(p.s * Math.min(1, p.life * 1.5));
        } else dum.scale.setScalar(0);
        dum.updateMatrix(); T.mesh.setMatrixAt(i, dum.matrix);
      });
      T.mesh.instanceMatrix.needsUpdate = true;
    });
    r.render(scene, cam);
    if (!vivantes && t > 1) { if (!fin) fin = now; if (now - fin > 200) fermer(); }   // tout est tombé : la toile disparaît
  }
  setTimeout(() => { canons(); raf = requestAnimationFrame(image); }, 250);
}

/* ---------- Lampion de la page introuvable ---------- */
function lampion(hote) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  hote.prepend(canvas);
  const halo = hote.querySelector('.lampion-404__halo'), mot = hote.querySelector('.lampion-404__mot'), bouton = hote.querySelector('.lampion-404__rallumer');
  const r = nouveauRendu(canvas, true);
  const scene = new Scene(), cam = new PerspectiveCamera(36, 1, .1, 100);
  cam.position.set(0, -.6, 10);
  const taille = () => { const w = hote.clientWidth, h = hote.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  taille();
  const obsTaille = new ResizeObserver(taille); obsTaille.observe(hote);

  const texture = f => { const c = document.createElement('canvas'); c.width = c.height = 128; f(c.getContext('2d'), 128); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; };
  const degrade = (arrets) => texture((g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); arrets.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
  const LUEUR = degrade([[0, 'rgba(255,225,150,1)'], [.35, 'rgba(255,170,70,.35)'], [1, 'rgba(255,150,50,0)']]);
  const FUMEE = degrade([[0, 'rgba(220,228,224,.55)'], [1, 'rgba(220,228,224,0)']]);

  // Papier plissé : les plis creusent la sphère, la lumière passe au travers et se réchauffe en mourant
  const U = { uColor: { value: new Color().setHex(0xF2A93B, LinearSRGBColorSpace) }, uLit: { value: 1 }, uWarm: { value: 0 }, uPleat: { value: .13 } };
  const corps = new ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vN;varying vec3 vV;varying vec2 vUv;uniform float uPleat;
      void main(){vUv=uv;vec3 p=position;float th=uv.x*6.2831853;p.xz*=1.-uPleat*(1.-abs(sin(th*5.)));
      vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec3 vN;varying vec3 vV;varying vec2 vUv;uniform vec3 uColor;uniform float uLit,uWarm;
      void main(){float f=clamp(dot(normalize(vN),normalize(vV)),0.,1.);
        float rib=1.-smoothstep(0.,.16,abs(sin(vUv.x*31.4159265)));
        vec3 chaud=mix(vec3(1.,.8,.45),vec3(1.,.38,.1),uWarm);
        vec3 base=mix(uColor,uColor*vec3(1.,.62,.42),uWarm);
        vec3 lit=base*(.55+.95*pow(f,1.3))+chaud*.32*pow(f,3.2);
        vec3 off=uColor*vec3(.2,.22,.25)*(.45+.55*f);
        vec3 col=mix(off,lit,clamp(uLit,0.,1.2));
        col*=1.-.6*rib*(.55+.45*min(uLit,1.))*(1.-.45*pow(f,2.)*min(uLit,1.));
        col*=.97+.03*sin(vUv.y*220.+vUv.x*40.);col*=.78+.22*sin(vUv.y*3.14159265);
        gl_FragColor=vec4(col,1.);}`,
  });
  const L = new Group(); L.position.y = 2.25; L.scale.setScalar(1.25); scene.add(L);
  const ballon = new Mesh(new SphereGeometry(1, 64, 40), corps); ballon.scale.set(.8, 1, .8); ballon.position.y = -1.5; L.add(ballon);
  const laque = new MeshBasicMaterial({ color: 0x3b2a1a }), laiton = new MeshBasicMaterial({ color: 0xD9A441 });
  [[-.47, .25, .31], [-2.53, .31, .25]].forEach(([y, a, b]) => { const c = new Mesh(new CylinderGeometry(a, b, .15, 24), laque); c.position.y = y; L.add(c); });
  [-.54, -2.46].forEach(y => { const t = new Mesh(new TorusGeometry(.27, .022, 8, 28), laiton); t.rotation.x = Math.PI / 2; t.position.y = y; L.add(t); });
  const fil = new Mesh(new CylinderGeometry(.012, .012, 3, 6), new MeshBasicMaterial({ color: 0x9fc4b6 })); fil.position.y = 1.1; L.add(fil);
  const gland = new Group(); gland.position.y = -2.68; L.add(gland);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, s = new Mesh(new CylinderGeometry(.008, .014, .6, 5), laiton); s.position.set(Math.cos(a) * .035, -.3, Math.sin(a) * .035); gland.add(s); }
  const lueur = new Sprite(new SpriteMaterial({ map: LUEUR, blending: AdditiveBlending, transparent: true, depthWrite: false }));
  lueur.scale.set(6, 6.6, 1); lueur.position.set(0, -1.5, -.3); L.add(lueur);
  const fumees = [...Array(7)].map(() => { const s = new Sprite(new SpriteMaterial({ map: FUMEE, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s); return { s, age: -1, dx: 0 }; });

  /* Extinction en quatre secondes (après une seconde d'allumage) : déclin, deux sursauts placés au hasard,
     vacillement qui grandit à mesure que la flamme faiblit, dernier souffle. Jamais deux fois la même. */
  const ALLUMAGE = .9, DUREE = 4;
  let cycle = null;
  const nouveauCycle = () => {
    cycle = { t: 0, s1: 1.9 + Math.random() * .7, s2: 3.1 + Math.random() * .35, a1: .12 + Math.random() * .1, a2: .08 + Math.random() * .08, f: Math.random() * 9, fume: false };
    mot.classList.remove('lampion-404__mot--visible');
    relancer();
  };
  function eclat(t) {
    const c = cycle;
    if (t < ALLUMAGE) return Math.min(1.12, t / .4) * (t < .4 ? 1 : 1 + .12 * Math.exp(-(t - .4) * 7));   // allumage, petite flambée
    const s = t - ALLUMAGE;
    if (s >= DUREE) return 0;
    const u = s / DUREE;
    let k = Math.pow(1 - u, 1.35) + c.a1 * Math.exp(-Math.pow((s - c.s1) / .22, 2)) + c.a2 * Math.exp(-Math.pow((s - c.s2) / .15, 2));
    k *= 1 + (Math.sin(s * 23 + c.f) * .5 + Math.sin(s * 37.3 + c.f * 2) * .3 + Math.sin(s * 61.7) * .2) * (.02 + .3 * u * u);
    if (s > 3.6) k *= Math.max(0, 1 - (s - 3.6) / .4);
    return Math.max(0, Math.min(1.12, k));
  }

  let raf = 0, avant = 0, t = 0, visible = false;
  const obsVue = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !cycle) nouveauCycle();   // il s'allume quand on le voit
    relancer();
  }, { threshold: .4 });
  obsVue.observe(hote);
  bouton.addEventListener('click', nouveauCycle);

  function fermer() {
    cancelAnimationFrame(raf); obsVue.disconnect(); obsTaille.disconnect();
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    LUEUR.dispose(); FUMEE.dispose(); r.dispose();
  }
  function relancer() { if (!raf) raf = requestAnimationFrame(image); }
  function image(now) {
    raf = 0;
    if (!hote.isConnected) { fermer(); return; }
    if (!visible || document.hidden) { avant = 0; return; }
    const dt = avant ? Math.min((now - avant) / 1000, .05) : 0;
    avant = now; t += dt;
    let k = 1;
    if (cycle) {
      cycle.t += dt; k = eclat(cycle.t);
      if (k === 0 && !cycle.fume && cycle.t > ALLUMAGE) { cycle.fume = true; fumees.forEach((f, i) => { f.age = -i * .22; f.dx = (Math.random() - .5) * .4; }); }
    }
    U.uLit.value = k; U.uWarm.value = Math.max(0, 1 - Math.min(k, 1)) * .95;
    lueur.material.opacity = Math.min(1, k) * .9; lueur.scale.set(5 + k, 5.6 + k, 1);
    halo.style.opacity = Math.min(1, k);
    const eteint = cycle && k === 0 && cycle.t > ALLUMAGE;
    mot.classList.toggle('lampion-404__mot--visible', !!eteint);
    L.rotation.z = Math.sin(t * 1.1) * .035; gland.rotation.z = Math.sin(t * 1.6) * .1;
    let fumee = false;
    fumees.forEach(f => {
      if (f.age === -1) return;
      f.age += dt; const a = f.age;
      if (a < 0) { f.s.material.opacity = 0; fumee = true; return; }
      if (a > 3.2) { f.age = -1; f.s.material.opacity = 0; return; }
      fumee = true;
      f.s.position.set(f.dx * a + Math.sin(a * 2 + f.dx * 9) * .15, 1.75 + a * .9, .2); f.s.scale.setScalar(.5 + a * .8);
      f.s.material.opacity = .45 * Math.sin(Math.min(1, a / 3.2) * Math.PI);
    });
    r.render(scene, cam);
    // Éteint et la fumée partie : le lampion se balance encore doucement, à un rythme réduit
    if (eteint && !fumee) { setTimeout(relancer, 60); return; }
    relancer();
  }
  hote.classList.add('lampion-404--actif');
}

window.EffetsSoulaines = Object.assign(window.EffetsSoulaines || {}, { fete: { confettis, lampion } });
