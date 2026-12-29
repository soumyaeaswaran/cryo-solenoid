(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const context = canvas.getContext("2d");
  const scoreValue = document.getElementById("scoreValue");
  const bestValue = document.getElementById("bestValue");
  const speedValue = document.getElementById("speedValue");
  const pulseStatus = document.getElementById("pulseStatus");
  const pulseStatusContainer = pulseStatus.closest(".pulse-status");
  const pinStatus = document.getElementById("pinStatus");
  const pinStatusContainer = pinStatus.closest(".pin-status");
  const damageStatus = document.getElementById("damageStatus");
  const damageStatusContainer = damageStatus.closest(".damage-status");
  const timerStatus = document.getElementById("timerStatus");
  const rewardStatus = document.getElementById("rewardStatus");
  const startOverlay = document.getElementById("startOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const finalScore = document.getElementById("finalScore");
  const bestScore = document.getElementById("bestScore");
  const startButton = document.getElementById("startButton");
  const restartButton = document.getElementById("restartButton");
  const pauseButton = document.getElementById("pauseButton");
  const selectedLevelText = document.getElementById("selectedLevelText");
  const cameraSetting = document.getElementById("cameraSetting");
  const effectsSetting = document.getElementById("effectsSetting");
  const audioSetting = document.getElementById("audioSetting");
  const resumeButton = document.getElementById("resumeButton");
  const checkpointButton = document.getElementById("checkpointButton");
  const saveButton = document.getElementById("saveButton");
  const restartRunButton = document.getElementById("restartRunButton");
  const saveStatus = document.getElementById("saveStatus");
  const leaderboardList = document.getElementById("leaderboardList");
  const achievementSummary = document.getElementById("achievementSummary");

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
    velocityX: 0,
    steeringAngle: 0,
    thrust: 0,
  };

  const traffic = [];
  const iceObstacles = [];
  const impactEffects = [];
  const healthCoins = [];
  const solenoids = [
    { id: "A", x: 242, y: 155, activated: false, activationTime: 0, radius: 34 },
    { id: "B", x: 658, y: 310, activated: false, activationTime: 0, radius: 34 },
    { id: "C", x: 450, y: 238, activated: false, activationTime: 0, radius: 34 },
  ];
  const pinSequence = ["A", "B"];
  const magneticChamberSequence = ["A", "C", "B"];
  const dangerousIceSequence = ["C", "A", "B", "C"];
  const cryoCoreSequence = ["C", "B", "A", "C"];
  const pinGate = { open: false, progress: 0, resetTimer: 0 };
  const barriers = [
    { color: "red", hex: "#ff5264", y: -400, openDuration: 2.1, closedDuration: 3.2, phase: 0 },
    { color: "amber", hex: "#ffc857", y: -200, openDuration: 2.6, closedDuration: 2.8, phase: 1.8 },
    { color: "cyan", hex: "#55efff", y: 0, openDuration: 2.3, closedDuration: 3.4, phase: 3.6 },
  ];
  const steeringKeys = { left: false, right: false };
  let animationId = null;
  let lastTime = 0;
  let spawnTimer = 0;
  let score = 0;
  let bonusScore = 0;
  let best = readBestScore();
  let gameState = "ready";
  let speed = 310;
  let elapsed = 0;
  let roadOffset = 0;
  let obstacleTimer = 0;
  let coinTimer = 0;
  let levelReward = 0;
  let awardedReward = false;
  const pulse = {
    activeTime: 0,
    cooldownRemaining: 0,
    duration: 0.75,
    cooldown: 6,
    radius: 0,
  };
  const camera = { x: 0, y: 0 };
  const cameraBounds = { horizontal: 82, vertical: 18 };
  const levelConfig = {
    standard: { name: "Standard Circuit", baseSpeed: 310, speedGain: 5, spawnBase: 1.25 },
    rapid: { name: "Rapid Circuit", baseSpeed: 390, speedGain: 7, spawnBase: 0.95 },
    extreme: { name: "Extreme Circuit", baseSpeed: 470, speedGain: 9, spawnBase: 0.72 },
    dangerous: { name: "Dangerous Ice", baseSpeed: 390, speedGain: 7, spawnBase: 0.88 },
    cryo: { name: "Cryo Core", baseSpeed: 430, speedGain: 8, spawnBase: 0.72 },
  };
  const frozenEntry = {
    name: "Frozen Entry",
    targetScore: 500,
    baseSpeed: 280,
    speedGain: 4,
    spawnBase: 1.45,
  };
  const chromaTiming = {
    name: "Chroma Timing",
    targetScore: 750,
    baseSpeed: 350,
    speedGain: 6,
    spawnBase: 1.05,
  };
  const magneticChamber = {
    name: "Magnetic Chamber",
    targetScore: 1000,
    baseSpeed: 330,
    speedGain: 5,
    spawnBase: 1.18,
  };
  const dangerousIce = {
    name: "Dangerous Ice",
    targetScore: 1300,
    baseSpeed: 390,
    speedGain: 7,
    spawnBase: 0.88,
  };
  const cryoCore = {
    name: "Cryo Core",
    targetScore: 1600,
    baseSpeed: 430,
    speedGain: 8,
    spawnBase: 0.72,
  };
  let selectedLevel = readSetting("vehicleRunLevel", "standard");
  let cameraEnabled = cameraSetting.checked;
  let effectsEnabled = effectsSetting.checked;
  let audioEnabled = audioSetting.checked;
  let audioContext = null;
  let musicTimer = null;
  let musicStep = 0;
  let checkpoint = null;
  let savedRun = null;
  let leaderboard = readJsonSetting("vehicleRunLeaderboard", []);
  let achievements = readJsonSetting("vehicleRunAchievements", {});
  let lastDifficultyTier = 0;

  const crystals = [
    { x: 58, y: 92, scale: 1.1, hue: 185 },
    { x: 112, y: 238, scale: 0.72, hue: 202 },
    { x: 42, y: 410, scale: 0.9, hue: 178 },
    { x: 842, y: 118, scale: 1.05, hue: 194 },
    { x: 790, y: 296, scale: 0.78, hue: 180 },
    { x: 858, y: 432, scale: 1.18, hue: 205 },
  ];
  const frostParticles = Array.from({ length: 45 }, (_, index) => ({
    x: (index * 79 + 37) % world.width,
    y: (index * 131 + 19) % world.height,
    radius: 0.7 + (index % 4) * 0.45,
  }));

  bestValue.textContent = best;
  updateSelectedLevel();
  loadSavedRun();
  renderLeaderboard();

  function readJsonSetting(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJsonSetting(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Advanced records remain available for the current session.
    }
  }

  function renderLeaderboard() {
    leaderboardList.replaceChildren();
    const rows = leaderboard.slice(0, 5);
    if (rows.length === 0) {
      const empty = document.createElement("li");
      empty.textContent = "No completed runs yet";
      leaderboardList.append(empty);
    } else {
      rows.forEach((entry, index) => {
        const row = document.createElement("li");
        const label = document.createElement("span");
        const value = document.createElement("strong");
        label.textContent = `${index + 1}. ${entry.level}`;
        value.textContent = entry.score;
        row.append(label, value);
        leaderboardList.append(row);
      });
    }
    const unlocked = Object.values(achievements).filter(Boolean).length;
    achievementSummary.textContent = `Achievements: ${unlocked} / 5`;
  }

  function unlockAchievement(id) {
    if (achievements[id]) return;
    achievements[id] = true;
    writeJsonSetting("vehicleRunAchievements", achievements);
    renderLeaderboard();
  }

  function recordLeaderboard() {
    leaderboard.push({
      level: selectedLevelLabel(selectedLevel),
      score,
      elapsed,
      savedAt: Date.now(),
    });
    leaderboard.sort((a, b) => b.score - a.score);
    leaderboard = leaderboard.slice(0, 10);
    writeJsonSetting("vehicleRunLeaderboard", leaderboard);
    renderLeaderboard();
  }

  function loadSavedRun() {
    try {
      const storedCheckpoint = localStorage.getItem("vehicleRunCheckpoint");
      const storedRun = localStorage.getItem("vehicleRunSave");
      checkpoint = storedCheckpoint ? JSON.parse(storedCheckpoint) : null;
      savedRun = storedRun ? JSON.parse(storedRun) : null;
      if (savedRun) {
        resumeButton.hidden = false;
        saveStatus.textContent = `Saved ${selectedLevelLabel(savedRun.selectedLevel)} · ${formatTime(savedRun.elapsed)}`;
      }
      if (checkpoint) {
        saveStatus.textContent = `Checkpoint ${formatTime(checkpoint.elapsed)} · ${checkpoint.damage}% hull`;
      }
    } catch {
      checkpoint = null;
      savedRun = null;
    }
  }

  function selectedLevelLabel(levelId) {
    if (levelId === "standard") return "Frozen Entry";
    if (levelId === "rapid") return "Chroma Timing";
    if (levelId === "extreme") return "Magnetic Chamber";
    if (levelId === "dangerous") return "Dangerous Ice";
    if (levelId === "cryo") return "Cryo Core";
    return levelConfig[levelId]?.name || "Frozen Entry";
  }

  function captureState() {
    return {
      selectedLevel,
      elapsed,
      score,
      bonusScore,
      car: {
        x: car.x,
        targetX: car.targetX,
        lane: car.lane,
        damage: car.damage,
        velocityX: car.velocityX,
      },
      pinProgress: pinGate.progress,
      pinOpen: pinGate.open,
      savedAt: Date.now(),
    };
  }

  function persistState(key, state) {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      saveStatus.textContent =
        key === "vehicleRunCheckpoint"
          ? `Checkpoint saved · ${formatTime(state.elapsed)}`
          : `Run saved · ${formatTime(state.elapsed)}`;
    } catch {
      saveStatus.textContent = "Save unavailable in this browser";
    }
  }

  function restoreState(state) {
    if (!state) return;
    selectedLevel = levelConfig[state.selectedLevel] ? state.selectedLevel : "standard";
    elapsed = state.elapsed || 0;
    score = state.score || 0;
    bonusScore = state.bonusScore || 0;
    car.x = state.car?.x || lanes[1];
    car.targetX = state.car?.targetX || car.x;
    car.lane = state.car?.lane || 1;
    car.damage = state.car?.damage ?? 100;
    car.velocityX = state.car?.velocityX || 0;
    pinGate.progress = state.pinProgress || 0;
    pinGate.open = Boolean(state.pinOpen);
    pinSequence.splice(
      0,
      pinSequence.length,
      ...(selectedLevel === "dangerous"
        ? dangerousIceSequence
        : selectedLevel === "cryo"
          ? cryoCoreSequence
          : selectedLevel === "extreme"
            ? magneticChamberSequence
            : ["A", "B"]),
    );
    pinStatus.textContent = pinGate.open ? "GATE OPEN" : pinSequence.join(" → ");
    updateSelectedLevel();
    resetDynamicEntities();
    damageStatus.textContent = `${car.damage}%`;
    timerStatus.textContent = formatTime(elapsed);
    updateHud();
  }

  function resetDynamicEntities() {
    traffic.length = 0;
    iceObstacles.length = 0;
    impactEffects.length = 0;
    healthCoins.length = 0;
  }

  function resumeSavedRun() {
    const state = savedRun || checkpoint;
    if (!state) return;
    restoreState(state);
    gameState = "running";
    startOverlay.classList.add("overlay--hidden");
    gameOverOverlay.classList.add("overlay--hidden");
    pauseButton.textContent = "Pause";
    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(loop);
  }

  function readSetting(key, fallback) {
    try {
      return localStorage.getItem(key) || fallback;
    } catch {
      return fallback;
    }
  }

  function writeSetting(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Settings still work for this session when storage is unavailable.
    }
  }

  function ensureAudio() {
      if (!audioEnabled) return null;
      if (!audioContext) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        audioContext = new AudioContextClass();
      }
      if (audioContext.state === "suspended") audioContext.resume();
      return audioContext;
    }

  function playTone(frequency, duration, type = "sine", volume = 0.045) {
      const audio = ensureAudio();
      if (!audio) return;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const now = audio.currentTime;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(now);
      oscillator.stop(now + duration);
    }

  function startMusic() {
      stopMusic();
      if (!audioEnabled) return;
      const notes = [110, 164.81, 220, 146.83, 130.81, 196, 246.94, 174.61];
      musicTimer = window.setInterval(() => {
        if (gameState !== "running" || !audioEnabled) return;
        playTone(notes[musicStep % notes.length], 0.38, "sine", 0.018);
        if (musicStep % 4 === 0) playTone(notes[musicStep % notes.length] * 0.5, 0.7, "triangle", 0.012);
        musicStep += 1;
      }, 420);
    }

  function stopMusic() {
      if (musicTimer) window.clearInterval(musicTimer);
      musicTimer = null;
    }

  function updateSelectedLevel() {
    const level = levelConfig[selectedLevel] || levelConfig.standard;
    selectedLevel = levelConfig[selectedLevel] ? selectedLevel : "standard";
    selectedLevelText.textContent =
      selectedLevel === "standard"
        ? "Selected: Frozen Entry"
        : selectedLevel === "rapid"
          ? "Selected: Chroma Timing"
          : selectedLevel === "extreme"
            ? "Selected: Magnetic Chamber"
            : selectedLevel === "dangerous"
              ? "Selected: Dangerous Ice"
              : selectedLevel === "cryo"
                ? "Selected: Cryo Core"
                : `Selected: ${level.name}`;
    document.querySelectorAll(".level-card").forEach((card) => {
      card.classList.toggle("is-selected", card.dataset.level === selectedLevel);
    });
  }

  function showMenuView(viewId) {
    document.querySelectorAll(".menu-view").forEach((view) => {
      view.classList.toggle("menu-view--hidden", view.id !== viewId);
    });
  }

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
    car.velocityX = 0;
    car.steeringAngle = 0;
    car.thrust = 0;
    car.damage = 100;
    camera.x = 0;
    camera.y = 0;
    score = 0;
    bonusScore = 0;
    elapsed = 0;
    speed = levelConfig[selectedLevel].baseSpeed;
    spawnTimer = 0.35;
    roadOffset = 0;
    lastTime = 0;
    pulse.activeTime = 0;
    pulse.cooldownRemaining = 0;
    pulse.radius = 0;
    solenoids.forEach((machine) => {
      machine.activated = false;
      machine.activationTime = 0;
    });
    pinGate.open = false;
    pinGate.progress = 0;
    pinGate.resetTimer = 0;
    pinSequence.splice(
      0,
      pinSequence.length,
      ...(selectedLevel === "dangerous"
        ? dangerousIceSequence
        : selectedLevel === "cryo"
          ? cryoCoreSequence
          : selectedLevel === "extreme"
            ? magneticChamberSequence
            : ["A", "B"]),
    );
    barriers.forEach((barrier) => {
      barrier.open = false;
    });
    iceObstacles.length = 0;
    impactEffects.length = 0;
    healthCoins.length = 0;
    obstacleTimer = 1.2;
    coinTimer = 2.4;
    levelReward = 0;
    awardedReward = false;
    lastDifficultyTier = 0;
    pulseStatus.textContent = "Ready";
    pulseStatusContainer.classList.remove("is-cooling");
    pinStatus.textContent = pinSequence.join(" → ");
    pinStatusContainer.classList.remove("is-open");
    damageStatus.textContent = "100%";
    damageStatusContainer.classList.remove("is-damaged", "is-critical");
    timerStatus.textContent = "00:00";
    rewardStatus.textContent = "0";
    updateHud();
  }

  function formatTime(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = Math.floor(totalSeconds % 60);
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  function spawnHealthCoin() {
    const lane = lanes[Math.floor(Math.random() * lanes.length)];
    healthCoins.push({
      x: lane,
      y: -35,
      radius: 14,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function awardLevelReward() {
    if (awardedReward) return;
    const target = getActiveLevelTarget();
    const reward = Math.max(100, Math.floor(target / 5));
    awardedReward = true;
    levelReward = reward;
    bonusScore += reward;
    rewardStatus.textContent = reward;
  }

  function getActiveLevelTarget() {
    if (selectedLevel === "standard") return frozenEntry.targetScore;
    if (selectedLevel === "rapid") return chromaTiming.targetScore;
    if (selectedLevel === "extreme") return magneticChamber.targetScore;
    if (selectedLevel === "dangerous") return dangerousIce.targetScore;
    return cryoCore.targetScore;
  }

  function completeFrozenEntry() {
    if (gameState !== "running" || selectedLevel !== "standard" || score < frozenEntry.targetScore) return;
    awardLevelReward();
    gameState = "complete";
    best = Math.max(best, score);
    writeBestScore(best);
    finalScore.textContent = "Frozen Entry cleared";
    bestScore.textContent = `Score: ${score} · Best: ${best}`;
    bestValue.textContent = best;
    gameOverOverlay.classList.remove("overlay--hidden");
  }

  function completeChromaTiming() {
    if (gameState !== "running" || selectedLevel !== "rapid" || score < chromaTiming.targetScore) return;
    awardLevelReward();
    gameState = "complete";
    best = Math.max(best, score);
    writeBestScore(best);
    finalScore.textContent = "Chroma Timing cleared";
    bestScore.textContent = `Score: ${score} · Best: ${best}`;
    bestValue.textContent = best;
    gameOverOverlay.classList.remove("overlay--hidden");
  }

  function completeMagneticChamber() {
    if (gameState !== "running" || selectedLevel !== "extreme" || score < magneticChamber.targetScore) return;
    awardLevelReward();
    gameState = "complete";
    best = Math.max(best, score);
    writeBestScore(best);
    finalScore.textContent = "Magnetic Chamber cleared";
    bestScore.textContent = `Score: ${score} · Best: ${best}`;
    bestValue.textContent = best;
    gameOverOverlay.classList.remove("overlay--hidden");
  }

  function completeDangerousIce() {
    if (gameState !== "running" || selectedLevel !== "dangerous" || score < dangerousIce.targetScore) return;
    awardLevelReward();
    gameState = "complete";
    best = Math.max(best, score);
    writeBestScore(best);
    finalScore.textContent = "Dangerous Ice cleared";
    bestScore.textContent = `Score: ${score} · Best: ${best}`;
    bestValue.textContent = best;
    gameOverOverlay.classList.remove("overlay--hidden");
  }

  function completeCryoCore() {
    if (gameState !== "running" || selectedLevel !== "cryo" || score < cryoCore.targetScore) return;
    awardLevelReward();
    gameState = "complete";
    best = Math.max(best, score);
    writeBestScore(best);
    finalScore.textContent = "Cryo Core escape complete";
    bestScore.textContent = `Score: ${score} · Best: ${best}`;
    bestValue.textContent = best;
    gameOverOverlay.classList.remove("overlay--hidden");
  }

  function completeLevelProgress() {
    recordLeaderboard();
    unlockAchievement("level-complete");
    if (selectedLevel === "cryo") unlockAchievement("cryo-master");
    updateHud();
  }

  function startGame() {
    resetGame();
    gameState = "running";
    startOverlay.classList.add("overlay--hidden");
    gameOverOverlay.classList.add("overlay--hidden");
    pauseButton.textContent = "Pause";
    cancelAnimationFrame(animationId);
    startMusic();
    animationId = requestAnimationFrame(loop);
  }

  function endGame() {
    gameState = "over";
    stopMusic();
    playTone(82.41, 0.7, "sawtooth", 0.035);
    recordLeaderboard();
    unlockAchievement("first-run");
    if (score >= 500) unlockAchievement("high-scorer");
    if (car.damage >= 75) unlockAchievement("survivor");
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
      stopMusic();
    } else if (gameState === "paused") {
      gameState = "running";
      pauseButton.textContent = "Pause";
      lastTime = 0;
      startMusic();
      animationId = requestAnimationFrame(loop);
    }
  }

  function moveCar(direction) {
    if (gameState !== "running") return;
    car.lane = Math.max(0, Math.min(lanes.length - 1, car.lane + direction));
    car.targetX = lanes[car.lane];
  }

  function activateMagneticPulse() {
    if (gameState !== "running" || pulse.cooldownRemaining > 0) return;

    pulse.activeTime = pulse.duration;
    pulse.cooldownRemaining = pulse.cooldown;
    pulse.radius = 12;
    playTone(220, 0.55, "sine", 0.055);
    playTone(440, 0.35, "triangle", 0.025);
    iceObstacles.forEach((obstacle) => {
      const distance = Math.hypot(obstacle.x - car.x, obstacle.y - car.y);
      if (distance < 330 && obstacle.breakable && !obstacle.broken) {
        obstacle.broken = true;
        obstacle.breakTimer = 0.8;
        bonusScore += 25;
        createImpact(obstacle.x, obstacle.y, "#aafaff", 16);
      }
    });
    solenoids.forEach((machine) => {
      const distance = Math.hypot(machine.x - car.x, machine.y - car.y);
      if (distance <= pulse.radius + 300) {
        machine.activated = true;
        machine.activationTime = 2.2;
        bonusScore += 50;
        updatePinSequence(machine.id);
      }
    });
    traffic.forEach((vehicle) => {
      const distance = Math.hypot(vehicle.x - car.x, vehicle.y - car.y);
      if (distance < 300) {
        vehicle.y -= 150;
      }
    });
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

  function spawnIceObstacle() {
    const lane = lanes[Math.floor(Math.random() * lanes.length)];
    const moving = selectedLevel === "dangerous" || selectedLevel === "cryo" ? true : Math.random() > 0.45;
    iceObstacles.push({
      x: lane,
      y: -90,
      width: 54,
      height: 54,
      breakable: true,
      broken: false,
      breakTimer: 0,
      moving,
      drift: moving
        ? (Math.random() > 0.5 ? 1 : -1) *
          (selectedLevel === "cryo"
            ? 95 + Math.random() * 55
            : selectedLevel === "dangerous"
              ? 75 + Math.random() * 45
              : 35 + Math.random() * 25)
        : 0,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function createImpact(x, y, color, count) {
    for (let index = 0; index < count; index += 1) {
      const angle = (Math.PI * 2 * index) / count;
      impactEffects.push({
        x,
        y,
        vx: Math.cos(angle) * (45 + Math.random() * 110),
        vy: Math.sin(angle) * (45 + Math.random() * 110),
        life: 0.45 + Math.random() * 0.35,
        color,
        size: 2 + Math.random() * 4,
      });
    }
  }

  function applyDamage(amount) {
    car.damage = Math.max(0, car.damage - amount);
    createImpact(car.x, car.y, "#55efff", 12);
    playTone(95, 0.28, "square", 0.05);
    damageStatus.textContent = `${car.damage}%`;
    damageStatusContainer.classList.toggle("is-damaged", car.damage > 0 && car.damage <= 60);
    damageStatusContainer.classList.toggle("is-critical", car.damage <= 25);
    if (car.damage <= 0) endGame();
  }

  function update(delta) {
    elapsed += delta;
    score = Math.floor(elapsed * 12) + bonusScore;
    const level = levelConfig[selectedLevel];
    const activeLevel =
      selectedLevel === "standard"
        ? frozenEntry
        : selectedLevel === "rapid"
          ? chromaTiming
          : selectedLevel === "extreme"
            ? magneticChamber
            : selectedLevel === "dangerous"
              ? dangerousIce
              : selectedLevel === "cryo"
                ? cryoCore
                : level;
    speed = Math.min(760, activeLevel.baseSpeed + elapsed * activeLevel.speedGain);
    const difficultyTier = Math.floor(elapsed / 35);
    if (difficultyTier > lastDifficultyTier) {
      lastDifficultyTier = difficultyTier;
      speed = Math.min(760, speed + difficultyTier * 12);
      unlockAchievement("speed-chaser");
    }
    roadOffset = (roadOffset + speed * delta) % 80;
    spawnTimer -= delta;
    obstacleTimer -= delta;
    coinTimer -= delta;
    timerStatus.textContent = formatTime(elapsed);
    if (obstacleTimer <= 0) {
      spawnIceObstacle();
      obstacleTimer =
        selectedLevel === "cryo"
          ? Math.max(0.55, 1.45 - elapsed * 0.014)
          : selectedLevel === "dangerous"
          ? Math.max(0.75, 1.8 - elapsed * 0.018)
          : Math.max(1.6, 3.4 - elapsed * 0.025);
    }
    if (coinTimer <= 0) {
      spawnHealthCoin();
      coinTimer = Math.max(2.2, 4.2 - elapsed * 0.018);
    }
    if (pulse.activeTime > 0) {
      pulse.radius += delta * 520;
    }
    barriers.forEach((barrier) => {
      const cycle = barrier.openDuration + barrier.closedDuration;
      const cycleTime = (elapsed + barrier.phase) % cycle;
      barrier.open = cycleTime < barrier.openDuration;
      if (selectedLevel === "rapid") {
        const chromaCycle = Math.floor((elapsed + barrier.phase) / 1.8) % 3;
        const chromaColors = [
          { color: "red", hex: "#ff5264" },
          { color: "amber", hex: "#ffc857" },
          { color: "cyan", hex: "#55efff" },
        ];
        barrier.color = chromaColors[chromaCycle].color;
        barrier.hex = chromaColors[chromaCycle].hex;
      }
    });
    if (pulse.activeTime > 0) pulse.activeTime = Math.max(0, pulse.activeTime - delta);
    if (pulse.cooldownRemaining > 0) {
      pulse.cooldownRemaining = Math.max(0, pulse.cooldownRemaining - delta);
    }
    solenoids.forEach((machine) => {
      if (machine.activationTime > 0) {
        machine.activationTime = Math.max(0, machine.activationTime - delta);
      }
    });
    if (pinGate.resetTimer > 0) {
      pinGate.resetTimer = Math.max(0, pinGate.resetTimer - delta);
      if (pinGate.resetTimer === 0 && !pinGate.open) {
        pinGate.progress = 0;
        pinStatus.textContent = pinSequence.join(" → ");
      }
    }
    pulseStatus.textContent =
      pulse.cooldownRemaining > 0 ? `${pulse.cooldownRemaining.toFixed(1)}s` : "Ready";
    pulseStatusContainer.classList.toggle("is-cooling", pulse.cooldownRemaining > 0);

    if (spawnTimer <= 0) {
      spawnTraffic();
      spawnTimer = Math.max(0.42, activeLevel.spawnBase - elapsed * 0.012);
    }

    const distanceToTarget = car.targetX - car.x;
    const lateralAcceleration = distanceToTarget * 18;
    car.velocityX += (lateralAcceleration - car.velocityX * 7.2) * delta;
    car.velocityX = Math.max(-330, Math.min(330, car.velocityX));
    car.x += car.velocityX * delta;
    const vehicleHalfWidth = car.width / 2;
    car.x = Math.max(
      road.left + vehicleHalfWidth,
      Math.min(road.right - vehicleHalfWidth, car.x),
    );
    car.targetX = Math.max(
      road.left + vehicleHalfWidth,
      Math.min(road.right - vehicleHalfWidth, car.targetX),
    );

    if (cameraEnabled) {
      const desiredCameraX = car.x - world.width / 2 + car.velocityX * 0.16;
      const desiredCameraY = car.y - world.height * 0.84;
      camera.x +=
        (Math.max(-cameraBounds.horizontal, Math.min(cameraBounds.horizontal, desiredCameraX)) - camera.x) *
        Math.min(1, delta * 5.5);
      camera.y +=
        (Math.max(-cameraBounds.vertical, Math.min(cameraBounds.vertical, desiredCameraY)) - camera.y) *
        Math.min(1, delta * 4.5);
    } else {
      camera.x += (0 - camera.x) * Math.min(1, delta * 7);
      camera.y += (0 - camera.y) * Math.min(1, delta * 7);
    }

    car.steeringAngle += ((car.velocityX / 330) * 0.22 - car.steeringAngle) * Math.min(1, delta * 10);
    car.thrust += ((Math.abs(car.velocityX) / 330) * 0.55 - car.thrust) * Math.min(1, delta * 8);

    for (let index = iceObstacles.length - 1; index >= 0; index -= 1) {
      const obstacle = iceObstacles[index];
      obstacle.y += speed * 0.72 * delta;
      if (obstacle.moving) {
        obstacle.x +=
          obstacle.drift *
          delta *
          (selectedLevel === "cryo" ? 2.2 : selectedLevel === "dangerous" ? 1.8 : 1);
        obstacle.x += Math.sin(elapsed * 2.4 + obstacle.phase) * 18 * delta;
        obstacle.x = Math.max(road.left + obstacle.width / 2, Math.min(road.right - obstacle.width / 2, obstacle.x));
      }
      if (obstacle.breakTimer > 0) {
        obstacle.breakTimer -= delta;
        if (obstacle.breakTimer <= 0) {
          iceObstacles.splice(index, 1);
        }
        continue;
      }
      if (!obstacle.broken && collides(car, obstacle)) {
        obstacle.broken = true;
        obstacle.breakTimer = 0.45;
        applyDamage(25);
        if (gameState !== "running") return;
      }
      if (obstacle.y > world.height + 100) iceObstacles.splice(index, 1);
    }

    for (let index = impactEffects.length - 1; index >= 0; index -= 1) {
      const particle = impactEffects[index];
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.vy += 110 * delta;
      particle.life -= delta;
      if (particle.life <= 0) impactEffects.splice(index, 1);
    }

    for (let index = healthCoins.length - 1; index >= 0; index -= 1) {
      const coin = healthCoins[index];
      coin.y += speed * 0.62 * delta;
      coin.phase += delta * 4;

      if (collides(car, { x: coin.x, y: coin.y, width: coin.radius * 2, height: coin.radius * 2 })) {
        car.damage = Math.min(100, car.damage + 15);
        bonusScore += 75;
        damageStatus.textContent = `${car.damage}%`;
        damageStatusContainer.classList.toggle("is-damaged", car.damage > 0 && car.damage <= 60);
        damageStatusContainer.classList.toggle("is-critical", car.damage <= 25);
        createImpact(coin.x, coin.y, "#80ffcb", 10);
        healthCoins.splice(index, 1);
        continue;
      }
      if (coin.y > world.height + 60) healthCoins.splice(index, 1);
    }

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

    const barrierCollision = barriers.find((barrier) => {
      if (barrier.open) return false;
      const barrierY = (barrier.y + elapsed * speed) % (world.height + 100) - 50;
      const gateTop = barrierY - 13;
      const gateBottom = barrierY + 13;
      return (
        car.y + car.height / 2 - 10 > gateTop &&
        car.y - car.height / 2 + 10 < gateBottom &&
        car.x + car.width / 2 > road.left &&
        car.x - car.width / 2 < road.right
      );
    });
    if (barrierCollision) {
      endGame();
      return;
    }

    updateHud();
    completeFrozenEntry();
    completeChromaTiming();
    completeMagneticChamber();
    completeDangerousIce();
    completeCryoCore();
    if (gameState === "complete") completeLevelProgress();
  }

  function updatePinSequence(solenoidId) {
    const expectedId = pinSequence[pinGate.progress];
    if (pinGate.open) return;

    if (solenoidId === expectedId) {
      pinGate.progress += 1;
      playTone(330 + pinGate.progress * 110, 0.22, "triangle", 0.04);
      pinStatus.textContent =
        pinGate.progress >= pinSequence.length
          ? "GATE OPEN"
          : `${pinSequence.slice(pinGate.progress).join(" → ")}`;
      if (pinGate.progress >= pinSequence.length) {
        pinGate.open = true;
        pinGate.resetTimer = 0;
        pinStatusContainer.classList.add("is-open");
        bonusScore += 250;
      }
    } else {
      pinGate.progress = 0;
      pinGate.resetTimer = 1.2;
      pinStatus.textContent = "SEQUENCE RESET";
    }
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

  function drawCrystal(x, y, scale, hue) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.shadowBlur = effectsEnabled ? 24 : 0;
    context.shadowColor = `hsl(${hue} 100% 62%)`;

    const gradient = context.createLinearGradient(-22, -48, 24, 48);
    gradient.addColorStop(0, `hsla(${hue} 100% 86% / 0.95)`);
    gradient.addColorStop(0.42, `hsla(${hue} 100% 57% / 0.55)`);
    gradient.addColorStop(1, `hsla(${hue} 100% 35% / 0.16)`);
    context.fillStyle = gradient;
    context.beginPath();
    context.moveTo(0, -52);
    context.lineTo(24, -12);
    context.lineTo(17, 42);
    context.lineTo(-15, 50);
    context.lineTo(-25, -5);
    context.closePath();
    context.fill();

    context.strokeStyle = `hsla(${hue} 100% 86% / 0.78)`;
    context.lineWidth = 2;
    context.stroke();
    context.beginPath();
    context.moveTo(0, -52);
    context.lineTo(-2, 50);
    context.moveTo(-25, -5);
    context.lineTo(24, -12);
    context.stroke();
    context.restore();
  }

  function drawFrozenStorage() {
    const background = context.createLinearGradient(0, 0, 0, world.height);
    background.addColorStop(0, "#04101f");
    background.addColorStop(0.55, "#081e37");
    background.addColorStop(1, "#020811");
    context.fillStyle = background;
    context.fillRect(0, 0, world.width, world.height);

    context.fillStyle = "#092846";
    context.fillRect(0, 0, 170, world.height);
    context.fillRect(world.width - 170, 0, 170, world.height);

    context.fillStyle = "#35dfff";
    context.shadowBlur = effectsEnabled ? 16 : 0;
    context.shadowColor = "#35dfff";
    context.fillRect(12, 0, 4, world.height);
    context.fillRect(world.width - 16, 0, 4, world.height);
    context.shadowBlur = 0;

    context.fillStyle = "#163f66";
    for (let y = 28; y < world.height; y += 94) {
      context.fillRect(24, y, 118, 8);
      context.fillRect(world.width - 142, y, 118, 8);
    }

    crystals.forEach((crystal) => {
      drawCrystal(crystal.x, crystal.y, crystal.scale, crystal.hue);
    });

    context.fillStyle = "#bff8ff";
    frostParticles.forEach((particle) => {
      context.globalAlpha = 0.25 + (particle.radius % 1) * 0.35;
      context.beginPath();
      context.arc(particle.x, particle.y + roadOffset * 0.12, particle.radius, 0, Math.PI * 2);
      context.fill();
    });
    context.globalAlpha = 1;
  }

  function drawRoad() {
    drawFrozenStorage();

    const roadGradient = context.createLinearGradient(road.left, 0, road.right, 0);
    roadGradient.addColorStop(0, "#07182b");
    roadGradient.addColorStop(0.5, "#102b43");
    roadGradient.addColorStop(1, "#07182b");
    context.fillStyle = roadGradient;
    context.fillRect(road.left, 0, road.width, world.height);

    context.fillStyle = "#91efff";
    context.shadowBlur = effectsEnabled ? 18 : 0;
    context.shadowColor = "#58eaff";
    context.fillRect(road.left - 7, 0, 7, world.height);
    context.fillRect(road.right, 0, 7, world.height);
    context.shadowBlur = 0;

    context.fillStyle = "#91efff66";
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

  function drawFuturisticVehicle() {
    context.save();
    context.translate(car.x, car.y);
    context.rotate(car.steeringAngle);

    context.fillStyle = "#0009";
    context.beginPath();
    context.ellipse(0, car.height / 2 + 9, 40, 14, 0, 0, Math.PI * 2);
    context.fill();

    context.save();
    context.shadowBlur = effectsEnabled ? 18 + car.thrust * 22 : 0;
    context.shadowColor = "#55efff";
    context.fillStyle = "#55efffaa";
    context.beginPath();
    context.moveTo(-15, car.height / 2 - 2);
    context.lineTo(-8, car.height / 2 + 24 + car.thrust * 18);
    context.lineTo(8, car.height / 2 + 24 + car.thrust * 18);
    context.lineTo(15, car.height / 2 - 2);
    context.closePath();
    context.fill();
    context.restore();

    const hull = context.createLinearGradient(-30, -46, 30, 46);
    hull.addColorStop(0, "#91f7ff");
    hull.addColorStop(0.32, "#35d0ba");
    hull.addColorStop(0.7, "#116d7d");
    hull.addColorStop(1, "#08263f");
    context.fillStyle = hull;
    context.beginPath();
    context.moveTo(0, -48);
    context.lineTo(27, -28);
    context.lineTo(31, 26);
    context.lineTo(17, 46);
    context.lineTo(-17, 46);
    context.lineTo(-31, 26);
    context.lineTo(-27, -28);
    context.closePath();
    context.fill();

    context.strokeStyle = "#aafaff";
    context.lineWidth = 2;
    context.shadowBlur = effectsEnabled ? 10 : 0;
    context.shadowColor = "#55efff";
    context.stroke();
    context.shadowBlur = 0;

    context.fillStyle = "#05182a";
    context.beginPath();
    context.moveTo(-20, -18);
    context.lineTo(0, -34);
    context.lineTo(20, -18);
    context.lineTo(14, 10);
    context.lineTo(-14, 10);
    context.closePath();
    context.fill();

    context.fillStyle = "#55efff";
    context.globalAlpha = 0.75;
    context.fillRect(-12, -15, 24, 3);
    context.globalAlpha = 1;

    context.fillStyle = "#effcff";
    context.fillRect(-25, 20, 7, 12);
    context.fillRect(18, 20, 7, 12);
    context.fillStyle = "#55efff";
    context.shadowBlur = effectsEnabled ? 12 : 0;
    context.shadowColor = "#55efff";
    context.fillRect(-24, 42, 48, 4);
    context.restore();
  }

  function drawSolenoid(machine) {
    const active = machine.activationTime > 0;
    context.save();
    context.translate(machine.x, machine.y);

    context.fillStyle = "#020811aa";
    context.beginPath();
    context.ellipse(0, 37, 42, 10, 0, 0, Math.PI * 2);
    context.fill();

    context.shadowBlur = effectsEnabled && active ? 30 : 8;
    context.shadowColor = active ? "#55efff" : "#277b96";
    context.fillStyle = active ? "#6ff5ff" : "#123f56";
    context.strokeStyle = active ? "#c4ffff" : "#55efff";
    context.lineWidth = active ? 3 : 2;
    context.beginPath();
    context.roundRect(-machine.radius, -24, machine.radius * 2, 48, 12);
    context.fill();
    context.stroke();

    context.shadowBlur = active && effectsEnabled ? 22 : 0;
    context.fillStyle = active ? "#efffff" : "#55efff";
    context.beginPath();
    context.arc(0, 0, active ? 15 : 10, 0, Math.PI * 2);
    context.fill();

    context.shadowBlur = 0;
    context.fillStyle = "#071829";
    context.fillRect(-machine.radius + 8, -12, 12, 24);
    context.fillRect(machine.radius - 20, -12, 12, 24);

    if (active) {
      context.globalAlpha = Math.min(1, machine.activationTime);
      context.strokeStyle = "#55efff";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(0, 0, machine.radius + 13 + (2.2 - machine.activationTime) * 18, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();
  }

  function drawPinGate() {
    const gateX = world.width / 2;
    const gateY = 94;
    context.save();
    context.translate(gateX, gateY);
    context.shadowBlur = effectsEnabled ? 22 : 0;
    context.shadowColor = pinGate.open ? "#80ffcb" : "#55efff";
    context.strokeStyle = pinGate.open ? "#80ffcb" : "#55efff";
    context.fillStyle = pinGate.open ? "#80ffcb33" : "#071829cc";
    context.lineWidth = 4;
    context.beginPath();
    context.roundRect(-94, -18, 188, 36, 12);
    context.fill();
    context.stroke();

    context.shadowBlur = 0;
    context.fillStyle = pinGate.open ? "#80ffcb" : "#55efff";
    context.font = "700 13px system-ui";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(pinGate.open ? "PIN GATE OPEN" : `PINS ${pinGate.progress}/${pinSequence.length}`, 0, 0);
    context.restore();
  }

  function drawBarriers() {
    barriers.forEach((barrier) => {
      const status = barrier.open ? "OPEN" : "CLOSED";
      const barrierY = (barrier.y + elapsed * speed) % (world.height + 100) - 50;
      context.save();
      context.shadowBlur = effectsEnabled ? 18 : 0;
      context.shadowColor = barrier.hex;
      context.strokeStyle = barrier.hex;
      context.fillStyle = barrier.open ? `${barrier.hex}22` : `${barrier.hex}55`;
      context.lineWidth = barrier.open ? 3 : 5;
      context.beginPath();
      context.moveTo(road.left, barrierY);
      context.lineTo(road.right, barrierY);
      context.stroke();

      context.fillStyle = barrier.hex;
      context.fillRect(road.left - 8, barrierY - 13, 16, 26);
      context.fillRect(road.right - 8, barrierY - 13, 16, 26);
      context.shadowBlur = 0;
      context.fillStyle = barrier.open ? "#cfffff" : "#ffffff";
      context.font = "700 11px system-ui";
      context.textAlign = "center";
      context.fillText(`${barrier.color.toUpperCase()} ${status}`, world.width / 2, barrierY - 20);
      context.restore();
    });
  }

  function drawMagneticPulse() {
    if (pulse.activeTime <= 0) return;

    const progress = 1 - pulse.activeTime / pulse.duration;
    context.save();
    context.translate(car.x, car.y);
    context.globalAlpha = Math.max(0, 1 - progress);
    context.strokeStyle = "#aafaff";
    context.lineWidth = 5 - progress * 3;
    context.shadowBlur = effectsEnabled ? 28 : 0;
    context.shadowColor = "#55efff";
    context.beginPath();
    context.arc(0, 0, pulse.radius, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = "#55efff";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, pulse.radius * 0.72, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  function drawGlowParticles() {
    if (!effectsEnabled) return;
    const time = elapsed * 1.7;
    context.save();
    context.globalCompositeOperation = "lighter";
    for (let index = 0; index < 14; index += 1) {
      const x = road.left + ((index * 47 + time * 18) % road.width);
      const y = 30 + ((index * 83 + time * 9) % (world.height - 60));
      context.fillStyle = index % 2 === 0 ? "#55efff55" : "#aafaff44";
      context.shadowBlur = 12;
      context.shadowColor = "#55efff";
      context.beginPath();
      context.arc(x, y, 1.5 + (index % 3), 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawIceObstacle(obstacle) {
    if (obstacle.broken) {
      context.save();
      context.translate(obstacle.x, obstacle.y);
      context.fillStyle = "#bdf8ff";
      context.globalAlpha = Math.min(1, obstacle.breakTimer * 2);
      for (let index = 0; index < 7; index += 1) {
        context.save();
        context.rotate((Math.PI * 2 * index) / 7);
        context.fillRect(8, -3, 18 + (index % 3) * 5, 6);
        context.restore();
      }
      context.restore();
      return;
    }

    context.save();
    context.translate(obstacle.x, obstacle.y);
    context.shadowBlur = effectsEnabled ? 16 : 0;
    context.shadowColor = "#aafaff";
    context.fillStyle = "#79dff4";
    context.strokeStyle = "#d5fcff";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -29);
    context.lineTo(25, -8);
    context.lineTo(17, 25);
    context.lineTo(-18, 25);
    context.lineTo(-26, -8);
    context.closePath();
    context.fill();
    context.stroke();
    context.shadowBlur = 0;
    context.strokeStyle = "#efffff99";
    context.beginPath();
    context.moveTo(0, -29);
    context.lineTo(-2, 25);
    context.moveTo(-26, -8);
    context.lineTo(25, -8);
    context.stroke();
    context.restore();
  }

  function drawImpactEffects() {
    impactEffects.forEach((particle) => {
      context.save();
      context.globalAlpha = Math.max(0, particle.life * 1.5);
      context.fillStyle = particle.color;
      context.shadowBlur = effectsEnabled ? 10 : 0;
      context.shadowColor = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
      context.restore();
    });
  }

  function drawHealthCoins() {
    healthCoins.forEach((coin) => {
      context.save();
      context.translate(coin.x, coin.y);
      context.scale(1, 0.82 + Math.sin(coin.phase) * 0.18);
      context.shadowBlur = effectsEnabled ? 18 : 0;
      context.shadowColor = "#80ffcb";
      context.fillStyle = "#80ffcb";
      context.strokeStyle = "#efffff";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(0, 0, coin.radius, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.shadowBlur = 0;
      context.fillStyle = "#0b4f53";
      context.font = "700 14px system-ui";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText("+", 0, 0);
      context.restore();
    });
  }

  function draw() {
    context.fillStyle = "#020811";
    context.fillRect(0, 0, world.width, world.height);
    context.save();
    context.translate(-camera.x, -camera.y);
    drawRoad();
    drawPinGate();
    drawBarriers();
    solenoids.forEach(drawSolenoid);
    traffic.forEach((vehicle) => drawCar(vehicle, vehicle.color, "#152536"));
    iceObstacles.forEach(drawIceObstacle);
    drawFuturisticVehicle();
    drawMagneticPulse();
    drawImpactEffects();
    drawHealthCoins();
    drawGlowParticles();
    context.restore();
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
      if (pressed && !steeringKeys.left) moveCar(-1);
      steeringKeys.left = pressed;
    }
    if (key === "arrowright" || key === "d") {
      event.preventDefault();
      if (pressed && !steeringKeys.right) moveCar(1);
      steeringKeys.right = pressed;
    }
    if (key === " " && pressed) {
      event.preventDefault();
      activateMagneticPulse();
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

  document.querySelectorAll(".menu-button").forEach((button) => {
    button.addEventListener("click", () => showMenuView(button.dataset.menu));
  });

  document.querySelectorAll(".menu-back").forEach((button) => {
    button.addEventListener("click", () => showMenuView("mainMenu"));
  });

  document.querySelectorAll(".level-card").forEach((button) => {
    button.addEventListener("click", () => {
      selectedLevel = button.dataset.level;
      writeSetting("vehicleRunLevel", selectedLevel);
      updateSelectedLevel();
      showMenuView("mainMenu");
      unlockAchievement("explorer");
      renderLeaderboard();
    });
  });

  cameraSetting.addEventListener("change", () => {
    cameraEnabled = cameraSetting.checked;
  });

  effectsSetting.addEventListener("change", () => {
    effectsEnabled = effectsSetting.checked;
  });

  audioSetting.addEventListener("change", () => {
    audioEnabled = audioSetting.checked;
    if (audioEnabled && gameState === "running") startMusic();
    if (!audioEnabled) stopMusic();
  });

  startButton.addEventListener("click", startGame);
  restartButton.addEventListener("click", startGame);
  pauseButton.addEventListener("click", togglePause);
  checkpointButton.addEventListener("click", () => {
    if (gameState !== "running" && gameState !== "paused") return;
    checkpoint = captureState();
    persistState("vehicleRunCheckpoint", checkpoint);
  });
  saveButton.addEventListener("click", () => {
    if (gameState !== "running" && gameState !== "paused") return;
    savedRun = captureState();
    persistState("vehicleRunSave", savedRun);
    resumeButton.hidden = false;
  });
  restartRunButton.addEventListener("click", startGame);
  resumeButton.addEventListener("click", resumeSavedRun);

  draw();
})();
