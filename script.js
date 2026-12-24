// grab the stuff
var audio = document.getElementById('bgm');
var gate = document.getElementById('gate');
var enterBtn = document.getElementById('enterBtn');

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
