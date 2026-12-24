// grab the stuff
var audio = document.getElementById('bgm');
var gate = document.getElementById('gate');
var enterBtn = document.getElementById('enterBtn');

// ---- social icon wiggle ----
// tiny random wiggle, each icon on its own phase so they never sync
var icons = document.querySelectorAll('#socials a');
for (var i = 0; i < icons.length; i++) {
  var dur = 2 + Math.random() * 2;       // 2-4s per cycle
  var delay = -(Math.random() * 2);      // negative = starts mid-cycle, offset from others
  icons[i].style.animation = 'wiggle ' + dur + 's ease-in-out ' + delay + 's infinite';
}

// ---- starfield ----
// Star positions are stored as fractions of the screen (0-1) so the map
// scales with the window instead of regenerating on resize.
var canvas = document.getElementById('stars');
var ctx = canvas.getContext('2d');
var stars = [];
var W, H;

function sizeCanvas() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
  // make the first batch of stars, and add more if the window got bigger
  var want = Math.floor(W * H / 6000); // about 1 star per 6000 px^2
  if (stars.length < want) addStars(want - stars.length);
}
function addStars(n) {
  for (var i = 0; i < n; i++) {
    stars.push({
      fx: Math.random(),                 // horizontal fraction 0-1
      fy: Math.random(),                 // vertical fraction 0-1
      r: Math.random() * 1.3 + 0.3,     // radius 0.3 - 1.6
      a: Math.random() * 0.6 + 0.3,     // base alpha 0.3 - 0.9
      tw: Math.random() * 0.05 + 0.01,  // twinkle speed
      ph: Math.random() * Math.PI * 2   // phase
    });
  }
}
function drawStars(t) {
  ctx.clearRect(0, 0, W, H);
  for (var i = 0; i < stars.length; i++) {
    var s = stars[i];
    var alpha = s.a * (0.6 + 0.4 * Math.sin(t * s.tw * 10 + s.ph));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(s.fx * W, s.fy * H, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

sizeCanvas();
window.addEventListener('resize', sizeCanvas);
// RAF loop, with a setInterval fallback so stars still twinkle if the tab
// is throttled (headless, background, battery saver) and RAF stops firing.
var lastFrame = 0;
function frame(ts) {
  drawStars(ts / 1000);
  lastFrame = Date.now();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
setInterval(function () {
  if (Date.now() - lastFrame > 500) { // RAF stalled > 0.5s — drive it manually
    drawStars(Date.now() / 1000);
  }
}, 100);

// on enter: fade the music in and hide the gate
enterBtn.addEventListener('click', function () {
  audio.volume = 0.0;
  var p = audio.play();
  if (p && p.catch) { p.catch(function () {}); }
  var step = 0.02;
  var iv = setInterval(function () {
    if (audio.volume < 0.6) { audio.volume = Math.min(0.6, audio.volume + step); }
    else { clearInterval(iv); }
  }, 100);
  gate.classList.add('hidden');
  setTimeout(function () { gate.remove(); }, 1000);
});
