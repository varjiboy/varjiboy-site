// Varjiboy — starfield, head, entry gate

/* ---------- social icon wiggle ---------- */
// random duration + negative delay per icon so they never move in sync
document.querySelectorAll('#socials a').forEach(function (el) {
  var dur = 2 + Math.random() * 2;
  var delay = -Math.random() * 2;
  el.style.animation = 'wiggle ' + dur + 's ease-in-out ' + delay + 's infinite';
});

/* ---------- starfield ---------- */
// star positions are fractions (0-1) of the viewport, so resizing scales the
// existing map instead of regenerating it
var canvas = document.getElementById('stars');
var ctx = canvas.getContext('2d');
var stars = [];
var W, H;
var DENSITY = 6000; // px^2 per star — lower = more stars

function sizeCanvas() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
  var want = Math.floor((W * H) / DENSITY);
  while (stars.length < want) {
    stars.push({
      fx: Math.random(),
      fy: Math.random(),
      r: Math.random() * 1.3 + 0.3,    // 0.3 - 1.6
      a: Math.random() * 0.6 + 0.3,    // base alpha
      tw: Math.random() * 0.05 + 0.01, // twinkle speed
      ph: Math.random() * Math.PI * 2  // phase
    });
  }
}

function drawStars(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  for (var i = 0; i < stars.length; i++) {
    var s = stars[i];
    ctx.globalAlpha = s.a * (0.6 + 0.4 * Math.sin(t * s.tw * 10 + s.ph));
    ctx.beginPath();
    ctx.arc(s.fx * W, s.fy * H, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

sizeCanvas();
window.addEventListener('resize', sizeCanvas);

// rAF loop, plus a timer fallback so stars keep twinkling when rAF is
// throttled (background tab, battery saver)
var lastFrame = 0;

function frame(ts) {
  drawStars(ts / 1000);
  lastFrame = Date.now();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

setInterval(function () {
  if (Date.now() - lastFrame > 500) drawStars(Date.now() / 1000);
}, 100);

/* ---------- entry gate: start music, fade it in, reveal ---------- */
var audio = document.getElementById('bgm');
var gate = document.getElementById('gate');

document.getElementById('enterBtn').addEventListener('click', function () {
  audio.volume = 0;
  var p = audio.play();
  if (p && p.catch) p.catch(function () {}); // autoplay refusal is harmless

  var fade = setInterval(function () {
    if (audio.volume < 0.6) {
      audio.volume = Math.min(0.6, audio.volume + 0.02);
    } else {
      clearInterval(fade);
    }
  }, 100);

  gate.classList.add('hidden');
  setTimeout(function () { gate.remove(); }, 1000);
});
