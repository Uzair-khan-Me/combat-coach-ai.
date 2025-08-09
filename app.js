// app.js — Combat Coach MVP web logic (fallback model if trainer.glb missing)
// MODEL_PATH fallback: models/trainer.glb (optional). If missing, a low-poly box renders.
// MediaPipe optional: works if loaded via CDN. Camera requires HTTPS or localhost.

const MODEL_PATH = 'models/trainer.glb';
const FOUNDER_IMG = 'assets/founder.jpg';

const btnCamera = document.getElementById('btnCamera');
const btnSkip = document.getElementById('btnSkip');
const btnReset = document.getElementById('btnReset');
const video = document.getElementById('video');
const cameraWrap = document.getElementById('cameraWrap');
const scanStatus = document.getElementById('scanStatus');
const questions = document.getElementById('questions');
const qform = document.getElementById('qform');
const btnBack = document.getElementById('btnBack');
const sessionPanel = document.getElementById('sessionPanel');
const todayPlan = document.getElementById('todayPlan');
const levelEl = document.getElementById('level');
const xpFill = document.getElementById('xpFill');
const xpText = document.getElementById('xpText');
const founderImg = document.getElementById('founderImg');
founderImg.src = FOUNDER_IMG;

let state = { profile:null, stats:null, paid:false, currentPlan:null };
const defaults = { profile:{name:'You',age:null,height:null,weight:null,goal:'general',injury:'none'}, stats:{xp:0,level:1,sessions:[],streak:0,last:null} };

function loadState(){
  const p = JSON.parse(localStorage.getItem('cc_profile')||'null');
  const s = JSON.parse(localStorage.getItem('cc_stats')||'null');
  const paid = localStorage.getItem('cc_paid')==='1';
  state.profile = p||defaults.profile;
  state.stats = s||defaults.stats;
  state.paid = paid;
  renderProfile();
}
function saveState(){ localStorage.setItem('cc_profile',JSON.stringify(state.profile)); localStorage.setItem('cc_stats',JSON.stringify(state.stats)); }
function renderProfile(){
  document.getElementById('greet').innerText = state.profile.name ? `Ready, ${state.profile.name}?` : 'Ready to train?';
  levelEl.innerText = state.stats.level;
  const needed = xpForLevel(state.stats.level);
  const pct = Math.min(100, Math.round((state.stats.xp/needed)*100));
  xpFill.style.width = pct + '%';
  xpText.innerText = `${state.stats.xp}/${needed} XP`;
}
function xpForLevel(l){ return 100*l; }
function grantXP(xp,note){
  state.stats.xp += xp;
  state.stats.sessions.push({date:new Date().toLocaleString(), xp, note});
  const last = state.stats.last ? new Date(state.stats.last) : null;
  const now = new Date();
  if (last && (now - last) < (48*3600*1000)) state.stats.streak = (state.stats.streak||0)+1; else state.stats.streak = 1;
  state.stats.last = now.toISOString();
  const needed = xpForLevel(state.stats.level);
  if (state.stats.xp >= needed){ state.stats.xp = state.stats.xp - needed; state.stats.level += 1; alert(`Level up! Now Level ${state.stats.level}`); }
  saveState(); renderProfile(); updatePlanAfterProgress();
}
function generatePlan(profile, level, scanData){
  const difficulty = Math.min(1 + Math.floor(level/3),4);
  const goal = profile.goal || 'general';
  let styles = ['boxing','kickboxing'];
  if (goal === 'martial') styles = ['boxing','muay_thai','wrestling'];
  if (goal === 'build') styles = ['wrestling','mma'];
  if (goal === 'lose') styles = ['boxing','hiit'];
  const exercises=[];
  for (let i=0;i<4;i++){
    const type = i%2===0 ? 'tech' : 'cond';
    const name = type==='tech' ? `${styles[i%styles.length]} drill` : (difficulty<=2 ? 'bodyweight circuit' : 'weighted circuit');
    const xp = type==='tech' ? 12 + difficulty*3 : 15 + difficulty*5;
    const locked = (!state.paid && state.stats.level < 5 && i>=2);
    exercises.push({ id:`ex${i}`, name, duration: type==='tech' ? '10-20m' : '15-30m', xp, locked });
  }
  return { styles, exercises, difficulty, source: scanData ? 'camera' : 'self-report' };
}
function renderToday(plan){
  state.currentPlan = plan;
  todayPlan.innerHTML = '';
  plan.exercises.forEach(ex => {
    const div = document.createElement('div');
    div.className = 'planItem';
    div.innerHTML = `<div><strong>${ex.name}</strong><div class="small muted">${ex.duration}</div></div>
      <div><button ${ex.locked ? 'disabled' : ''} data-id="${ex.id}" class="btn primary smallBtn">${ex.locked ? 'Locked' : 'Start'}</button></div>`;
    todayPlan.appendChild(div);
  });
  sessionPanel.classList.remove('hidden');
  document.querySelectorAll('.planItem button').forEach(b => { b.onclick = ()=> startExercise(b.getAttribute('data-id')); });
}
function startExercise(id){
  const ex = state.currentPlan.exercises.find(e=>e.id===id);
  if (!ex || ex.locked) return alert('Locked. Upgrade to unlock.');
  document.querySelectorAll('.planItem button').forEach(btn=>btn.disabled=true);
  setTimeout(()=>{ document.querySelectorAll('.planItem button').forEach(btn=>btn.disabled=false); grantXP(ex.xp, `Completed ${ex.name}`); }, 3000);
}
function updatePlanAfterProgress(){ const plan = generatePlan(state.profile, state.stats.level); renderToday(plan); }

btnCamera.onclick = async ()=>{
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }});
    video.srcObject = stream; cameraWrap.classList.remove('hidden'); scanStatus.innerText = 'Scanning... hold still for 3s';
    if (typeof Pose !== 'undefined'){ await quickMediaPipeScan(); } else { await quickFallbackScan(); }
  } catch(err){
    console.warn('camera error', err);
    alert('Camera blocked. Run on HTTPS (GitHub Pages) or localhost server.');
  }
};
btnSkip.onclick = ()=>{ document.getElementById('intro').style.display='none'; questions.classList.remove('hidden'); };
btnReset.onclick = ()=>{ if (!confirm('Reset local progress?')) return; localStorage.clear(); state = { profile:defaults.profile, stats:defaults.stats, paid:false }; loadState(); location.reload(); };
btnBack.onclick = ()=>{ questions.classList.add('hidden'); document.getElementById('intro').style.display='block'; };
qform.onsubmit = (e)=>{ e.preventDefault(); const name=document.getElementById('name').value||'You'; const age=document.getElementById('age').value; const height=document.getElementById('height').value; const weight=document.getElementById('weight').value; const goal=document.getElementById('goal').value; const injury=document.getElementById('injury').value||'none'; state.profile={name,age,height,weight,goal,injury}; saveState(); const plan=generatePlan(state.profile,state.stats.level,null); renderToday(plan); document.getElementById('intro').style.display='block'; questions.classList.add('hidden'); };

async function quickMediaPipeScan(){
  scanStatus.innerText = 'Using MediaPipe for quick scan...';
  const pose = new Pose.Pose({ locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${f}` });
  pose.setOptions({ modelComplexity:0, smoothLandmarks:true, enableSegmentation:false });
  const frames=[];
  pose.onResults(res => { if (res.poseLandmarks) frames.push(res.poseLandmarks); });
  const camera = new Camera(video, { onFrame: async ()=>{ await pose.send({ image: video }); }, width:640, height:480 });
  camera.start(); await new Promise(r=>setTimeout(r,3000)); camera.stop();
  const analysis = analyzeFrames(frames);
  scanStatus.innerText = 'Scan complete';
  state.profile = state.profile || defaults.profile; saveState(); const plan = generatePlan(state.profile, state.stats.level, analysis); renderToday(plan);
}
async function quickFallbackScan(){ scanStatus.innerText='Quick camera check done'; state.profile = state.profile || defaults.profile; saveState(); const plan = generatePlan(state.profile, state.stats.level, null); renderToday(plan); }
function analyzeFrames(frames){ if (!frames || frames.length===0) return null; let vis=0,c=0,shoulderDiffs=[]; frames.forEach(frame=>{ const l=frame[11], r=frame[12]; if (l && r){ vis+=(l.visibility||0)+(r.visibility||0); c+=2; shoulderDiffs.push(Math.abs(l.x-r.x)); }}); const avgVis = c?vis/c:0; const avgShoulder = shoulderDiffs.length?shoulderDiffs.reduce((a,b)=>a+b,0)/shoulderDiffs.length:0; return { avgVis, avgShoulder }; }

document.getElementById('fb_easy').onclick = ()=>{ state.stats.xp += 5; saveState(); renderProfile(); alert('Next session will scale up.'); updatePlanAfterProgress(); };
document.getElementById('fb_ok').onclick = ()=>{ alert('Nice. Keep going.'); };
document.getElementById('fb_hard').onclick = ()=>{ state.profile._reduce = (state.profile._reduce||0)+1; saveState(); alert('Noted. Next session will ease off.'); updatePlanAfterProgress(); };

document.getElementById('buyBtn').onclick = ()=>{ if (confirm('Demo unlock: mark this browser as PRO for $10 (stub).')){ state.paid = true; localStorage.setItem('cc_paid','1'); state.stats.xp += 20; saveState(); renderProfile(); updatePlanAfterProgress(); } };

loadState(); renderProfile();
updatePlanAfterProgress();

// --- Three.js loader with fallback box ---
let scene, camera3, renderer, mixer, clock;
function initThree(){
  const wrap = document.getElementById('threeWrap'); const w = wrap.clientWidth, h = wrap.clientHeight;
  scene = new THREE.Scene(); camera3 = new THREE.PerspectiveCamera(35, w/h, 0.1, 1000); camera3.position.set(0,1.5,3);
  renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true }); renderer.setSize(w,h); renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  wrap.innerHTML = ''; wrap.appendChild(renderer.domElement);
  const light = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2); scene.add(light);
  const dir = new THREE.DirectionalLight(0xffffff, 0.8); dir.position.set(5,10,7); scene.add(dir);
  const grid = new THREE.Mesh(new THREE.BoxGeometry(6,0.02,6), new THREE.MeshStandardMaterial({ color:0x071827 })); grid.position.y = -0.9; scene.add(grid);
  clock = new THREE.Clock();
  const controls = new THREE.OrbitControls(camera3, renderer.domElement); controls.target.set(0,1,0); controls.update();
  loadModel();
  window.addEventListener('resize', onResize);
  animate();
}
function loadModel(){
  const loader = new THREE.GLTFLoader();
  loader.load(MODEL_PATH, gltf => {
    const model = gltf.scene; model.scale.set(1.3,1.3,1.3); model.position.set(0,-0.9,0); scene.add(model);
    if (gltf.animations && gltf.animations.length){ mixer = new THREE.AnimationMixer(model); const action = mixer.clipAction(gltf.animations[0]); action.play(); }
  }, undefined, err => {
    console.warn('Model load failed:', err);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.6,1.6,0.4), new THREE.MeshStandardMaterial({ color:0xff416c }));
    box.position.set(0,-0.1,0); scene.add(box);
  });
}
function animate(){ requestAnimationFrame(animate); const dt = clock ? clock.getDelta() : 0.016; if (mixer) mixer.update(dt); renderer.render(scene, camera3); }
function onResize(){ const wrap=document.getElementById('threeWrap'); const w=wrap.clientWidth, h=wrap.clientHeight; renderer.setSize(w,h); camera3.aspect = w/h; camera3.updateProjectionMatrix(); }
initThree();
