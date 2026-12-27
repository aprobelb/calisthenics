const music = document.getElementById('music');
const musicButton = document.getElementById('musicButton');
const musicLevel = document.getElementById('musicLevel');
const musicKey = 'calisthenics.music.volume';
let restoreVolume;
try { musicLevel.value = localStorage.getItem(musicKey) ?? 25; } catch {}

function applyMusicLevel() {
  music.volume = Number(musicLevel.value) / 100;
}
applyMusicLevel();
musicLevel.oninput = () => {
  applyMusicLevel();
  try { localStorage.setItem(musicKey, musicLevel.value); } catch {}
};
function showMusicState() {
  musicButton.textContent = music.paused ? '▶ Музыка' : 'Ⅱ Пауза';
  musicButton.setAttribute('aria-pressed', String(!music.paused));
}
music.onplaying = music.onpause = showMusicState;
musicButton.onclick = async () => {
  if (!music.paused) return music.pause();
  try {
    await music.play();
  } catch {
    musicButton.textContent = 'Повторить запуск';
  }
};

const chime = (() => {
  const slider = document.getElementById('volume');
  const toggle = document.getElementById('sound');
  const key = 'calisthenics.volume';
  let context;
  let previous = 35;
  try {
    slider.value = localStorage.getItem(key) ?? previous;
  } catch {}
  function update() {
    const level = Number(slider.value);
    if (level) previous = level;
    toggle.textContent = level ? 'Сигналы ' + level + '%' : 'Сигналы выкл.';
    toggle.setAttribute('aria-pressed', String(level > 0));
    if (!level && context) {
      context.close().catch(() => {});
      context = null;
    }
  }
  function unlock() {
    if (!Number(slider.value)) return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch {
      toggle.textContent = 'Звук недоступен';
    }
  }
  // Rounded attack and overlapping decays give each note a soft bell tone.
  function play(...notes) {
    if (!context || !Number(slider.value)) return;
    try {
      if (!music.paused) {
        clearTimeout(restoreVolume);
        music.volume = Number(musicLevel.value) / 400;
        restoreVolume = setTimeout(applyMusicLevel, 1100);
      }
      const start = context.currentTime;
      notes.forEach((frequency, index) => {
        const time = start + index * 0.145;
        const tone = context.createOscillator();
        const envelope = context.createGain();
        tone.frequency.value = frequency;
        envelope.gain.setValueAtTime(0, time);
        envelope.gain.linearRampToValueAtTime(Number(slider.value) * 0.0016, time + 0.02);
        envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.93);
        tone.connect(envelope).connect(context.destination);
        tone.start(time);
        tone.stop(time + 0.95);
      });
    } catch { /* Audio is optional during a workout. */ }
  }
  function preview() {
    update();
    try { localStorage.setItem(key, slider.value); } catch {}
    unlock();
    play(392, 523.25);
  }
  toggle.onclick = () => {
    slider.value = Number(slider.value) ? 0 : previous;
    preview();
  };
  slider.oninput = update;
  slider.onchange = preview;
  document.addEventListener('click', unlock, true);
  document.addEventListener('keydown', unlock, true);
  update();
  return play;
})();
