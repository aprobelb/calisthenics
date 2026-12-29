function drawExercise(step, index) {
  const image = byId('pose');
  const caption = byId('picture');
  const link = byId('reference');
  caption.hidden = !step;
  if (!step) return;
  const exerciseIndex = cycleEnabled ? (data.active?.cycle.ids[index] ?? (charge(selectedDay)?machineDays[machineIndex(selectedWeek,selectedDay)][2][index]:0)) : pictureIndex(index, data.active?.version ?? (lightRequested ? 3 : 2));
  const picture = pictures[exerciseIndex];
  image.classList.toggle("machine",exerciseIndex>=23);
  image.alt = step[1] + ' — демонстрация движения';
  if (image.getAttribute('src') !== picture.url) image.src = picture.url;
  link.href = picture.source;
  link.textContent = picture.credit;
}
const byId = id => document.getElementById(id);
const form = byId('entry');
const reserveField = byId('reserve');
const maxButton = byId('plannedMax');
const reserveSteps = {12:'Пайк-отжимания',15:'Обратные скручивания',16:'Подтягивания'};
function tracksReserve(index, version) {
  if (version===4) {
    const ids=data.active.cycle.ids;
    return !isMachine(data.active) && index>=6 && ids.lastIndexOf(ids[index])===index;
  }
  return index === 16 || (version === 2 && (index === 12 || index === 15));
}
function validReserve(reserve, version, counts) {
  return reserve === undefined || (reserve && typeof reserve === 'object' && !Array.isArray(reserve)
    && Object.entries(reserve).every(([index,value]) => tracksReserve(Number(index),version)
      && String(Number(index)) === index && counts[index] > 0 && ['0','1','2','3+'].includes(value)));
}
let entryKey = null;

const field = byId('count');
const key = 'calisthenics.quest.v1';
const timed = {0:60, 5:10};
function pictureIndex(index, version) {
  if (version === 3) return lightPictures[index];
  if (version === 2 && index === 12) return 11;
  if (version === 2 && (index === 10 || index === 15)) return 12;
  return index < 6 ? index : 6 + (index - 6) % 5;
}

let data = {active:null, history:[], program:null};
function validProgram(plan) {
  return plan?.version === 2 && Array.isArray(plan.steps) && plan.steps.length === steps.length
    && plan.steps.every(step => Array.isArray(step) && step.length === 5
      && step.every(part => typeof part === 'string' && part.length > 0 && part.length <= 1000));
}
let publishedProgram = null;
function currentPlan() { return publishedProgram ?? (validProgram(data.program) ? data.program : data.cachedPlan ?? null); }
// Older clients stored both modes in active. Keep that slot for regular workouts.
function sessions(stored) {
  const legacyLight = stored?.active?.version === 3;
  return {
    cycleActive: stored?.cycleActive ?? null,
    active: legacyLight ? null : stored?.active ?? null,
    lightActive: legacyLight ? stored.active : stored?.lightActive ?? null
  };
}
const sessionSlot = cycleEnabled ? 'cycleActive' : lightRequested ? 'lightActive' : 'active';
function persist(state) {
  const stored = JSON.parse(localStorage.getItem(key));
  const progress = sessions(stored);
  progress[sessionSlot] = state.active;
  const history = new Map(state.history.map(item => [item.id,item]));
  for (const item of stored?.history ?? []) {
    if (item.date > (history.get(item.id)?.date ?? 0)) history.set(item.id,item);
  }
  state.history = [...history.values()].sort((a,b) => b.date-a.date);
  localStorage.setItem(key, JSON.stringify({...state,...progress}));
}
try {
  const stored = JSON.parse(localStorage.getItem(key));
  if (Array.isArray(stored?.history)) {
    data = {...stored, active:sessions(stored)[sessionSlot]};
    if (cycleEnabled && data.active?.index===sessionLength(data.active) &&
        (data.active.cycle.week!==selectedWeek || data.active.cycle.day!==selectedDay)) data.active=null;
  }
} catch { showStorageWarning(); }
function showStorageWarning() {
  byId('warning').hidden = false;
  byId('warning').textContent = 'Хранилище недоступно. В этом окне результаты сохраняются только до закрытия страницы.';
}
function save() {
  try { persist(data); }
  catch { showStorageWarning(); }
}
function cycleSeconds(session) {
  const step=session.plan[session.index];
  return step?.[4]==='сек.' ? targetLimit(step[2]) : 0;
}
function armStep(session, now) {
  delete session.pausedAt;
  gameKey=sideKey='';
  session.stepStart = now;
  session.rest = 0;
  const seconds = session.version === 4 ? cycleSeconds(session) : session.version === 3 ? ({0:120,3:90,5:30})[session.index] : timed[session.index];
  session.exerciseEnd = seconds ? now + seconds * 1000 : 0;
}
function restSeconds(index) {
  if (data.active?.version===4) return cycleRest(data.active,index);
  if (data.active?.version === 3) return index >= 5 && index < 9 ? 75 : 0;
  if (index < 5 || index >= steps.length - 1) return 0;
  if (index === 10 || index === 15) return 75;
  if (index === 16 || (index === 12 && data.active?.version === 2)) return 60;
  return 30;
}
function start() {
  mobility.open = false;
  resetMobility();
  chime(329.63, 392);
  const now = Date.now();
  data.active = {id:String(now) + '-' + Math.random().toString(36).slice(2), started:now, version:currentPlan()?.version ?? 1, plan:currentPlan()?.steps ?? null, index:0, counts:[], rest:0, exerciseEnd:0};
  if (cycleEnabled) Object.assign(data.active,buildCycle(selectedWeek,selectedDay));
  if (lightRequested) Object.assign(data.active,{version:3,plan:lightPlan});
  armStep(data.active, now);
  save();
  render();
}
function record(value, reserve = '') {
  const session = data.active;
  if (!session || session.rest || session.index >= sessionLength(session)) return;
  if(session.pausedAt)return;
  session.elapsed ??= [];
  session.elapsed[session.index] = secondsSince(session.stepStart);
  session.counts[session.index] = value;
  if (session.cycle) {
    session.cycle.kg[session.index] = value && !byId('kg').disabled ? Number(byId('kg').value) : null;
  }
  if (tracksReserve(session.index,session.version)) {
    session.reserve ??= {};
    if (value > 0 && ['0','1','2','3+'].includes(reserve)) session.reserve[session.index] = reserve;
    else delete session.reserve[session.index];
  }
  const seconds = restSeconds(session.index);
  session.plannedRests ??= [];
  session.plannedRests[session.index] = seconds;
  session.index++;
  if (session.index === sessionLength(session)) chime(261.63, 329.63, 392, 523.25);
  else if (value > 0) chime(392);
  const now = Date.now();
  if (session.index === sessionLength(session)) {
    data.history = data.history.filter(item => item.id !== session.id);
    data.history.unshift({cycle:session.cycle?structuredClone(session.cycle):undefined,id:session.id, date:now, version:session.version ?? 1, counts:[...session.counts], reserve:{...session.reserve}, stats:{
      started:session.started, plannedRests:session.plannedRests, elapsed:[...session.elapsed], rests:[...(session.rests ?? [])],
      targets:(session.plan ?? steps).map(step => step[2])
    }});
    byId('first').value = byId('second').value = '';
    session.exerciseEnd = 0;
  } else if (seconds) {
    session.restStart = now;
    session.rest = now + seconds * 1000;
    session.exerciseEnd = 0;
  } else {
    armStep(session, now);
  }
  save();
  render();
  if (session.index === sessionLength(session)) autoPublish();
}
function finishRest() {
  if (!data.active?.rest || data.active.pausedAt) return;
  const session = data.active;
  session.rests ??= [];
  session.rests[session.index - 1] = secondsSince(session.restStart);
  armStep(session, Date.now());
  save();
  render();
}
function goBack() {
  const session = data.active;
  if (!session?.index) return;
  session.index--;
  if (session.rests) session.rests.length = session.index;
  armStep(session, Date.now());
  save();
  render();
}
let soundedDeadline = 0;
function updateClock() {
  const session = data.active;
  const clock = byId('clock');
  const deadline = session?.rest || session?.exerciseEnd;
  clock.hidden = !deadline;
  if (!deadline) return;
  if(session.pausedAt){clock.textContent='Пауза · '+durationText(Math.max(0,Math.ceil((deadline-session.pausedAt)/1000)));return;}
  const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  if(isMachine(session) && !session.rest && guideTick(session,remaining))return;
  if (session.version===4 && !session.rest && [19,22].includes(session.cycle.ids[session.index]) && remaining<=30 && remaining>0) {
    if (session.sideSignal!==deadline) {
      session.sideSignal=deadline;
      chime(392);
    }
    clock.textContent=durationText(remaining)+' · смени сторону';
    return;
  }
  if (!remaining && soundedDeadline !== deadline) {
    soundedDeadline = deadline;
    if (Date.now() - deadline < 5000) {
      if (session.rest) chime(392, 523.25);
      else chime(523.25, 392);
    }
  }
  if (!remaining && session.rest) { finishRest(); return; }
  clock.textContent = remaining ? Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0') : 'Время вышло';
}
const dateFormat = new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'medium'});
function workoutType(item) {
  if(item?.version===3)return 'light';
  return item?.version===4 && charge(item.cycle.day) ? 'charge' : 'strength';
}
function updateHistory() {
  const first = byId('first');
  const second = byId('second');
  const previous = [first.value, second.value];
  for (const [index, select] of [first,second].entries()) {
    const options = data.history.map(item => new Option(cycleLabel(item)+(item.version === 3 ? 'Лёгкая · ' : '') + dateFormat.format(item.date), item.id));
    if (index) {
      const current = data.history.find(item => item.id === first.value);
      options.forEach((option,i) => {
        option.disabled = workoutType(data.history[i]) !== workoutType(current);
      });
    }
    if (index) options.unshift(new Option('Без сравнения', ''));
    select.replaceChildren(...options);
    select.value = data.history.some(item => item.id === previous[index])
      ? previous[index] : (data.history[index]?.id ?? '');
  }
  renderComparison();
}
const groups = [
  ['Подтягивания',[6,11,16],[6,11,16]],
  ['Отжимания',[7,12,17],[7,17]],
  ['Пайк-отжимания',[],[12]],
  ['Выпады (на ногу)',[8,13],[8,13]],
  ['Ягодичный мост',[9,14],[9,14]],
  ['Мёртвый жук (на сторону)',[10,15],[]],
  ['Обратные скручивания',[],[10,15]],
  ...[13,14,15,16,17,3,4].map(id=>[exerciseInfo(id)[0],[],[]]),
  ...machineMoves.map((row,i)=>[row[2]+' · с',[],[],i+23])
];
function slots(item, legacy, next) {
  if (item?.version===4) {
    const group=groups.findIndex(row=>row[1]===legacy);
    return workIndices(item,groups[group][3]??[6,7,11,8,9,10,12,13,14,15,16,17,3,4][group]);
  }
  if (item?.version === 3) return ({6:[6],7:[7],9:[8],10:[9]})[next[0]] ?? [];
  return item?.version === 2 ? next : legacy; }

function renderComparison() {
  const a = data.history.find(item => item.id === byId('first').value);
  const b = data.history.find(item => item.id === byId('second').value && workoutType(item)===workoutType(a));
  if (!b) byId('second').value = '';
  byId('selectors').hidden = !a;
  byId('historyHint').hidden = Boolean(a);
  byId('historyHint').textContent = 'Здесь появятся завершённые тренировки.';
  const host = byId('comparison');
  host.replaceChildren();
  showStats(a);
  if (!a) return;
  const table = document.createElement('table');
  const header = table.createTHead().insertRow();
  for (const label of b ? ['Упражнение','Первая','Вторая','Разница'] : ['Упражнение',isMachine(a)?'Секунды':'Повторы']) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    header.append(cell);
  }
  const body = table.createTBody();
  const total = (item, indices) => indices.reduce((sum, i) => sum + item.counts[i], 0);
  groups.forEach(([label, legacy, next]) => {
    const currentSlots = slots(a,legacy,next);
    const pastSlots = b ? slots(b,legacy,next) : [];
    if (!currentSlots.length && !pastSlots.length) return;
    const current = currentSlots.length ? total(a,currentSlots) : '—';
    const past = pastSlots.length ? total(b,pastSlots) : '—';
    const delta = current - past;
    const comparable = currentSlots.length && currentSlots.length === pastSlots.length &&
      currentSlots.every((slot,i)=>a.cycle?.kg[slot]===b.cycle?.kg[pastSlots[i]] ||
        (a.cycle?.kg[slot]==null && b.cycle?.kg[pastSlots[i]]==null));
    const values = b ? [label,current,past,comparable ? (delta > 0 ? '+' + delta : delta) : '—'] : [label,current];
    const row = body.insertRow();
    for (const value of values) row.insertCell().textContent = value;
  });
  for (const index of (a.version===4 || b?.version===4 ? [] : [16,12,15])) {
    const current = a.reserve?.[index];
    const past = b?.reserve?.[index];
    if (current === undefined && past === undefined) continue;
    const label = reserveSteps[index] + ' · запас';
    const values = b ? [label,current ?? '—',past ?? '—','—'] : [label,current];
    const row = body.insertRow();
    for (const value of values) row.insertCell().textContent = value;
  }
  host.append(table);
  if (a.extraPullups) {
    const note = document.createElement('p');
    note.textContent = 'Подтягивания после тренировки — ' + a.extraPullups + '. Всего за занятие — ' + (a.extraPullups + total(a,slots(a,[6,11,16],[6,11,16]))) + '.';
    host.append(note);
  }
}
function render(focus = true) {
  const session = data.active;
  const index = session?.index ?? 0;
  const version = session ? (session.version ?? 1) : (currentPlan()?.version ?? 1);
  const light = session ? version === 3 : lightRequested;
  calendar(session);
  const plan = cycleEnabled ? (session?.plan ?? buildCycle(selectedWeek,selectedDay).plan) : light ? lightPlan : version === 2 ? (session?.plan ?? currentPlan()?.steps ?? steps) : steps;
  const step = plan[index];
  const resting = Boolean(session?.rest);
  const finished = !step;
  byId('progress').max = plan.length;
  byId('progress').value = index;
  byId('progressText').textContent = 'Пройдено ' + index + ' из ' + plan.length;
  byId('phase').textContent = step ? step[0] : '';
  byId('exercise').textContent = resting ? 'Перерыв' : (step?.[1] ?? 'Тренировка завершена');
  byId('plan').replaceChildren(...plan.map(([phase,name,target],i) => {
    const item = document.createElement('li');
    if (phase !== plan[i-1]?.[0]) item.dataset.phase = phase;
    item.className = i < index ? 'done' : i === index ? 'current' : '';
    const score = document.createElement('b');
    score.textContent = i < index ? session.counts[i] + ' ✓' : target.split(' ')[0];
    score.title = target;
    item.append(score,name);
    return item;
  }));
  const target = step ? step[2] : 'Результат сохранён в истории';
  byId('target').textContent = resting ? 'Дальше · ' + step[1] + ' · ' + target : target;
  byId('technique').textContent = step?.[3] ?? 'Выбери тренировки в истории, чтобы сравнить повторения.';
  byId('start').hidden = Boolean(session) && !finished;
  byId('start').textContent = finished ? 'Новая тренировка' : 'Начать тренировку';
  byId('back').hidden = !session || index === 0;
  byId('rest').hidden = !resting;
  form.hidden = !session || resting || finished;
  cycleEntry(session,index,session && entryKey!==session.id+'/'+index);
  if (!form.hidden) {
    const currentEntry = session.id + '/' + index;
    if (entryKey !== currentEntry) {
      field.value = session.counts[index] ?? '';
      reserveField.value = session.reserve?.[index] ?? '';
      entryKey = currentEntry;
    }
    byId('reserveLabel').hidden = !tracksReserve(index,version);
    const targetCount = target.match(/^(\d{1,4})(?:\s*[–—-]\s*(\d{1,4}))?(?=\s|$)/);
    const max = targetCount?.[2] ?? targetCount?.[1];
    maxButton.hidden = !max;
    maxButton.value = max ?? '';
    field.placeholder = max ? '↵ ' + max : '';
    maxButton.textContent = max ? 'Макс. по плану · ' + max : '';
    byId('label').textContent = 'Сколько сделал (' + step[4] + ')';
    if (focus && matchMedia('(pointer:fine)').matches) { field.focus(); field.select(); }
  } else {
    entryKey = null;
    if (focus && finished) byId('history').querySelector('summary').focus({preventScroll:true});
  }
  if (focus && matchMedia('(max-width:760px)').matches) {
    document.querySelector('.panel').scrollIntoView({block:'start'});
  }
  updateCoach();
  if (!cycleEnabled) showPrevious(index,version);
  showReserve();
  byId('lightInfo').hidden = !light || finished;
  mobility.hidden = Boolean(session && !finished && location.hash !== '#mobility');
  if (mobility.hidden && mobility.open) {
    resetMobility();
    mobility.open = false;
  }
  byId('switchMode').hidden = false;
  byId('switchMode').href = lightRequested ? './' : '?light';
  byId('switchMode').textContent = lightRequested ? 'Обычная тренировка' : 'Лёгкая тренировка';
  byId('stopLight').hidden = !session || !light || finished;
  if (light) {
    byId('previous').textContent = '';
    byId('coach').hidden = true;
    if (!session || finished) byId('start').textContent = lightRequested ? 'Начать лёгкую тренировку' : 'Начать обычную тренировку';
  }
  if (cycleEnabled) {
    byId('stopLight').hidden=!session || finished;
    if (finished) byId('start').textContent='Повторить занятие';
  }
  guideControls(session,cycleEnabled && !finished && (session?isMachine(session):charge(selectedDay)));
  if(session?.pausedAt){form.hidden=true;byId('rest').hidden=true;}
  drawExercise(step, index);
  updateHistory();
  if (finished) {
    byId('history').open = true;
    if (!githubToken()) byId('autoSettings').open = true;
  }
  updatePublishButton();
  updateClock();
  if (focus && session?.rest) byId('clock').focus({preventScroll:true});
}
field.addEventListener('input',updateCoach);
document.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing || event.defaultPrevented) return;
  if (event.repeat && (form.contains(event.target) || event.target === byId('skipRest') || event.target === byId('start'))) {
    event.preventDefault();
    return;
  }
  if (form.hidden || event.target !== field || field.value !== '' || maxButton.hidden) return;
  event.preventDefault();
  field.value = maxButton.value;
  form.requestSubmit();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  if (form.checkValidity()) record(Number(field.value), reserveField.value);
});
maxButton.addEventListener('click', () => {
  field.value = maxButton.value;
  updateCoach();
  field.focus();
  field.select();
});
byId('stopLight').onclick = () => {
  if (data.active?.version===4 && !confirm('Остановить занятие и сбросить введённые подходы?')) return;
  if (![3,4].includes(data.active?.version)) return;
  data.active = null;
  save();
  render(false);
};
byId('start').addEventListener('click', start);
byId('back').addEventListener('click', goBack);
byId('skipRest').addEventListener('click', finishRest);
byId('first').addEventListener('change', updateHistory);
byId('second').addEventListener('change', renderComparison);

setInterval(updateClock, 200);


function exportHistory() {
  const blob = new Blob([JSON.stringify({program:currentPlan(),history:data.history},null,2)],{type:'application/json'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'calisthenics-backup.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}

byId('exportHistory').addEventListener('click',exportHistory);
byId('importHistory').addEventListener('click', () => byId('historyFile').click());
byId('historyFile').addEventListener('change', async event => {
  const input = event.currentTarget;
  const file = input.files[0];
  if (!file) return;
  const status = byId('historyStatus');
  try {
    const imported = JSON.parse(await file.text());
    const plan = validProgram(imported) ? imported : imported?.program;
    const incoming = Array.isArray(imported) ? imported : (imported?.history ?? (validProgram(plan) ? [] : null));
    if (plan && !validProgram(plan)) throw new Error('Invalid plan');
    if (plan && data.active && data.active.index < sessionLength(data.active)) {
      status.textContent = 'Заверши текущую тренировку перед загрузкой новой программы.';
      return;
    }
    if (!Array.isArray(incoming) || !incoming.every(item => item
      && typeof item.id === 'string' && item.id.length > 0
      && Number.isSafeInteger(item.date) && item.date > 0 && item.date < 8640000000000000
      && [1,2,3,4].includes(item.version ?? 1)
      && validCycle(item) && Array.isArray(item.counts) && item.counts.length === sessionLength(item)
      && item.counts.every(count => Number.isInteger(count) && count >= 0 && count <= 9999)
      && validExtra(item.extraPullups) && validStats(item.stats,item.version,item.counts.length)
      && (item.version===4 || validReserve(item.reserve,item.version,item.counts)))) {
      throw new Error('Invalid workout history');
    }
    const merged = new Map(data.history.map(item => [item.id,item]));
    for (const {id,date,version,counts,reserve,stats,extraPullups,cycle} of incoming) {
      const current = merged.get(id);
      if (!current || date > current.date) merged.set(id,{id,date,version:version ?? 1,counts,reserve,stats,extraPullups,cycle});
    }
    const history = [...merged.values()].sort((a,b) => b.date-a.date);
    const next = {...data,history,program:plan ?? data.program ?? null};
    persist(next);
    data = next;
    status.textContent = (plan ? 'Программа загружена. ' : '') + 'Тренировок в истории: ' + history.length;
    render(false);
  } catch {
    status.textContent = 'Файл не удалось загрузить. Выбери JSON с программой или историей.';
  } finally {
    input.value = '';
  }
});

const githubRepo = 'https://github.com/aprobelb/calisthenics';
let publishedIds = new Map();
function pendingResults() {
  return data.history.filter(item => item.date > (publishedIds.get(item.id) ?? 0));
}
function updateSyncPanel() {
  const pending = pendingResults();
  const token = githubToken();
  const latest = pending[0];
  const panel = byId('syncPanel');
  byId('connect').textContent = !token ? 'GitHub · подключить' :
    !loadedPublishedHistory ? 'GitHub · проверка' : latest ? 'GitHub · в очереди '+pending.length : 'GitHub · синхронизировано';
  if(data.active && data.active.index===sessionLength(data.active)){
    const synced = publishedIds.get(data.active.id)>=data.history.find(item=>item.id===data.active.id)?.date;
    byId('target').textContent = synced ? 'Записано на GitHub' :
      token ? 'На устройстве · ждём GitHub' : 'На устройстве · подключи GitHub для отправки';
  }
  panel.hidden = !latest || (!loadedPublishedHistory && !byId('historyStatus').textContent);
  if (panel.hidden) return;
  const waiting = pending.some(item => submitted.get(item.id) >= item.date);
  const status = !loadedPublishedHistory ? 'Нет связи с историей GitHub.' :
    waiting ? 'Отправлено, ждём подтверждения GitHub.' :
    !token ? 'Автосохранение в этом браузере выключено.' :
    publishing ? 'Отправляем на GitHub…' : 'Запись на GitHub пока не подтверждена.';
  byId('syncMessage').textContent = dateFormat.format(latest.date) + ' · ' + status;
  byId('syncNow').disabled = publishing;
  byId('syncNow').textContent = !loadedPublishedHistory || waiting ? 'Проверить GitHub' :
    token ? 'Повторить отправку' : 'Отправить через GitHub';
  byId('copyPending').textContent = loadedPublishedHistory ? 'Скопировать результат' : 'Скопировать последний результат';
}
byId('copyPending').onclick = async () => {
  const item = pendingResults()[0];
  if (!item) return;
  try {
    await navigator.clipboard.writeText(JSON.stringify(item));
    byId('copyStatus').textContent = 'Результат скопирован. Вставь его в чат.';
  } catch {
    byId('copyStatus').textContent = 'Копирование недоступно. Скачай резервную копию в истории.';
    byId('history').open = true;
  }
};
byId('syncSettings').onclick = () => {
  byId('history').open = byId('autoSettings').open = true;
  byId('autoSettings').scrollIntoView();
  byId('syncDetail').textContent=byId('autoStatus').textContent;
};
byId('syncNow').onclick = () => {
  syncDenied=false;
  if (githubToken() || !loadedPublishedHistory) loadPublishedWorkout();
  else publishWorkout();
};
function updatePublishButton() {
  updateSyncPanel();
  byId('publish').disabled = !data.history.some(item => item.date > (publishedIds.get(item.id) ?? 0));
}
async function loadPublishedWorkout() {
  if (!['https:','http:'].includes(location.protocol)) return;
  try {
    const [plan,history] = await Promise.all(['program','history'].map(async name => {
      try {
        const response = await fetch('https://raw.githubusercontent.com/aprobelb/calisthenics/main/data/' + name + '.json',{
          cache:'no-store',
          signal:AbortSignal.timeout(6000)
        });
        if (response.ok) return await response.json();
      } catch {
        // GitHub Pages also serves the latest deployed snapshot.
      }
      const snapshot = await fetch('data/' + name + '.json',{cache:'no-store',signal:AbortSignal.timeout(5000)});
      if (!snapshot.ok) throw Error('GitHub data unavailable');
      return snapshot.json();
    }));
    if (!validProgram(plan) || !Array.isArray(history)) throw Error('Invalid GitHub data');
    byId('historyStatus').textContent = '';
    publishedProgram = plan;
    data.cachedPlan = plan;
    publishedIds = new Map(history.map(item => [item.id,item.date]));
    loadedPublishedHistory = true;
    const merged = new Map(history.map(item => [item.id,item]));
    for (const item of data.history) {
      if (!merged.has(item.id) || item.date > merged.get(item.id).date) merged.set(item.id,item);
    }
    data.history = [...merged.values()].sort((a,b) => b.date-a.date);
    save();
    render(false);
    updatePublishButton();
    autoPublish();
  } catch {
    byId('historyStatus').textContent = 'Данные GitHub сейчас недоступны. Можно продолжить с локальной копией.';
    updateSyncPanel();
    if (githubToken() && !loadedPublishedHistory) autoStatus('Токен подключён. Не удалось прочитать историю из GitHub.');
  }
}
function issueFields(item) {
  const {id,date,version,counts,reserve,stats,extraPullups,cycle} = item;
  const fence = String.fromCharCode(96).repeat(3);
  return {
    title:'Тренировка · ' + dateFormat.format(date),
    body:'<!-- calisthenics-workout -->\n' + fence + 'json\n' + JSON.stringify({id,date,version,counts,reserve,stats,extraPullups,cycle}) + '\n' + fence
  };
}
function publishWorkout() {
  const item = data.history.find(record => record.date > (publishedIds.get(record.id) ?? 0));
  if (!item) return;
  const issue = new URL(githubRepo + '/issues/new');
  issue.search = new URLSearchParams(issueFields(item));
  window.open(issue,'_blank','noopener');
}

const tokenKey = 'calisthenics.github.token.v1';
const submissionKey = 'calisthenics.github.submissions.v1';
const api = 'https://api.github.com';
let publishing = false;
let syncDenied = false;
let loadedPublishedHistory = false;
let submitted = new Map();
try {
  submitted = new Map(JSON.parse(localStorage.getItem(submissionKey) ?? '[]'));
} catch {
  // A fresh tab can still use the published history.
}
function githubToken() {
  try { return localStorage.getItem(tokenKey); }
  catch { return null; }
}
function githubRequest(path, token, options = {}) {
  return fetch(api + path,{
    ...options,
    headers:{
      Accept:'application/vnd.github+json',
      Authorization:'Bearer ' + token,
      'Content-Type':'application/json',
      'X-GitHub-Api-Version':'2022-11-28'
    },
    signal:AbortSignal.timeout(12000)
  });
}
function autoStatus(text) {
  byId('autoStatus').textContent = byId('syncDetail').textContent = text;
  byId('connect').textContent=githubToken() ? 'GitHub · подключён' : 'GitHub · подключить';
}
async function autoPublish() {
  if (!githubToken()) return;
  if (navigator.locks) return navigator.locks.request('calisthenics-publish',sendPending);
  return sendPending();
}
async function sendPending() {
  try {
    const saved=JSON.parse(localStorage.getItem(submissionKey) ?? '[]');
    for(const [id,date] of saved) submitted.set(id,Math.max(date,submitted.get(id)??0));
  } catch {}

  const token = githubToken();
  if (!token || publishing || syncDenied) return;
  if (!loadedPublishedHistory) {
    autoStatus('Токен подключён. Не удалось прочитать историю из GitHub.');
    return;
  }
  for (const [id,date] of submitted) {
    if ((publishedIds.get(id) ?? 0) >= date) submitted.delete(id);
  }
  const pending = pendingResults();
  if (!pending.length) {
    autoStatus('Автосохранение включено. История на GitHub актуальна.');
    return;
  }
  if (pending.some(item => submitted.get(item.id) >= item.date)) {
    autoStatus('Результат отправлен. GitHub обновляет историю.');
    return;
  }
  publishing = true;
  updateSyncPanel();
  try {
    const item = pending.at(-1);
    const response = await githubRequest('/repos/aprobelb/calisthenics/issues',token,{
      method:'POST',
      body:JSON.stringify(issueFields(item))
    });
    if (!response.ok) throw new Error(String(response.status));
    submitted.set(item.id,item.date);
    localStorage.setItem(submissionKey,JSON.stringify([...submitted]));
    autoStatus('Результат отправлен. GitHub обновляет историю.');
    setTimeout(loadPublishedWorkout,12000);
  } catch (error) {
    const denied = ['401','403','404'].includes(error.message);
    syncDenied = denied;
    autoStatus(denied
      ? 'GitHub не принял токен. Проверь доступ к calisthenics и разрешение Issues.'
      : 'Отправить результат пока не удалось. Он сохранён в этом браузере.');
    byId('autoSettings').open = true;
  } finally {
    publishing = false;
    updateSyncPanel();
  }
}
async function enableAutosave(importedToken) {
  const field = byId('githubToken');
  const token = typeof importedToken==='string' ? importedToken : field.value.replace(/\s/g,'');
  const button = byId('enableAuto');
  if (button.disabled) return;
  if (!/^github_pat_[A-Za-z0-9_]+$/.test(token)) {
    autoStatus('Нужен fine-grained token. Он начинается с github_pat_.');
    return;
  }
  button.disabled = true;
  autoStatus('Проверяю токен и доступ к репозиторию…');
  try {
    const response = await githubRequest('/user',token);
    if (!response.ok) {
      autoStatus(response.status === 401
        ? 'GitHub отклонил токен (401). Проверь, что он скопирован полностью и срок действия не истёк.'
        : 'GitHub отклонил проверку аккаунта (HTTP ' + response.status + ').');
      return;
    }
    const user = await response.json();
    if (user.login.toLowerCase() !== 'aprobelb') {
      autoStatus('Токен принадлежит аккаунту ' + user.login + '. Нужен токен от aprobelb.');
      return;
    }
    // A request without the required title can validate access without creating an issue.
    const issueAccess = await githubRequest('/repos/aprobelb/calisthenics/issues',token,{
      method:'POST',
      body:'{}'
    });
    const issueCheck = await issueAccess.json();
    const missingTitle = issueAccess.status === 422 && (
      issueCheck.message?.includes("title") ||
      issueCheck.errors?.some?.(error => error.field === 'title')
    );
    if (!missingTitle) {
      autoStatus('Проверка записи не прошла (HTTP ' + issueAccess.status +
        '). В настройках токена выбери aprobelb/calisthenics и Issues → Read and write.');
      return;
    }
    try {
      localStorage.setItem(tokenKey,token);
    } catch {
      autoStatus('Браузер заблокировал сохранение токена. Открой сайт в обычной вкладке.');
      return;
    }
    field.value = '';
    syncDenied = false;
    autoStatus('Автосохранение включено в этом браузере.');
    await loadPublishedWorkout();
  } catch {
    autoStatus('Браузер не смог связаться с api.github.com. Попробуй включить автосохранение в обычной вкладке.');
  } finally {
    button.disabled = false;
  }
}
byId('enableAuto').addEventListener('click',enableAutosave);
byId('githubToken').addEventListener('keydown',event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    enableAutosave();
  }
});
byId('enableAuto').disabled = false;
byId('disableAuto').addEventListener('click',() => {
  localStorage.removeItem(tokenKey);
  updateSyncPanel();
  autoStatus('Автосохранение выключено.');
});
byId('publish').addEventListener('click',publishWorkout);
autoStatus(githubToken() ? 'Автосохранение включено в этом браузере.' : 'Автосохранение выключено в этом браузере. Включи его в настройках истории.');
initGuide();
initCalendar();
installStats();
render(false);
if(location.hash==='#sync') byId('syncSettings').click();
byId('start').disabled = !currentPlan() && /^https?:$/.test(location.protocol);
loadPublishedWorkout().finally(() => { byId('start').disabled = false; });
window.addEventListener('focus',loadPublishedWorkout);
window.addEventListener('online',loadPublishedWorkout);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && pendingResults().length) loadPublishedWorkout();
});
setInterval(() => {
  if (githubToken() && pendingResults().length && !syncDenied && document.visibilityState === 'visible') loadPublishedWorkout();
},30000);
