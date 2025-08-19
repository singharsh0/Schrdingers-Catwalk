const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

let score = 0;
let lives = 3;
let frame = 0;

const cat = { x: 50, y: 400, size: 40, vy: 0, jumping: false };
const gravity = 0.6;

// Random events
function randomChance(prob) {
  return Math.random() < prob;
}

function drawCat() {
  ctx.fillStyle = "black";
  ctx.fillRect(cat.x, cat.y, cat.size, cat.size);
  ctx.fillStyle = "yellow";
  ctx.fillRect(cat.x + 10, cat.y + 10, 8, 8);
  ctx.fillRect(cat.x + 22, cat.y + 10, 8, 8);
}

function drawWorld() {
  // Lucky side
  ctx.fillStyle = "#88d498";
  ctx.fillRect(0, 0, canvas.width / 2, canvas.height);

  // Unlucky side
  ctx.fillStyle = "#2e1a47";
  ctx.fillRect(canvas.width / 2, 0, canvas.width / 2, canvas.height);

  // Divider
  ctx.strokeStyle = "#fff";
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2, 0);
  ctx.lineTo(canvas.width / 2, canvas.height);
  ctx.stroke();
}

function update() {
  frame++;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawWorld();
  drawCat();

  // Gravity
  cat.y += cat.vy;
  cat.vy += gravity;
  if (cat.y > 400) {
    cat.y = 400;
    cat.jumping = false;
  }

  // Lucky rewards
  if (randomChance(0.01)) score += 10;

  // Unlucky traps
  if (randomChance(0.01)) lives--;

  // UI update
  document.getElementById("score").innerText = "Score: " + score;
  document.getElementById("lives").innerText = "Lives: " + lives;

  // Meta glitch (hidden mechanic)
  if (randomChance(0.001)) {
    const glitch = document.getElementById("glitch");
    glitch.classList.add("show");
    setTimeout(() => glitch.classList.remove("show"), 1500);
  }

  requestAnimationFrame(update);
}

// Controls
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && !cat.jumping) {
    // Occasionally lie to player
    if (randomChance(0.1)) {
      cat.vy = 10; // makes cat fall
    } else {
      cat.vy = -12;
    }
    cat.jumping = true;
  }
});

// Start game
update();
