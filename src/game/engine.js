const COLS = 26;
const ROWS = 26;
const TILE = 24;
const GAME_WIDTH = COLS * TILE;
const GAME_HEIGHT = ROWS * TILE;
const TANK_SIZE = 44;
const HALF_TANK = TANK_SIZE / 2;
const BULLET_SIZE = 6;
const PLAYER_SPEED = 128;
const ENEMY_SPEED = 70;
const BULLET_SPEED = 180;
const MAX_ENEMIES_ON_SCREEN = 4;
const TOTAL_ENEMIES = 20;
const PLAYER_SHOOT_COOLDOWN = 0.28;
const BEST_SCORE_KEY = "tankBattleBestScore";
const FIXED_STEP = 1 / 60;

const EMPTY = 0;
const BRICK = 1;
const STEEL = 2;
const WATER = 3;
const FOREST = 4;

const DIR = {
  UP: 0,
  RIGHT: 1,
  DOWN: 2,
  LEFT: 3,
};

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const ENEMY_SPAWNS = [
  { x: TILE * 2, y: 0 },
  { x: TILE * 11, y: 0 },
  { x: TILE * 21, y: 0 },
];
const PLAYER_SPAWN = { x: TILE * 11, y: TILE * 20 };

export function createInitialView() {
  return {
    mode: "menu",
    score: 0,
    bestScore: loadBestScore(),
    lives: 3,
    level: 0,
    enemiesRemaining: TOTAL_ENEMIES,
    totalEnemies: TOTAL_ENEMIES,
  };
}

function loadBestScore() {
  try {
    const value = Number(window.localStorage.getItem(BEST_SCORE_KEY));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(value) {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(value));
  } catch {
    // Ignore storage failures and keep the in-memory value.
  }
}

function createInputController() {
  const pressed = new Set();
  let shootQueued = false;

  const onKeyDown = (event) => {
    const key = event.key;
    if (key === " " || key.startsWith("Arrow")) event.preventDefault();
    pressed.add(key);
    if (key === " " || key === "j" || key === "J") shootQueued = true;
  };

  const onKeyUp = (event) => {
    pressed.delete(event.key);
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  return {
    isPressed(...keys) {
      return keys.some((key) => pressed.has(key));
    },
    consumeShoot() {
      const value = shootQueued;
      shootQueued = false;
      return value;
    },
    destroy() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}

function createBase() {
  return {
    x: TILE * 11,
    y: TILE * 24,
    width: TILE * 2,
    height: TILE * 2,
    gridX: 11,
    gridY: 24,
    alive: true,
  };
}

function createTank(x, y, isPlayer) {
  return {
    x,
    y,
    isPlayer,
    alive: true,
    direction: isPlayer ? DIR.UP : DIR.DOWN,
    speed: isPlayer ? PLAYER_SPEED : ENEMY_SPEED + Math.random() * 18,
    cooldown: 0,
    maxCooldown: isPlayer ? PLAYER_SHOOT_COOLDOWN : 0.7 + Math.random() * 0.4,
    aiMoveTimer: 0,
    aiMoveInterval: 0.45 + Math.random() * 0.55,
    aiShootTimer: 0,
    aiShootInterval: 1.0 + Math.random() * 0.8,
    moveDir: isPlayer ? DIR.UP : DIR.DOWN,
    hitFlash: 0,
  };
}

function createBullet(tank) {
  return {
    x: tank.x + HALF_TANK - BULLET_SIZE / 2 + DX[tank.direction] * HALF_TANK,
    y: tank.y + HALF_TANK - BULLET_SIZE / 2 + DY[tank.direction] * HALF_TANK,
    dir: tank.direction,
    isPlayer: tank.isPlayer,
    alive: true,
    size: BULLET_SIZE,
    speed: BULLET_SPEED,
  };
}

function createParticle(x, y, color) {
  const angle = Math.random() * Math.PI * 2;
  const speed = 40 + Math.random() * 80;
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 0.35 + Math.random() * 0.25,
    size: 2 + Math.random() * 4,
    color,
  };
}

function spawnParticles(list, x, y, count, color) {
  for (let index = 0; index < count; index += 1) {
    list.push(createParticle(x, y, color));
  }
}

function buildBaseWalls(map) {
  map[24][11] = BRICK;
  map[24][12] = BRICK;
  map[25][11] = BRICK;
  map[25][12] = BRICK;
  map[23][10] = BRICK;
  map[23][11] = BRICK;
  map[23][12] = BRICK;
  map[23][13] = BRICK;
  map[22][10] = BRICK;
  map[22][13] = BRICK;
  map[21][10] = BRICK;
  map[21][13] = BRICK;
}

function createLevel(level) {
  const map = Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
  const width = COLS;
  const placeRow = (row, c1, c2, type) => {
    for (let col = c1; col <= c2; col += 1) map[row][col] = type;
  };
  const placeCol = (col, r1, r2, type) => {
    for (let row = r1; row <= r2; row += 1) map[row][col] = type;
  };
  const placeBox = (r1, c1, r2, c2, type) => {
    for (let row = r1; row <= r2; row += 1) {
      for (let col = c1; col <= c2; col += 1) {
        map[row][col] = type;
      }
    }
  };

  if (level === 0) {
    placeRow(3, 0, 5, BRICK);
    placeRow(5, 0, 5, BRICK);
    placeCol(5, 3, 5, BRICK);
    placeRow(3, width - 6, width - 1, BRICK);
    placeRow(5, width - 6, width - 1, BRICK);
    placeCol(width - 6, 3, 5, BRICK);
    placeBox(5, 9, 6, 10, BRICK);
    placeBox(5, width - 11, 6, width - 10, BRICK);
    placeBox(8, 7, 9, 9, BRICK);
    placeBox(8, width - 10, 9, width - 8, BRICK);
    placeBox(8, 11, 9, 14, BRICK);
    placeBox(11, 5, 12, 7, BRICK);
    placeBox(11, width - 8, 12, width - 6, BRICK);
    placeBox(11, 11, 12, 14, BRICK);
    placeRow(14, 2, 6, BRICK);
    placeRow(14, width - 7, width - 3, BRICK);
    placeRow(14, 10, 15, BRICK);
    placeBox(15, 5, 16, 7, BRICK);
    placeBox(15, width - 8, 16, width - 6, BRICK);
    map[7][12] = STEEL;
    map[7][13] = STEEL;
    map[10][5] = STEEL;
    map[10][width - 6] = STEEL;
    placeBox(13, 0, 13, 1, WATER);
    placeBox(13, width - 2, 13, width - 1, WATER);
    placeBox(17, 0, 18, 3, FOREST);
    placeBox(17, width - 4, 18, width - 1, FOREST);
    placeBox(19, 6, 20, 9, FOREST);
    placeBox(19, width - 10, 20, width - 7, FOREST);
  } else if (level === 1) {
    placeBox(2, 4, 3, 6, BRICK);
    placeBox(2, width - 7, 3, width - 5, BRICK);
    placeRow(4, 1, 8, BRICK);
    placeRow(4, width - 9, width - 2, BRICK);
    placeBox(5, 9, 6, 11, BRICK);
    placeBox(5, width - 12, 6, width - 10, BRICK);
    placeRow(7, 3, 7, BRICK);
    placeRow(7, width - 8, width - 4, BRICK);
    placeBox(7, 10, 8, 15, BRICK);
    map[9][12] = STEEL;
    map[9][13] = STEEL;
    placeBox(10, 2, 10, 5, WATER);
    placeBox(10, width - 6, 10, width - 3, WATER);
    placeBox(11, 7, 11, 9, WATER);
    placeBox(11, width - 10, 11, width - 8, WATER);
    placeRow(12, 0, 5, BRICK);
    placeRow(12, width - 6, width - 1, BRICK);
    placeBox(13, 8, 14, 9, BRICK);
    placeBox(13, width - 10, 14, width - 9, BRICK);
    placeBox(15, 2, 16, 4, BRICK);
    placeBox(15, width - 5, 16, width - 3, BRICK);
    placeRow(16, 7, 10, BRICK);
    placeRow(16, width - 11, width - 8, BRICK);
    map[17][12] = STEEL;
    map[17][13] = STEEL;
    placeBox(18, 0, 19, 5, FOREST);
    placeBox(18, width - 6, 19, width - 1, FOREST);
    placeBox(20, 5, 21, 8, FOREST);
    placeBox(20, width - 9, 21, width - 6, FOREST);
    placeRow(20, 10, 15, BRICK);
  } else {
    placeBox(2, 2, 3, 4, BRICK);
    placeBox(2, width - 5, 3, width - 3, BRICK);
    placeRow(3, 8, 17, BRICK);
    map[4][6] = STEEL;
    map[4][7] = STEEL;
    map[4][width - 8] = STEEL;
    map[4][width - 7] = STEEL;
    map[5][6] = STEEL;
    map[5][width - 7] = STEEL;
    placeCol(4, 4, 7, BRICK);
    placeCol(width - 5, 4, 7, BRICK);
    placeRow(6, 9, 16, BRICK);
    placeBox(7, 0, 8, 2, WATER);
    placeBox(7, width - 3, 8, width - 1, WATER);
    placeBox(8, 5, 8, 8, BRICK);
    placeBox(8, width - 9, 8, width - 6, BRICK);
    placeBox(9, 10, 10, 15, BRICK);
    map[10][7] = STEEL;
    map[10][8] = STEEL;
    map[10][width - 9] = STEEL;
    map[10][width - 8] = STEEL;
    placeBox(11, 11, 11, 14, WATER);
    placeRow(13, 0, 4, BRICK);
    placeRow(13, width - 5, width - 1, BRICK);
    placeBox(13, 7, 14, 9, BRICK);
    placeBox(13, width - 10, 14, width - 8, BRICK);
    placeBox(15, 2, 16, 4, FOREST);
    placeBox(15, width - 5, 16, width - 3, FOREST);
    map[15][11] = STEEL;
    map[15][12] = STEEL;
    map[15][13] = STEEL;
    map[15][14] = STEEL;
    placeBox(17, 5, 18, 7, BRICK);
    placeBox(17, width - 8, 18, width - 6, BRICK);
    placeRow(18, 9, 16, BRICK);
    placeBox(19, 0, 20, 3, FOREST);
    placeBox(19, width - 4, 20, width - 1, FOREST);
    placeBox(20, 5, 21, 8, FOREST);
    placeBox(20, width - 9, 21, width - 6, FOREST);
  }

  buildBaseWalls(map);
  map[24][11] = EMPTY;
  map[24][12] = EMPTY;
  map[25][11] = EMPTY;
  map[25][12] = EMPTY;
  return map;
}

function createRenderer(ctx) {
  function drawMap(map) {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const tile = map[row][col];
        const x = col * TILE;
        const y = row * TILE;

        if (tile === EMPTY) continue;

        if (tile === BRICK) {
          ctx.fillStyle = "#8b4f2d";
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = "#c48052";
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
          ctx.beginPath();
          ctx.moveTo(x, y + TILE / 2);
          ctx.lineTo(x + TILE, y + TILE / 2);
          ctx.stroke();
        } else if (tile === STEEL) {
          ctx.fillStyle = "#7b8592";
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = "#a7b4c6";
          ctx.fillRect(x + 3, y + 3, 8, 8);
          ctx.fillRect(x + 13, y + 13, 8, 8);
        } else if (tile === WATER) {
          ctx.fillStyle = "#175f85";
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = "#62d0ff";
          ctx.beginPath();
          ctx.moveTo(x, y + 8);
          ctx.quadraticCurveTo(x + 6, y + 4, x + 12, y + 8);
          ctx.quadraticCurveTo(x + 18, y + 12, x + TILE, y + 8);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x, y + 16);
          ctx.quadraticCurveTo(x + 6, y + 12, x + 12, y + 16);
          ctx.quadraticCurveTo(x + 18, y + 20, x + TILE, y + 16);
          ctx.stroke();
        }
      }
    }
  }

  function drawForest(map) {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (map[row][col] !== FOREST) continue;
        const x = col * TILE;
        const y = row * TILE;
        ctx.fillStyle = "rgba(32, 90, 42, 0.72)";
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = "#45ba62";
        ctx.beginPath();
        ctx.arc(x + 7, y + 8, 5, 0, Math.PI * 2);
        ctx.arc(x + 16, y + 6, 4, 0, Math.PI * 2);
        ctx.arc(x + 13, y + 15, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawTank(tank) {
    if (!tank.alive) return;
    ctx.save();
    ctx.translate(tank.x + HALF_TANK, tank.y + HALF_TANK);
    ctx.rotate(tank.direction * (Math.PI / 2));

    const body = tank.isPlayer ? "#5fbf5b" : "#de5a46";
    const tread = tank.isPlayer ? "#214d24" : "#701c14";
    const turret = tank.isPlayer ? "#316f34" : "#912c21";
    const flash = tank.hitFlash > 0 ? "#fff6c4" : body;

    ctx.fillStyle = tread;
    ctx.fillRect(-TANK_SIZE / 2, -TANK_SIZE / 2, 6, TANK_SIZE);
    ctx.fillRect(TANK_SIZE / 2 - 6, -TANK_SIZE / 2, 6, TANK_SIZE);
    ctx.fillStyle = flash;
    ctx.fillRect(-TANK_SIZE / 2 + 6, -TANK_SIZE / 2 + 4, TANK_SIZE - 12, TANK_SIZE - 8);
    ctx.fillStyle = tank.hitFlash > 0 ? "#ffffff" : turret;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-3, -TANK_SIZE / 2, 6, HALF_TANK - 4);
    ctx.restore();
  }

  function drawBullet(bullet) {
    ctx.fillStyle = bullet.isPlayer ? "#ffe17b" : "#ff9d6d";
    ctx.fillRect(bullet.x, bullet.y, bullet.size, bullet.size);
  }

  function drawBase(base) {
    if (!base.alive) {
      ctx.fillStyle = "#622e20";
      ctx.fillRect(base.x, base.y, base.width, base.height);
      return;
    }
    ctx.fillStyle = "#d9a445";
    ctx.fillRect(base.x, base.y, base.width, base.height);
    ctx.fillStyle = "#5a1f16";
    ctx.beginPath();
    ctx.moveTo(base.x + 8, base.y + 32);
    ctx.lineTo(base.x + 24, base.y + 10);
    ctx.lineTo(base.x + 40, base.y + 32);
    ctx.closePath();
    ctx.fill();
  }

  function drawParticles(particles) {
    for (const particle of particles) {
      const alpha = Math.max(0, Math.min(1, particle.life / 0.6));
      ctx.fillStyle = `${particle.color}${Math.floor(alpha * 255)
        .toString(16)
        .padStart(2, "0")}`;
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    }
  }

  return {
    render(state) {
      ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      ctx.fillStyle = "#121212";
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      drawMap(state.map);
      drawBase(state.base);
      drawTank(state.player);
      state.enemies.forEach(drawTank);
      state.bullets.forEach(drawBullet);
      drawForest(state.map);
      drawParticles(state.particles);
    },
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createGameEngine({ canvas, onViewChange }) {
  const ctx = canvas.getContext("2d");
  const renderer = createRenderer(ctx);
  const input = createInputController();

  const state = {
    mode: "menu",
    level: 0,
    score: 0,
    bestScore: loadBestScore(),
    lives: 3,
    enemiesRemaining: TOTAL_ENEMIES,
    totalEnemies: TOTAL_ENEMIES,
    player: createTank(PLAYER_SPAWN.x, PLAYER_SPAWN.y, true),
    enemies: [],
    bullets: [],
    particles: [],
    map: createLevel(0),
    base: createBase(),
    spawnTimer: 1,
    spawnIndex: 0,
    respawnTimer: 0,
  };

  let animationFrame = 0;
  let lastTime = 0;
  let accumulator = 0;

  function emitView() {
    onViewChange({
      mode: state.mode,
      score: state.score,
      bestScore: state.bestScore,
      lives: state.lives,
      level: state.level,
      enemiesRemaining: state.enemiesRemaining,
      totalEnemies: state.totalEnemies,
    });
  }

  function syncBestScore() {
    if (state.score <= state.bestScore) return;
    state.bestScore = state.score;
    saveBestScore(state.bestScore);
  }

  function getTankBounds(tank, x = tank.x, y = tank.y) {
    return { x, y, width: TANK_SIZE, height: TANK_SIZE };
  }

  function collidesMap(x, y) {
    const left = Math.floor(x / TILE);
    const right = Math.floor((x + TANK_SIZE - 1) / TILE);
    const top = Math.floor(y / TILE);
    const bottom = Math.floor((y + TANK_SIZE - 1) / TILE);

    for (let row = top; row <= bottom; row += 1) {
      for (let col = left; col <= right; col += 1) {
        if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return true;
        const tile = state.map[row][col];
        if (tile === BRICK || tile === STEEL || tile === WATER) return true;
      }
    }

    return false;
  }

  function collidesBase(x, y) {
    if (!state.base.alive) return false;
    return rectsOverlap(getTankBounds({ x, y }), {
      x: state.base.x,
      y: state.base.y,
      width: state.base.width,
      height: state.base.height,
    });
  }

  function collidesTanks(x, y, currentTank) {
    const subject = { x, y, width: TANK_SIZE, height: TANK_SIZE };
    const list = [state.player, ...state.enemies];

    for (const tank of list) {
      if (!tank.alive || tank === currentTank) continue;
      if (
        rectsOverlap(subject, {
          x: tank.x,
          y: tank.y,
          width: TANK_SIZE,
          height: TANK_SIZE,
        })
      ) {
        return true;
      }
    }

    return false;
  }

  function canMoveTank(tank, x, y) {
    return !collidesMap(x, y) && !collidesBase(x, y) && !collidesTanks(x, y, tank);
  }

  function moveTank(tank, dir, dt) {
    tank.direction = dir;
    const distance = tank.speed * dt;
    const nextX = clamp(tank.x + DX[dir] * distance, 0, GAME_WIDTH - TANK_SIZE);
    const nextY = clamp(tank.y + DY[dir] * distance, 0, GAME_HEIGHT - TANK_SIZE);
    if (canMoveTank(tank, nextX, nextY)) {
      tank.x = nextX;
      tank.y = nextY;
      return true;
    }
    return false;
  }

  function shoot(tank) {
    if (!tank.alive || tank.cooldown > 0) return;
    state.bullets.push(createBullet(tank));
    tank.cooldown = tank.maxCooldown;
  }

  function respawnPlayer() {
    state.player = createTank(PLAYER_SPAWN.x, PLAYER_SPAWN.y, true);
    spawnParticles(state.particles, state.player.x + HALF_TANK, state.player.y + HALF_TANK, 12, "#8ff0a4");
  }

  function startLevel() {
    state.mode = "playing";
    state.map = createLevel(state.level);
    state.base = createBase();
    state.player = createTank(PLAYER_SPAWN.x, PLAYER_SPAWN.y, true);
    state.enemies = [];
    state.bullets = [];
    state.particles = [];
    state.enemiesRemaining = TOTAL_ENEMIES;
    state.spawnTimer = 0.7;
    state.spawnIndex = 0;
    state.respawnTimer = 0;
    emitView();
  }

  function resetGame() {
    state.level = 0;
    state.score = 0;
    state.lives = 3;
    startLevel();
  }

  function handleEnter() {
    if (state.mode === "menu") {
      startLevel();
    } else if (state.mode === "gameover" || state.mode === "victory") {
      resetGame();
    }
  }

  function togglePause() {
    if (state.mode === "playing") state.mode = "paused";
    else if (state.mode === "paused") state.mode = "playing";
    emitView();
  }

  let pressedEnterLatch = false;
  let pressedPauseLatch = false;

  function processActionKeys() {
    const enterPressed = input.isPressed("Enter");
    if (enterPressed && !pressedEnterLatch) handleEnter();
    pressedEnterLatch = enterPressed;

    const pausePressed = input.isPressed("p", "P");
    if (pausePressed && !pressedPauseLatch) togglePause();
    pressedPauseLatch = pausePressed;
  }

  function spawnEnemy() {
    if (state.enemies.length >= MAX_ENEMIES_ON_SCREEN || state.enemiesRemaining <= 0) return;

    for (let offset = 0; offset < ENEMY_SPAWNS.length; offset += 1) {
      const index = (state.spawnIndex + offset) % ENEMY_SPAWNS.length;
      const spawn = ENEMY_SPAWNS[index];
      const candidate = createTank(spawn.x, spawn.y, false);
      if (canMoveTank(candidate, spawn.x, spawn.y)) {
        state.enemies.push(candidate);
        state.spawnIndex = index + 1;
        spawnParticles(state.particles, candidate.x + HALF_TANK, candidate.y + HALF_TANK, 10, "#ffb37a");
        return;
      }
    }
  }

  function destroyPlayer() {
    if (!state.player.alive) return;
    state.player.alive = false;
    state.lives -= 1;
    spawnParticles(state.particles, state.player.x + HALF_TANK, state.player.y + HALF_TANK, 18, "#ffd36c");
    if (state.lives <= 0) {
      state.mode = "gameover";
    } else {
      state.respawnTimer = 1.5;
    }
    emitView();
  }

  function destroyBase() {
    state.base.alive = false;
    spawnParticles(state.particles, state.base.x + 24, state.base.y + 24, 20, "#ff8c73");
    state.mode = "gameover";
    emitView();
  }

  function updatePlayer(dt) {
    const player = state.player;
    if (!player.alive) return;
    player.cooldown = Math.max(0, player.cooldown - dt);
    player.hitFlash = Math.max(0, player.hitFlash - dt);

    if (input.isPressed("ArrowUp", "w", "W")) moveTank(player, DIR.UP, dt);
    else if (input.isPressed("ArrowDown", "s", "S")) moveTank(player, DIR.DOWN, dt);
    else if (input.isPressed("ArrowLeft", "a", "A")) moveTank(player, DIR.LEFT, dt);
    else if (input.isPressed("ArrowRight", "d", "D")) moveTank(player, DIR.RIGHT, dt);

    if (input.consumeShoot() || input.isPressed(" ", "j", "J")) {
      shoot(player);
    }
  }

  function updateEnemy(enemy, dt) {
    enemy.cooldown = Math.max(0, enemy.cooldown - dt);
    enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
    enemy.aiMoveTimer += dt;
    enemy.aiShootTimer += dt;

    if (enemy.aiShootTimer >= enemy.aiShootInterval) {
      enemy.aiShootTimer = 0;
      enemy.aiShootInterval = 0.8 + Math.random() * 0.9;
      shoot(enemy);
    }

    if (enemy.aiMoveTimer >= enemy.aiMoveInterval) {
      enemy.aiMoveTimer = 0;
      enemy.aiMoveInterval = 0.35 + Math.random() * 0.5;
      const directions = [DIR.DOWN, DIR.LEFT, DIR.RIGHT, DIR.UP];

      if (Math.random() < 0.5) {
        const towardPlayer =
          Math.abs(enemy.x - state.player.x) > Math.abs(enemy.y - state.player.y)
            ? enemy.x < state.player.x
              ? DIR.RIGHT
              : DIR.LEFT
            : enemy.y < state.player.y
              ? DIR.DOWN
              : DIR.UP;
        directions.unshift(towardPlayer);
      }

      for (const dir of directions) {
        if (moveTank(enemy, dir, dt * 6)) {
          enemy.moveDir = dir;
          break;
        }
      }
    }

    moveTank(enemy, enemy.moveDir, dt);
  }

  function hitTileAt(x, y) {
    const col = Math.floor(x / TILE);
    const row = Math.floor(y / TILE);
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return null;
    return { row, col, tile: state.map[row][col] };
  }

  function updateBullets(dt) {
    for (const bullet of state.bullets) {
      if (!bullet.alive) continue;

      bullet.x += DX[bullet.dir] * bullet.speed * dt;
      bullet.y += DY[bullet.dir] * bullet.speed * dt;

      if (
        bullet.x < 0 ||
        bullet.y < 0 ||
        bullet.x > GAME_WIDTH ||
        bullet.y > GAME_HEIGHT
      ) {
        bullet.alive = false;
        continue;
      }

      const cx = bullet.x + bullet.size / 2;
      const cy = bullet.y + bullet.size / 2;
      const tileHit = hitTileAt(cx, cy);

      if (tileHit) {
        if (tileHit.tile === BRICK) {
          state.map[tileHit.row][tileHit.col] = EMPTY;
          bullet.alive = false;
          spawnParticles(state.particles, cx, cy, 8, "#ffbc7a");
          continue;
        }
        if (tileHit.tile === STEEL) {
          bullet.alive = false;
          spawnParticles(state.particles, cx, cy, 4, "#d9e1ec");
          continue;
        }
      }

      if (
        state.base.alive &&
        rectsOverlap(
          { x: bullet.x, y: bullet.y, width: bullet.size, height: bullet.size },
          { x: state.base.x, y: state.base.y, width: state.base.width, height: state.base.height },
        )
      ) {
        bullet.alive = false;
        destroyBase();
        continue;
      }

      const targets = bullet.isPlayer ? state.enemies : [state.player];
      for (const tank of targets) {
        if (!tank.alive) continue;
        if (
          rectsOverlap(
            { x: bullet.x, y: bullet.y, width: bullet.size, height: bullet.size },
            { x: tank.x, y: tank.y, width: TANK_SIZE, height: TANK_SIZE },
          )
        ) {
          bullet.alive = false;
          tank.alive = false;
          spawnParticles(state.particles, tank.x + HALF_TANK, tank.y + HALF_TANK, 18, "#ffd36c");
          if (bullet.isPlayer) {
            state.score += 100;
            state.enemiesRemaining -= 1;
          } else {
            destroyPlayer();
          }
          break;
        }
      }
    }

    for (let index = 0; index < state.bullets.length; index += 1) {
      const a = state.bullets[index];
      if (!a.alive) continue;
      for (let otherIndex = index + 1; otherIndex < state.bullets.length; otherIndex += 1) {
        const b = state.bullets[otherIndex];
        if (!b.alive || a.isPlayer === b.isPlayer) continue;
        if (
          rectsOverlap(
            { x: a.x, y: a.y, width: a.size, height: a.size },
            { x: b.x, y: b.y, width: b.size, height: b.size },
          )
        ) {
          a.alive = false;
          b.alive = false;
          spawnParticles(state.particles, a.x, a.y, 6, "#ffffff");
        }
      }
    }

    state.bullets = state.bullets.filter((bullet) => bullet.alive);
    state.enemies = state.enemies.filter((enemy) => enemy.alive);
    syncBestScore();
  }

  function updateParticles(dt) {
    for (const particle of state.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
    }
    state.particles = state.particles.filter((particle) => particle.life > 0);
  }

  function checkLevelProgress() {
    if (state.enemiesRemaining > 0 || state.enemies.length > 0) return;
    state.level += 1;
    if (state.level >= 3) {
      state.mode = "victory";
      emitView();
      return;
    }
    startLevel();
  }

  function updatePlaying(dt) {
    if (state.respawnTimer > 0) {
      state.respawnTimer -= dt;
      if (state.respawnTimer <= 0 && !state.player.alive && state.mode === "playing") {
        respawnPlayer();
      }
    }

    updatePlayer(dt);

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      state.spawnTimer = 1.1 + Math.random() * 0.6;
    }

    for (const enemy of state.enemies) {
      updateEnemy(enemy, dt);
    }

    updateBullets(dt);
    updateParticles(dt);
    checkLevelProgress();
    emitView();
  }

  function renderFrame() {
    renderer.render(state);
  }

  function tick(now) {
    const time = now / 1000;
    const delta = Math.min(0.1, Math.max(0, time - lastTime || FIXED_STEP));
    lastTime = time;
    accumulator += delta;

    processActionKeys();

    while (accumulator >= FIXED_STEP) {
      if (state.mode === "playing") updatePlaying(FIXED_STEP);
      else if (state.mode === "menu") updateParticles(FIXED_STEP);
      accumulator -= FIXED_STEP;
    }

    renderFrame();
    animationFrame = window.requestAnimationFrame(tick);
  }

  emitView();
  renderFrame();

  return {
    start() {
      animationFrame = window.requestAnimationFrame(tick);
    },
    stop() {
      window.cancelAnimationFrame(animationFrame);
      input.destroy();
    },
  };
}
