const mobilitySteps = [
  ['Короткие шаги у опоры', 'Держись за спинку устойчивого стула. Сделай небольшой шаг вперёд с пятки, вернись назад с носка. Переноси вес плавно, меняй ногу каждые два шага.', '№ 34 · Стопа—колено—таз 1 · 15:14'],
  ['Голеностоп у стены', 'Ладони на стене, одна нога чуть впереди. Веди переднее колено в сторону второго пальца стопы и возвращай обратно. Пятка на полу. Двигайся без резинки, совсем неглубоко. По 30 секунд на сторону.', '№ 36 · Стопа—колено—таз 3 · 10:11'],
  ['Грудной отдел сидя', 'Сядь на стул. На выдохе потянись руками вперёд, слегка округляя верх спины. На вдохе верни ладони к плечам и мягко отведи локти назад. Смотри прямо.', '№ 28 · Йога-зарядка 1 · 04:44'],
  ['Восьмёрка тазом', 'Встань, стопы на ширине плеч. Мягко рисуй тазом небольшую горизонтальную восьмёрку. Держи стопы на полу. При необходимости придерживайся за опору.', '№ 36 · Стопа—колено—таз 3 · 05:43'],
  ['Движение лопатки лёжа', 'Ляг на спину. Вытяни одну руку к потолку и плавно тянись пальцами вверх, чуть отрывая лопатку. Опусти лопатку. Локоть прямой, шея расслаблена. По 30 секунд на руку.', '№ 04 · Здоровая осанка · 30:42'],
  ['Расслабление лёжа', 'Останься на спине. Отметь, как плечи и лопатки касаются пола. Отпусти напряжение, дыши спокойно. Затем повернись на бок и медленно встань.', '№ 17 · Вечерняя онлайн-разрядка · 06:35']
];

const mobility = document.getElementById('mobility');
const mobilityButton = document.getElementById('mobilityNext');
const mobilityClock = document.getElementById('mobilityClock');
let interval;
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
  if (position === lengthMinutes) {
    const complete = lengthMinutes === 3 ? 'Теперь можно перейти к основной разминке.' : 'Комплекс завершён.';
    resetMobility();
    document.getElementById('mobilityResult').textContent = complete;
    return;
  }
  const [name, instruction, source] = mobilitySteps[position++];
  title.textContent = position + ' / ' + lengthMinutes + ' · ' + name;
  document.getElementById('mobilityText').textContent = instruction;
  document.getElementById('mobilitySource').textContent = 'ChargeMachine · ' + source;
  mobilityButton.textContent = position === lengthMinutes ? 'Закончить' : 'Дальше';
  const end = Date.now() + 60000;
  let changed = false;
  function tick() {
    const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    mobilityClock.textContent = durationText(seconds);
    if (!seconds) {
      clearInterval(interval);
      chime(392, 523.25);
      mobilityClock.textContent = 'Время вышло';
    } else if (seconds <= 30 && [2,5].includes(position)) {
      if (!changed) chime(392);
      changed = true;
      mobilityClock.textContent += ' · Другая сторона';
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
