const canvas = document.getElementById('manifold');
const ctx = canvas.getContext('2d');
const Cx = canvas.width/2, Cy = canvas.height/2;

// Controls
const showOverlay = document.getElementById('showOverlay');
const ovAlpha = document.getElementById('ovAlpha');
const ovMode = document.getElementById('ovMode');
const dLbls = [
  document.getElementById('d1Lbl'),
  document.getElementById('d2Lbl'),
  document.getElementById('d3Lbl'),
  document.getElementById('d4Lbl'),
];
const dMuls = [
  document.getElementById('d1Mul'),
  document.getElementById('d2Mul'),
  document.getElementById('d3Mul'),
  document.getElementById('d4Mul'),
];

function setOverlayModeClass(){
  const ovCard = document.querySelector('.overlay.card');
  if(ovMode.value === 'manual') ovCard.classList.add('manual');
  else ovCard.classList.remove('manual');
}
setOverlayModeClass();
ovMode.addEventListener('change', ()=>{ setOverlayModeClass(); compute(); });

const DIM_COLS = ['#60a5fa','#34d399','#f59e0b','#a78bfa'];
const DIM_ANGS = [-Math.PI/2, 0, Math.PI/2, Math.PI]; // up, right, down, left

function radialLayout(n, radius){
  const nodes = [];
  for(let i=0;i<n;i++){
    const th = (i/n)*Math.PI*2 - Math.PI/2;
    nodes.push({x:Cx + radius*Math.cos(th), y:Cy + radius*Math.sin(th), th});
  }
  return nodes;
}

function sigm(x){ return 1/(1+Math.exp(-x)); }
function clamp01(x){ return Math.max(0, Math.min(1, x)); }

function infosophyDimsAuto(r){
  // r has: gap, spread, cond, B, t, w_norm, trace
  const posGap = clamp01(Math.tanh(r.gap));
  const invCond = clamp01(1 - Math.log(1+r.cond)/Math.log(1+7));
  const invSpread = clamp01(1/(1+r.spread));
  const posB = sigm(r.B);
  const traceNorm = clamp01(Math.tanh(r.trace/5));

  const truth = clamp01(0.6*posGap + 0.4*invCond);
  const harmony = clamp01(0.6*invSpread + 0.4*posB);
  const meaning = clamp01(0.5*r.t + 0.5*traceNorm);
  const value = clamp01(r.w_norm);
  return [truth, harmony, meaning, value];
}

function drawManifold(data){
  const results = data.results;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // background axes
  ctx.globalAlpha = 0.2; ctx.strokeStyle = '#2a3346';
  ctx.beginPath(); ctx.moveTo(Cx,20); ctx.lineTo(Cx,canvas.height-20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20,Cy); ctx.lineTo(canvas.width-20,Cy); ctx.stroke();
  ctx.globalAlpha = 1;

  const keys = Object.keys(results);
  const nodes = radialLayout(keys.length, 220);

  // central node
  ctx.fillStyle = '#152238';
  ctx.strokeStyle = '#415472';
  ctx.beginPath(); ctx.arc(Cx,Cy,38,0,Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#dbeafe'; ctx.font = '700 14px ui-sans-serif'; ctx.textAlign='center';
  ctx.fillText('Resonance', Cx, Cy-2);
  ctx.font = '11px ui-sans-serif'; ctx.fillStyle = '#93c5fd';
  ctx.fillText('Manifold', Cx, Cy+12);

  // spokes
  ctx.globalAlpha = .6; ctx.strokeStyle = '#27405e';
  for(const n of nodes){ ctx.beginPath(); ctx.moveTo(Cx,Cy); ctx.lineTo(n.x,n.y); ctx.stroke(); }
  ctx.globalAlpha = 1;

  // problem nodes
  keys.forEach((k,i)=>{
    const r = results[k];
    const n = nodes[i];
    const size = 14 + 70*r.w_norm; // base size
    const grad = ctx.createRadialGradient(n.x,n.y,4, n.x,n.y,size);
    grad.addColorStop(0, r.color || '#6ca8ff');
    grad.addColorStop(1, '#0b1020');
    ctx.beginPath(); ctx.fillStyle = grad; ctx.strokeStyle = '#1f2b3f';
    ctx.arc(n.x,n.y,size,0,Math.PI*2); ctx.fill(); ctx.stroke();

    // label
    ctx.fillStyle = '#e5e7eb'; ctx.font = '600 12px ui-sans-serif'; ctx.textAlign='center';
    ctx.fillText(r.title, n.x, n.y - size - 6);

    // metric rings
    const gap = clamp01(r.gap/3);
    const cond = Math.min(6, Math.max(1, r.cond));
    ctx.beginPath(); ctx.strokeStyle = '#34d399'; ctx.lineWidth = 3;
    ctx.arc(n.x,n.y,size+6,-Math.PI/2,-Math.PI/2 + gap*2*Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 3; ctx.globalAlpha=.7;
    ctx.arc(n.x,n.y,size+10,-Math.PI/2,-Math.PI/2 + (Math.log(1+cond)/Math.log(7))*2*Math.PI); ctx.stroke();
    ctx.globalAlpha=1; ctx.lineWidth=1;

    // Infosophy overlay
    if(showOverlay.checked){
      const dims = infosophyDimsAuto(r);
      const alpha = +ovAlpha.value;
      const mode = ovMode.value;
      ctx.globalAlpha = alpha;
      for(let j=0;j<4;j++){
        let val = dims[j];
        if(mode==='manual') val *= +dMuls[j].value;
        const ang = DIM_ANGS[j];
        const r0 = size + 16;
        const L = 8 + 36*val;
        const x0 = n.x + r0*Math.cos(ang);
        const y0 = n.y + r0*Math.sin(ang);
        const x1 = n.x + (r0+L)*Math.cos(ang);
        const y1 = n.y + (r0+L)*Math.sin(ang);
        ctx.beginPath();
        ctx.strokeStyle = DIM_COLS[j];
        ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke();
        ctx.lineWidth = 1;
      }
      ctx.globalAlpha = 1;
    }
  });
}

function buildOpTable(results){
  const host = document.getElementById('opTable');
  host.innerHTML = '';
  Object.keys(results).forEach(k=>{
    const r = results[k];
    const el = document.createElement('div');
    el.className = 'opcell';
    el.innerHTML = `
      <h4>${r.title}</h4>
      <div style="color:#93c5fd">${r.poetic}</div>
      <div class="minirow"><b>f</b>=${r.freq.toFixed(2)} · <b>w</b>=${r.w_norm.toFixed(3)}</div>
      <div class="minirow">gap=${r.gap.toFixed(3)} · spread=${r.spread.toFixed(3)} · cond=${r.cond.toFixed(3)} · 𝓑=${r.B.toFixed(3)}</div>
    `;
    host.appendChild(el);
  });
}

async function compute(){
  const payload = {
    mu: +document.getElementById('mu').value,
    sigma: +document.getElementById('sigma').value,
    nu: +document.getElementById('nu').value,
    alpha: +document.getElementById('alpha').value,
    beta: +document.getElementById('beta').value,
    regularizer: +document.getElementById('regularizer').value,
  };
  const res = await fetch('/api/compute', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
  const data = await res.json();

  // Update dimension legend labels
  const labels = [dLbls[0].value, dLbls[1].value, dLbls[2].value, dLbls[3].value];
  document.querySelectorAll('#legendDims .chip.dim').forEach((el,i)=>{ el.textContent = labels[i]; });

  drawManifold(data);
  buildOpTable(data.results);
}

['mu','sigma','nu','alpha','beta','regularizer','showOverlay','ovAlpha'].forEach(id=>{
  document.getElementById(id).addEventListener('input', compute);
});

dLbls.forEach(inp=> inp.addEventListener('input', compute));
dMuls.forEach(inp=> inp.addEventListener('input', compute));

['randomize','reset'].forEach(id=>{
  const el = document.getElementById(id);
  if(!el) return;
  el.addEventListener('click', ()=>{
    if(id==='randomize'){
      document.getElementById('mu').value = (Math.random()*2.5).toFixed(2);
      document.getElementById('sigma').value = (0.2 + Math.random()*1.3).toFixed(2);
    } else {
      document.getElementById('mu').value = 1.2;
      document.getElementById('sigma').value = 0.65;
      document.getElementById('nu').value = 3;
      document.getElementById('alpha').value = 1.0;
      document.getElementById('beta').value = 0.6;
      document.getElementById('regularizer').value = 0.05;
      document.getElementById('showOverlay').checked = true;
      document.getElementById('ovAlpha').value = 0.85;
      document.getElementById('ovMode').value = 'auto';
      setOverlayModeClass();
      ['Truth','Harmony','Meaning','Value'].forEach((v,i)=> dLbls[i].value = v);
      dMuls.forEach(el=> el.value = 1);
    }
    compute();
  });
});

compute();
