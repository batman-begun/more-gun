const W = 720;
const H = 1280;
const ASSET_URLS = {
  sceneA: "/assets/scene-a-bath.png",
  sceneBPanic: "/assets/scene-b-panic.png",
  sceneBRage: "/assets/scene-b-rage.png",
  roach: "/assets/roach-topdown.png",
  escapeStrip: "/assets/intro-escape-strip.png",
  rageStrip: "/assets/intro-rage-strip.png",
};

const clamp = (value        , min = 0, max = 1) => Math.max(min, Math.min(max, value));
const fract = (value        ) => value - Math.floor(value);
const hash = (value        ) => fract(Math.sin(value * 91.73 + 17.91) * 43758.5453);

function drawCover(ctx                          , image                  , zoom = 1, shiftX = 0, shiftY = 0) {
  const scale = Math.max(W / image.width, H / image.height) * zoom;
  const width = image.width * scale;
  const height = image.height * scale;
  ctx.drawImage(image, (W - width) / 2 + shiftX, (H - height) / 2 + shiftY, width, height);
}

function drawSheetFrame(
  ctx                          ,
  image                  ,
  frame        ,
  x        ,
  bottom        ,
  height        ,
  columns = 5,
  rows = 2,
) {
  const safeFrame = Math.max(0, Math.min(columns * rows - 1, frame));
  const sourceWidth = image.width / columns;
  const sourceHeight = image.height / rows;
  const sourceX = (safeFrame % columns) * sourceWidth;
  const sourceY = Math.floor(safeFrame / columns) * sourceHeight;
  const width = height * (sourceWidth / sourceHeight);
  ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x - width / 2, bottom - height, width, height);
}

function drawSteam(ctx                          , time        , amount = 1) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = `rgba(244,250,255,${0.16 * amount})`;
  ctx.fillRect(0, 0, W, H);

  const veil = ctx.createRadialGradient(W * 0.42, H * 0.6, 20, W * 0.42, H * 0.6, 265);
  veil.addColorStop(0, `rgba(255,255,255,${0.7 * amount})`);
  veil.addColorStop(0.5, `rgba(246,252,255,${0.42 * amount})`);
  veil.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = veil;
  ctx.fillRect(0, H * 0.34, W * 0.75, H * 0.55);

  ctx.filter = "blur(22px)";
  for (let i = 0; i < 8; i += 1) {
    const drift = fract(time * (0.035 + i * 0.003) + hash(i + 4));
    const x = W * (0.12 + hash(i + 13) * 0.55) + Math.sin(time * 0.0014 + i) * 28;
    const y = H * (0.82 - drift * 0.56);
    ctx.fillStyle = `rgba(255,255,255,${(0.1 + hash(i) * 0.12) * amount * (1 - drift * 0.45)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 70 + hash(i + 2) * 80, 30 + hash(i + 9) * 42, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCinematicRoaches(
  ctx                          ,
  image                  ,
  time        ,
  count        ,
  mode                              ,
) {
  const targetX = W * 0.43;
  const targetY = H * 0.58;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const seed = hash(i * 7 + (mode === "attack" ? 3 : mode === "panic" ? 11 : 21));
    const speed = mode === "attack" ? 0.00009 + hash(i + 2) * 0.00007 : 0.00013 + hash(i + 8) * 0.0001;
    const progress = fract(time * speed + seed);
    let x        ;
    let y        ;
    if (mode === "attack") {
      const startX = W * (0.72 + hash(i + 31) * 0.43);
      const startY = H * (0.52 + hash(i + 41) * 0.5);
      const endX = targetX + (hash(i + 18) - 0.5) * 135;
      const endY = targetY + (hash(i + 27) - 0.5) * 160;
      x = startX + (endX - startX) * progress + Math.sin(progress * 18 + i) * 10;
      y = startY + (endY - startY) * progress;
    } else {
      y = H * (0.25 + progress * 0.83);
      const spread = 70 + progress * W * 0.56;
      x = W / 2 + (hash(i + 53) * 2 - 1) * spread + Math.sin(progress * 20 + i) * 14;
    }
    const size = mode === "attack" ? 34 + progress * 64 : 28 + progress * 82;
    const angle = Math.atan2(targetY - y, targetX - x) + Math.PI / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.sin(time * 0.008 + i) * 0.08);
    ctx.globalAlpha = 0.72 + hash(i + 70) * 0.28;
    ctx.drawImage(image, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  ctx.restore();
}

function drawStripCuts(
  ctx                          ,
  sheet                  ,
  progress        ,
  cuts        ,
  bottom        ,
  baseHeight        ,
) {
  const cut = Math.min(cuts - 1, Math.floor(progress * cuts));
  const frame = Math.min(9, Math.floor((cut / cuts) * 10));
  const closeUp = cut % 5 === 1 || cut % 7 === 4;
  const height = baseHeight * (closeUp ? 1.22 : cut % 3 === 0 ? 0.94 : 1.05);
  const local = fract(progress * cuts);
  const shake = Math.sin(local * Math.PI) * (cut % 2 ? 8 : -8);
  const x = W / 2 + (cut % 4 === 0 ? -35 : cut % 4 === 2 ? 32 : 0) + shake;
  drawSheetFrame(ctx, sheet, frame, x, bottom + (closeUp ? 60 : 0), height);
}


const $ = selector => document.querySelector(selector);
const stage = $('.game-stage'), ctx = $('canvas').getContext('2d');
const assets = {};
let phase, start, guide, hold, pointer, pause;
function setIntroTime(p) {
  stage.style.setProperty('--intro-t',p);
  $('.sequence-meter i').style.width = Math.round(p*100)+'%';
  $('.not-enough').hidden = phase !== 'rage' || p <= .36;
}
function setPhase(next) {
  clearTimeout(hold);
  phase = next;
  stage.className = 'game-stage phase-'+phase;
  $('.front-door-ui').hidden = phase !== 'door';
  $('.tutorial-one').hidden = true;
  $('.tutorial-two').hidden = phase !== 'aimGate';
  $('.panic-copy').hidden = phase !== 'escape';
  $('.sequence-meter').hidden = !['escape','rage'].includes(phase);
  $('.sequence-meter span').textContent = phase === 'escape' ? 'PANIC → SURVIVE' : 'FEAR → RAGE → FIRE';
  $('button').hidden = true;
  setIntroTime(0);
  start = performance.now();
  guide = start + 1450;
  requestAnimationFrame(render);
}
function finish() {
  phase = 'end';
  $('.sequence-meter').hidden = true;
  $('button').hidden = false;
}
function render(now) {
  if (phase === 'door' && now >= guide) $('.tutorial-one').hidden = false;
      const elapsed = Math.max(0, now - start);
      ctx.clearRect(0, 0, W, H);

      if (phase === "door") {
        const pulse = Math.sin(elapsed * 0.0011);
        drawCover(ctx, assets.sceneA, 1.025 + elapsed * 0.000002, pulse * 3, -4);
        drawCinematicRoaches(ctx, assets.roach, elapsed, 13, "attack");
        drawSteam(ctx, elapsed, 1);
        setIntroTime((elapsed % 9000) / 9000);
      }

      if (phase === "escape") {
        const p = clamp(elapsed / 4200);
        setIntroTime(p);
        if (p < 0.23) {
          const beat = Math.floor(p * 100);
          const zoom = 1.12 + beat * 0.002;
          drawCover(ctx, assets.sceneA, zoom, beat % 2 ? 12 : -8, 10 + beat * 2);
          drawCinematicRoaches(ctx, assets.roach, elapsed + 1200, 20, "attack");
          drawSteam(ctx, elapsed, 0.88 - p * 2.1);
        } else {
          const actionP = clamp((p - 0.23) / 0.77);
          drawCover(ctx, assets.sceneBPanic, 1.06 + actionP * 0.08, 0, 18);
          ctx.fillStyle = "rgba(10,4,2,.18)";
          ctx.fillRect(0, 0, W, H);
          drawCinematicRoaches(ctx, assets.roach, elapsed + 2100, 27, "panic");
          drawStripCuts(ctx, assets.escapeStrip, actionP, 18, H * 1.025, H * 0.91);
          if (actionP < 0.35) {
            ctx.fillStyle = `rgba(225,248,255,${0.32 - actionP * 0.7})`;
            for (let i = 0; i < 28; i += 1) {
              const splash = actionP * (230 + hash(i) * 440);
              ctx.beginPath();
              ctx.arc(W * 0.46 + (hash(i + 3) - 0.5) * 330, H * 0.7 - splash, 2 + hash(i + 7) * 8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        if (p >= 1) {
          setIntroTime(1);
          setPhase("aimGate");
          return;
        }
      }

      if (phase === "aimGate") {
        drawCover(ctx, assets.sceneBPanic, 1.1, 0, 16);
        drawCinematicRoaches(ctx, assets.roach, elapsed + 3800, 25, "swarm");
        drawSheetFrame(ctx, assets.escapeStrip, 9, W / 2, H * 1.02, H * 0.98);
        setIntroTime(1);
      }

      if (phase === "rage") {
        const p = clamp(elapsed / 4300);
        setIntroTime(p);
        const cut = Math.floor(p * 14);
        drawCover(ctx, assets.sceneBRage, 1.06 + p * 0.12, cut % 2 ? 5 : -5, 8);
        drawCinematicRoaches(ctx, assets.roach, elapsed + 5200, 36, "swarm");
        drawStripCuts(ctx, assets.rageStrip, p, 14, H * 1.02, H * 0.95);
        if (p > 0.52) {
          const originX = W * (0.45 + Math.sin(elapsed * 0.006) * 0.03);
          const originY = H * 0.48;
          const spray = ctx.createLinearGradient(originX, originY, W * 0.76, H * 0.2);
          spray.addColorStop(0, "rgba(242,254,255,.9)");
          spray.addColorStop(0.55, "rgba(190,241,255,.34)");
          spray.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = spray;
          ctx.beginPath();
          ctx.moveTo(originX, originY);
          ctx.lineTo(W * 0.95, H * 0.12);
          ctx.lineTo(W * 0.84, H * 0.44);
          ctx.closePath();
          ctx.fill();
        }
        if (p >= 1) {
          setIntroTime(1);
          finish();
          return;
        }
      }
  requestAnimationFrame(render);
}
function release() {
  clearTimeout(hold);
  pointer = null;
}
function aim(e) {
  if (phase === 'aimGate' && e.clientY-stage.getBoundingClientRect().top < stage.clientHeight*.6 && !pointer.armed) {
    pointer.armed = true;
    hold = setTimeout(()=>setPhase('rage'),300);
  }
}
stage.onpointerdown = e => {
  if (!e.isPrimary || !['door','aimGate'].includes(phase)) return;
  pointer = {x:e.clientX,y:e.clientY};
  stage.setPointerCapture(e.pointerId);
  aim(e);
};
stage.onpointermove = e => {
  if (!pointer || !e.isPrimary) return;
  const dy = (pointer.y-e.clientY)*H/stage.clientHeight;
  if (phase==='door' && !$('.tutorial-one').hidden && dy>68 && dy>Math.abs(pointer.x-e.clientX)*W/stage.clientWidth*1.15) setPhase('escape');
  aim(e);
};
stage.onlostpointercapture = stage.onpointercancel = stage.onpointerup = e => { if(e.isPrimary) release(); };
$('button').onclick = () => setPhase('door');
document.onkeydown = e => {
  if(e.repeat || !['Enter',' '].includes(e.key)) return;
  if(phase==='door' && !$('.tutorial-one').hidden) setPhase('escape');
  else if(phase==='aimGate') setPhase('rage');
};
document.onvisibilitychange = () => {
  release();
  if(document.hidden) pause=performance.now();
  else if(pause) { start+=performance.now()-pause; pause=0; }
};
Promise.all(Object.entries(ASSET_URLS).map(async ([key,url])=>{
  const img=new Image();
  img.src=url;
  await img.decode();
  assets[key]=img;
})).then(()=>{
  $('.loading').hidden=true;
  setPhase('door');
}).catch(()=>{
  $('.loading').textContent='LỖI TẢI ẢNH · TẢI LẠI TRANG';
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(console.error);
