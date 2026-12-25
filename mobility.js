const mobilitySteps = [
  ['Короткие шаги у опоры', 'Держись за спинку устойчивого стула. Сделай небольшой шаг вперёд с пятки, вернись назад с носка. Переноси вес плавно, меняй ногу каждые два шага.', '№ 34 · Стопа—колено—таз 1 · 15:43'],
  ['Голеностоп у стены', 'На видео показан ход колена. Твой вариант — стоя, без резинки. Ладони на стене, одна нога чуть впереди. Веди переднее колено в сторону второго пальца стопы и возвращай обратно. Пятка на полу. Амплитуда небольшая. По 30 секунд на сторону.', '№ 36 · Стопа—колено—таз 3 · 11:13'],
  ['Грудной отдел сидя', 'Повтори движение корпуса, сидя на стуле вместо пола. На выдохе потянись руками вперёд, слегка округляя верх спины. На вдохе верни ладони к плечам и мягко отведи локти назад. Смотри прямо.', '№ 28 · Йога-зарядка 1 · 04:46'],
  ['Восьмёрка тазом', 'Встань, стопы на ширине плеч. Мягко рисуй тазом небольшую горизонтальную восьмёрку. Держи стопы на полу. При необходимости придерживайся за опору.', '№ 36 · Стопа—колено—таз 3 · 05:58'],
  ['Движение лопатки лёжа', 'Ляг на спину. Вытяни одну руку к потолку и плавно тянись пальцами вверх, чуть отрывая лопатку. Опусти лопатку. Локоть прямой, шея расслаблена. По 30 секунд на руку.', '№ 04 · Здоровая осанка · 31:17'],
  ['Расслабление лёжа', 'На видео показана поза отдыха. Останься на спине. Отметь, как плечи и лопатки касаются пола. Отпусти напряжение, дыши спокойно. Затем повернись на бок и медленно встань.', '№ 17 · Вечерняя онлайн-разрядка · 06:37']
];

const mobility = document.getElementById('mobility');
const mobilityButton = document.getElementById('mobilityNext');
const mobilityClock = document.getElementById('mobilityClock');
const pauseButton = document.getElementById('mobilityPause');
let interval;
let pausedAt = 0;
let deadline = 0;
pauseButton.onclick = () => {
  if (pausedAt) {
    deadline += Date.now() - pausedAt;
    pausedAt = 0;
    pauseButton.textContent = 'Пауза';
  } else {
    pausedAt = Date.now();
    pauseButton.textContent = 'Продолжить';
  }
};
let position = 0;
let lengthMinutes = 0;

function resetMobility() {
  clearInterval(interval);
  lengthMinutes = 0;
  position = 0;
  document.getElementById('mobilityMenu').hidden = false;
  document.getElementById('mobilityCard').hidden = true;
}

function advanceMobility() {
  clearInterval(interval);
  const title = document.getElementById('mobilityTitle');
  const full = lengthMinutes === 18;
  const routine = full ? recovery : mobilitySteps.slice(0,lengthMinutes);
  if (position === routine.length) {
    const complete = lengthMinutes === 3 ? 'Теперь можно перейти к основной разминке.' : 'Комплекс завершён.';
    resetMobility();
    document.getElementById('mobilityResult').textContent = complete;
    return;
  }
  const [name, instruction, source, clip, side] = routine[position];
  const imageIndex = full ? clip : position;
  const change = full ? side : [1,4].includes(position);
  const demo = document.getElementById('mobilityDemo');
  demo.hidden = imageIndex == null;
  if (!demo.hidden) {
    demo.alt = name;
    demo.src = 'assets/mobility-' + imageIndex + '.gif';
  }
  position++;
  title.textContent = position + ' / ' + routine.length + ' · ' + name;
  document.getElementById('mobilityText').textContent = instruction;
  document.getElementById('mobilitySource').textContent = 'ChargeMachine · ' + source;
  mobilityButton.textContent = position === routine.length ? 'Закончить' : 'Дальше';
  const duration = full ? 90 : 60;
  deadline = Date.now() + duration * 1000;
  pausedAt = 0;
  pauseButton.hidden = false;
  pauseButton.textContent = 'Пауза';
  let changed = false;
  function tick() {
    if (pausedAt) return;
    const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    mobilityClock.textContent = durationText(seconds);
    if (!seconds) {
      clearInterval(interval);
      chime(392, 523.25);
      if (full) return advanceMobility();
      pauseButton.hidden = true;
      mobilityClock.textContent = 'Время вышло';
    } else if (seconds <= duration / 2 && change) {
      if (!changed) chime(392);
      changed = true;
      mobilityClock.textContent += ' · ' + (typeof change === 'string' ? change : 'Другая сторона');
    }
  }
  interval = setInterval(tick, 250);
  tick();
}
for (const button of mobility.querySelectorAll('[data-minutes]')) {
  button.onclick = () => {
    lengthMinutes = Number(button.dataset.minutes);
    document.getElementById('mobilityMenu').hidden = true;
    document.getElementById('mobilityCard').hidden = false;
    document.getElementById('mobilityResult').textContent = '';
    advanceMobility();
  };
}
mobilityButton.onclick = advanceMobility;
document.getElementById('mobilityStop').onclick = resetMobility;
mobility.ontoggle = () => {
  if (!mobility.open) resetMobility();
};
if (location.hash === '#mobility') mobility.open = true;
document.addEventListener('submit', () => {
  mobility.open = false;
  resetMobility();
});
