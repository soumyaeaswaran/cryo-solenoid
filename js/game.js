(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const context = canvas.getContext("2d");
  const scoreValue = document.getElementById("scoreValue");
  const bestValue = document.getElementById("bestValue");
  const speedValue = document.getElementById("speedValue");
  const startOverlay = document.getElementById("startOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const finalScore = document.getElementById("finalScore");
  const bestScore = document.getElementById("bestScore");
  const startButton = document.getElementById("startButton");
  const restartButton = document.getElementById("restartButton");
  const pauseButton = document.getElementById("pauseButton");

  const world = { width: canvas.width, height: canvas.height };
  const road = { left: 170, right: world.width - 170, width: world.width - 340 };
  const lanes = [road.left + road.width * 0.25, road.left + road.width * 0.5, road.left + road.width * 0.75];
  const car = {
    x: lanes[1],
    y: world.height - 86,
    width: 58,
    height: 92,
    lane: 1,
    targetX: lanes[1],
  };

  const traffic = [];
  let animationId = null;
  let lastTime = 0;
  let spawnTimer = 0;
  let score = 0;
  let best = readBestScore();
  let gameState = "ready";
  let speed = 310;
  let elapsed = 0;
  let roadOffset = 0;

  bestValue.textContent = best;

  function readBestScore() {
    try {
      return Number(localStorage.getItem("vehicleRunBest")) || 0;
    } catch {
      return 0;
    }
  }

  function writeBestScore(value) {
    try {
      localStorage.setItem("vehicleRunBest", String(value));
    } catch {
      // The game remains playable when storage is unavailable.
    }
  }

  function resetGame() {
    traffic.length = 0;
    car.lane = 1;
    car.x = lanes[1];
    car.targetX = lanes[1];
    score = 0;
    elapsed = 0;
    speed = 310;
    spawnTimer = 0.35;
    roadOffset = 0;
    lastTime = 0;
    updateHud();
  }

  function startGame() {
    resetGame();
    gameState = "running";
    startOverlay.classList.add("overlay--hidden");
    gameOverOverlay.classList.add("overlay--hidden");
    pauseButton.textContent = "Pause";
    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(loop);
  }

  function endGame() {
    gameState = "over";
    if (score > best) {
      best = score;
      writeBestScore(best);
    }
    finalScore.textContent = `Score: ${score}`;
    bestScore.textContent = `Best: ${best}`;
    bestValue.textContent = best;
    gameOverOverlay.classList.remove("overlay--hidden");
  }

  function togglePause() {
    if (gameState === "running") {
      gameState = "paused";
      pauseButton.textContent = "Resume";
      cancelAnimationFrame(animationId);
    } else if (gameState === "paused") {
      gameState = "running";
      pauseButton.textContent = "Pause";
      lastTime = 0;
      animationId = requestAnimationFrame(loop);
    }
  }

  function moveCar(direction) {
    if (gameState !== "running") return;
    car.lane = Math.max(0, Math.min(lanes.length - 1, car.lane + direction));
    car.targetX = lanes[car.lane];
  }

  function spawnTraffic() {
    const availableLanes = lanes.slice();
    const lane = availableLanes[Math.floor(Math.random() * availableLanes.length)];
    const colors = ["#ff6b7a", "#f3b83f", "#8e78ff", "#50a7ff"];
    traffic.push({
      x: lane,
      y: -110,
      width: 58,
      height: 92,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }

  function update(delta) {
    elapsed += delta;
    score = Math.floor(elapsed * 12);
    speed = Math.min(620, 310 + elapsed * 5);
    roadOffset = (roadOffset + speed * delta) % 80;
    spawnTimer -= delta;

    if (spawnTimer <= 0) {
      spawnTraffic();
      spawnTimer = Math.max(0.55, 1.25 - elapsed * 0.012);
    }

    car.x += (car.targetX - car.x) * Math.min(1, delta * 11);

    for (let index = traffic.length - 1; index >= 0; index -= 1) {
      const vehicle = traffic[index];
      vehicle.y += speed * delta;

      if (vehicle.y > world.height + 120) {
        traffic.splice(index, 1);
        continue;
      }

      if (collides(car, vehicle)) {
        endGame();
        return;
      }
    }

    updateHud();
  }

  function collides(a, b) {
    const paddingX = 8;
    const paddingY = 10;
    return (
      a.x - a.width / 2 + paddingX < b.x + b.width / 2 - paddingX &&
      a.x + a.width / 2 - paddingX > b.x - b.width / 2 + paddingX &&
      a.y - a.height / 2 + paddingY < b.y + b.height / 2 - paddingY &&
      a.y + a.height / 2 - paddingY > b.y - b.height / 2 + paddingY
    );
  }

  function updateHud() {
    scoreValue.textContent = score;
    bestValue.textContent = Math.max(best, score);
    speedValue.textContent = `${(speed / 310).toFixed(1)}x`;
  }

  function drawRoad() {
    context.fillStyle = "#07111d";
    context.fillRect(0, 0, world.width, world.height);

    context.fillStyle = "#172538";
    context.fillRect(road.left, 0, road.width, world.height);

    context.fillStyle = "#e4edf3";
    context.fillRect(road.left - 8, 0, 8, world.height);
    context.fillRect(road.right, 0, 8, world.height);

    context.fillStyle = "#ffffff52";
    for (let y = -80 + roadOffset; y < world.height + 80; y += 80) {
      context.fillRect(road.left + road.width / 3 - 3, y, 6, 42);
      context.fillRect(road.left + (road.width * 2) / 3 - 3, y, 6, 42);
    }
  }

  function drawCar(vehicle, color, accent) {
    context.save();
    context.translate(vehicle.x, vehicle.y);

    context.fillStyle = "#0006";
    context.beginPath();
    context.ellipse(0, vehicle.height / 2 + 8, vehicle.width / 2 + 5, 13, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = color;
    context.beginPath();
    context.roundRect(-vehicle.width / 2, -vehicle.height / 2, vehicle.width, vehicle.height, 12);
    context.fill();

    context.fillStyle = accent;
    context.fillRect(-vehicle.width / 2 + 9, -vehicle.height / 2 + 18, vehicle.width - 18, 22);
    context.fillRect(-vehicle.width / 2 + 9, vehicle.height / 2 - 28, vehicle.width - 18, 14);

    context.fillStyle = "#eff8ff";
    context.fillRect(-vehicle.width / 2 - 3, -18, 5, 18);
    context.fillRect(vehicle.width / 2 - 2, -18, 5, 18);
    context.fillRect(-vehicle.width / 2 - 3, 19, 5, 18);
    context.fillRect(vehicle.width / 2 - 2, 19, 5, 18);
    context.restore();
  }

  function draw() {
    drawRoad();
    traffic.forEach((vehicle) => drawCar(vehicle, vehicle.color, "#152536"));
    drawCar(car, "#35d0ba", "#123a3d");
  }

  function loop(timestamp) {
    if (gameState !== "running") return;

    if (!lastTime) lastTime = timestamp;
    const delta = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    update(delta);
    draw();

    if (gameState === "running") {
      animationId = requestAnimationFrame(loop);
    }
  }

  function handleKey(event, pressed) {
    const key = event.key.toLowerCase();
    if (key === "arrowleft" || key === "a") {
      event.preventDefault();
      if (pressed) moveCar(-1);
    }
    if (key === "arrowright" || key === "d") {
      event.preventDefault();
      if (pressed) moveCar(1);
    }
    if (key === " " && pressed) {
      event.preventDefault();
      togglePause();
    }
  }

  document.addEventListener("keydown", (event) => handleKey(event, true));
  document.addEventListener("keyup", (event) => handleKey(event, false));

  document.querySelectorAll(".control-button").forEach((button) => {
    const move = (event) => {
      event.preventDefault();
      moveCar(button.dataset.direction === "left" ? -1 : 1);
    };
    button.addEventListener("pointerdown", move);
  });

  startButton.addEventListener("click", startGame);
  restartButton.addEventListener("click", startGame);
  pauseButton.addEventListener("click", togglePause);

  draw();
})();
