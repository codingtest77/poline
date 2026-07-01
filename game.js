// --- Элементы DOM ---
const menuScreen = document.getElementById('menu');
const gameScreen = document.getElementById('game');
const btnPlay = document.getElementById('btn-play');
const btnExit = document.getElementById('btn-exit');
const btnMenu = document.getElementById('btn-menu');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const winScreen = document.getElementById('win-screen');
const btnUp = document.getElementById('btn-up');
const btnDown = document.getElementById('btn-down');
const btnFire = document.getElementById('btn-fire');

function isMobileDevice() {
  return window.innerWidth <= 768
    || window.matchMedia('(hover: none) and (pointer: coarse)').matches;
}

// --- Летающая кнопка «Выйти» ---
let exitX = 200, exitY = 300;
let exitVX = 3, exitVY = 2.5;
let exitAnimId = null;

function animateExitButton() {
  const btnW = btnExit.offsetWidth;
  const btnH = btnExit.offsetHeight;
  const maxX = window.innerWidth - btnW;
  const maxY = window.innerHeight - btnH;

  exitX += exitVX;
  exitY += exitVY;

  if (exitX <= 0 || exitX >= maxX) exitVX *= -1;
  if (exitY <= 0 || exitY >= maxY) exitVY *= -1;

  exitX = Math.max(0, Math.min(maxX, exitX));
  exitY = Math.max(0, Math.min(maxY, exitY));

  btnExit.style.left = exitX + 'px';
  btnExit.style.top = exitY + 'px';

  exitAnimId = requestAnimationFrame(animateExitButton);
}

function startExitAnimation() {
  exitX = Math.random() * (window.innerWidth - 150);
  exitY = Math.random() * (window.innerHeight - 60);
  if (exitAnimId) cancelAnimationFrame(exitAnimId);
  animateExitButton();
}

btnExit.addEventListener('mouseenter', () => {
  const maxX = window.innerWidth - btnExit.offsetWidth;
  const maxY = window.innerHeight - btnExit.offsetHeight;
  exitX = Math.random() * maxX;
  exitY = Math.random() * maxY;
  exitVX = (Math.random() > 0.5 ? 1 : -1) * (3 + Math.random() * 4);
  exitVY = (Math.random() > 0.5 ? 1 : -1) * (2 + Math.random() * 3);
});

btnExit.addEventListener('click', () => {
  alert('Не поймаешь! 😄');
});

// --- Игра ---
const TARGET = 15;
const GROUND_H = 70;
const CITY_H = 90;

let gameRunning = false;
let score = 0;
let keys = {};
let animFrameId = null;

const player = { x: 0, y: 0, speed: 5 };
let bullets = [];
let shaheds = [];
let particles = [];
let clouds = [];
let buildings = [];
let blagaPulse = 0;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

function initClouds() {
  clouds = [];
  for (let i = 0; i < 6; i++) {
    clouds.push({
      x: Math.random() * canvas.width,
      y: 40 + Math.random() * 80,
      scale: 0.6 + Math.random() * 0.8,
      speed: 0.15 + Math.random() * 0.25
    });
  }
}

function initBuildings() {
  buildings = [];
  let x = 0;
  while (x < canvas.width + 100) {
    const w = 40 + Math.random() * 50;
    const h = 30 + Math.random() * 60;
    buildings.push({ x, w, h, windows: Math.floor(w / 18) });
    x += w + 4 + Math.random() * 10;
  }
}

function spawnShahed() {
  const flyZoneTop = 100;
  const flyZoneBottom = canvas.height - GROUND_H - CITY_H - 30;
  shaheds.push({
    x: canvas.width + 50,
    y: flyZoneTop + Math.random() * (flyZoneBottom - flyZoneTop),
    vx: -(2 + Math.random() * 2.5),
    w: 44,
    h: 18
  });
}

// --- Отрисовка с чёрными контурами ---
function strokePath(fn, color, lineW = 2.5) {
  ctx.save();
  ctx.lineWidth = lineW;
  ctx.strokeStyle = '#000';
  ctx.fillStyle = color;
  ctx.beginPath();
  fn();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCloud(cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  [[0, 0, 25], [-22, 5, 18], [22, 5, 18], [-12, -8, 15], [12, -8, 15]].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

function drawCity() {
  const baseY = canvas.height - GROUND_H - CITY_H;

  buildings.forEach(b => {
    strokePath(() => {
      ctx.rect(b.x, baseY + CITY_H - b.h, b.w, b.h);
    }, '#616161');

    const winY = baseY + CITY_H - b.h + 10;
    for (let i = 0; i < b.windows; i++) {
      ctx.fillStyle = '#ffeb3b';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.fillRect(b.x + 8 + i * 16, winY, 8, 10);
      ctx.strokeRect(b.x + 8 + i * 16, winY, 8, 10);
    }
  });
}

function drawGround() {
  const grassY = canvas.height - GROUND_H;

  ctx.fillStyle = '#7cb342';
  ctx.fillRect(0, grassY, canvas.width, 8);
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, grassY);
  ctx.lineTo(canvas.width, grassY);
  ctx.stroke();

  strokePath(() => {
    ctx.rect(0, grassY + 8, canvas.width, GROUND_H - 8);
  }, '#8d6e63');
}

function drawBlaga() {
  const x = canvas.width - 90;
  const y = canvas.height - GROUND_H - CITY_H - 55;
  blagaPulse += 0.05;

  ctx.save();
  ctx.translate(x, y);

  // Цель «Муж»
  strokePath(() => {
    ctx.rect(-30, -20, 60, 40);
  }, '#4caf50');

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px Segoe UI';
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 3;
  ctx.strokeText('МУЖ', 0, 5);
  ctx.fillText('МУЖ', 0, 5);

  // Сердечко
  const pulse = 1 + Math.sin(blagaPulse) * 0.1;
  ctx.save();
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e91e63';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -35);
  ctx.bezierCurveTo(-12, -48, -25, -38, 0, -22);
  ctx.bezierCurveTo(25, -38, 12, -48, 0, -35);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawFighterJet(x, y) {
  ctx.save();
  ctx.translate(x, y);

  // Пламя
  ctx.fillStyle = '#29b6f6';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-42, 0);
  ctx.lineTo(-58, -6);
  ctx.lineTo(-55, 0);
  ctx.lineTo(-58, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Хвост
  strokePath(() => {
    ctx.moveTo(-30, 0);
    ctx.lineTo(-38, -14);
    ctx.lineTo(-32, -10);
    ctx.lineTo(-32, 10);
    ctx.lineTo(-38, 14);
    ctx.closePath();
  }, '#bdbdbd');

  // Крылья
  strokePath(() => {
    ctx.moveTo(-5, -4);
    ctx.lineTo(8, -22);
    ctx.lineTo(14, -20);
    ctx.lineTo(5, -4);
    ctx.closePath();
  }, '#9e9e9e');
  strokePath(() => {
    ctx.moveTo(-5, 4);
    ctx.lineTo(8, 22);
    ctx.lineTo(14, 20);
    ctx.lineTo(5, 4);
    ctx.closePath();
  }, '#9e9e9e');

  // Фюзеляж
  strokePath(() => {
    ctx.moveTo(-35, 0);
    ctx.bezierCurveTo(-20, -10, 15, -10, 38, -2);
    ctx.bezierCurveTo(42, 0, 38, 2, 15, 10);
    ctx.bezierCurveTo(-20, 10, -35, 5, -35, 0);
  }, '#e0e0e0');

  // Кабина
  strokePath(() => {
    ctx.moveTo(5, -6);
    ctx.bezierCurveTo(15, -12, 28, -10, 30, -4);
    ctx.bezierCurveTo(28, 2, 15, 4, 5, 2);
    ctx.closePath();
  }, '#5c6bc0');

  // Нос
  strokePath(() => {
    ctx.moveTo(38, -2);
    ctx.lineTo(48, 0);
    ctx.lineTo(38, 2);
    ctx.closePath();
  }, '#bdbdbd');

  ctx.restore();
}

function drawShahed(s) {
  ctx.save();
  ctx.translate(s.x, s.y);

  // Пламя (летит влево — пламя справа)
  ctx.fillStyle = '#29b6f6';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(38, -5);
  ctx.lineTo(36, 0);
  ctx.lineTo(38, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Дельта-крыло (характерная форма шахеда)
  strokePath(() => {
    ctx.moveTo(-18, 0);
    ctx.lineTo(10, -20);
    ctx.lineTo(22, -8);
    ctx.lineTo(22, 8);
    ctx.lineTo(10, 20);
    ctx.closePath();
  }, '#78909c');

  // Корпус
  strokePath(() => {
    ctx.ellipse(0, 0, 20, 6, 0, 0, Math.PI * 2);
  }, '#546e7a');

  // Боеголовка
  strokePath(() => {
    ctx.moveTo(-20, 0);
    ctx.lineTo(-30, -5);
    ctx.lineTo(-30, 5);
    ctx.closePath();
  }, '#e53935');

  // Полоски на корпусе
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, -6);
  ctx.lineTo(-8, 6);
  ctx.moveTo(4, -6);
  ctx.lineTo(4, 6);
  ctx.stroke();

  ctx.restore();
}

function drawMissile(b) {
  ctx.save();
  ctx.translate(b.x, b.y);

  // Пламя
  ctx.fillStyle = '#29b6f6';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(-22, -4);
  ctx.lineTo(-20, 0);
  ctx.lineTo(-22, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  strokePath(() => {
    ctx.ellipse(0, 0, 14, 4, 0, 0, Math.PI * 2);
  }, '#bdbdbd');

  strokePath(() => {
    ctx.moveTo(14, 0);
    ctx.lineTo(18, -3);
    ctx.lineTo(18, 3);
    ctx.closePath();
  }, '#9e9e9e');

  ctx.restore();
}

function drawTitle() {
  const text = isMobileDevice() && canvas.width < 500
    ? 'Сбей шахед'
    : 'Сбей шахед и попади к мужу';
  const fontSize = Math.min(42, canvas.width * 0.038);
  ctx.font = `900 ${fontSize}px Segoe UI, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const x = canvas.width / 2;
  const y = 18;

  ctx.lineWidth = 6;
  ctx.strokeStyle = '#000';
  ctx.strokeText(text, x, y);

  const grad = ctx.createLinearGradient(x - 300, y, x + 300, y + fontSize);
  grad.addColorStop(0, '#ffeb3b');
  grad.addColorStop(0.5, '#ffd700');
  grad.addColorStop(1, '#ff9800');
  ctx.fillStyle = grad;
  ctx.fillText(text, x, y);
}

function drawParticles() {
  particles.forEach(p => {
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}

function explode(x, y) {
  for (let i = 0; i < 18; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 4 + 1;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: Math.random() * 5 + 2,
      life: 1,
      color: ['#ff6f00', '#ffab40', '#ff5722', '#ffeb3b'][Math.floor(Math.random() * 4)]
    });
  }
}

function updatePlayer() {
  const flyTop = 90;
  const flyBottom = canvas.height - GROUND_H - CITY_H - 40;

  if (keys['w'] || keys['ц'] || keys['arrowup']) player.y -= player.speed;
  if (keys['s'] || keys['ы'] || keys['arrowdown']) player.y += player.speed;

  player.y = Math.max(flyTop, Math.min(flyBottom, player.y));
}

function shoot() {
  bullets.push({
    x: player.x + 50,
    y: player.y,
    vx: 12,
    vy: 0
  });
}

function update() {
  updatePlayer();

  bullets = bullets.filter(b => {
    b.x += b.vx;
    return b.x < canvas.width + 30;
  });

  shaheds.forEach(s => {
    s.x += s.vx;
  });

  for (let i = bullets.length - 1; i >= 0; i--) {
    for (let j = shaheds.length - 1; j >= 0; j--) {
      const b = bullets[i];
      const s = shaheds[j];
      const dx = b.x - s.x;
      const dy = b.y - s.y;
      if (Math.sqrt(dx * dx + dy * dy) < 28) {
        explode(s.x, s.y);
        bullets.splice(i, 1);
        shaheds.splice(j, 1);
        score++;
        scoreEl.textContent = score;
        blagaPulse = 0;
        if (score >= TARGET) {
          gameRunning = false;
          winScreen.classList.remove('hidden');
        }
        break;
      }
    }
  }

  shaheds = shaheds.filter(s => s.x > -60);

  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.03;
    p.r *= 0.97;
  });
  particles = particles.filter(p => p.life > 0);

  clouds.forEach(c => {
    c.x += c.speed;
    if (c.x > canvas.width + 100) c.x = -100;
  });
}

function draw() {
  // Небо
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#87ceeb');
  grad.addColorStop(0.7, '#b3e0ff');
  grad.addColorStop(1, '#c8e6c9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  clouds.forEach(c => drawCloud(c.x, c.y, c.scale));

  drawTitle();
  drawCity();
  drawGround();
  drawBlaga();

  drawParticles();
  shaheds.forEach(drawShahed);
  bullets.forEach(drawMissile);
  drawFighterJet(player.x, player.y);

  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.font = 'bold 13px Segoe UI';
  ctx.textAlign = 'left';
  if (!isMobileDevice()) {
    ctx.fillText('↑↓ — высота  |  Пробел / ЛКМ — стрельба', 12, canvas.height - 16);
  }
}

let lastSpawn = 0;
let shootCooldown = 0;

function gameLoop(timestamp) {
  if (!gameRunning) return;

  if (timestamp - lastSpawn > Math.max(600, 1800 - score * 60)) {
    spawnShahed();
    lastSpawn = timestamp;
  }

  if (shootCooldown > 0) shootCooldown--;
  if (keys[' '] && shootCooldown === 0) {
    shoot();
    shootCooldown = 8;
  }

  update();
  draw();
  animFrameId = requestAnimationFrame(gameLoop);
}

function startGame() {
  menuScreen.classList.remove('active');
  gameScreen.classList.add('active');
  if (exitAnimId) cancelAnimationFrame(exitAnimId);

  resizeCanvas();
  initClouds();
  initBuildings();

  player.x = 90;
  player.y = canvas.height / 2 - 80;
  bullets = [];
  shaheds = [];
  particles = [];
  score = 0;
  scoreEl.textContent = '0';
  winScreen.classList.add('hidden');
  gameRunning = true;
  lastSpawn = 0;
  shootCooldown = 0;

  for (let i = 0; i < 2; i++) spawnShahed();

  if (animFrameId) cancelAnimationFrame(animFrameId);
  animFrameId = requestAnimationFrame(gameLoop);
}

function backToMenu() {
  gameRunning = false;
  if (animFrameId) cancelAnimationFrame(animFrameId);
  gameScreen.classList.remove('active');
  menuScreen.classList.add('active');
  winScreen.classList.add('hidden');
  startExitAnimation();
}

btnPlay.addEventListener('click', startGame);
btnMenu.addEventListener('click', backToMenu);

window.addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (e.key === ' ' && gameRunning) e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

canvas.addEventListener('click', () => {
  if (gameRunning && shootCooldown === 0) {
    shoot();
    shootCooldown = 8;
  }
});

function bindHoldButton(btn, key) {
  const press = (e) => {
    e.preventDefault();
    keys[key] = true;
  };
  const release = () => { keys[key] = false; };

  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointerleave', release);
  btn.addEventListener('pointercancel', release);
}

bindHoldButton(btnUp, 'arrowup');
bindHoldButton(btnDown, 'arrowdown');
bindHoldButton(btnFire, ' ');

canvas.addEventListener('touchstart', (e) => {
  if (!gameRunning || e.target !== canvas) return;
  e.preventDefault();
  if (shootCooldown === 0) {
    shoot();
    shootCooldown = 8;
  }
}, { passive: false });

document.addEventListener('touchmove', (e) => {
  if (gameScreen.classList.contains('active')) {
    e.preventDefault();
  }
}, { passive: false });

window.addEventListener('resize', () => {
  if (gameScreen.classList.contains('active')) {
    resizeCanvas();
    initBuildings();
  }
});

startExitAnimation();
