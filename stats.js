function validExtra(value) {
  return value === undefined || (Number.isInteger(value) && value >= 0 && value <= 9999);
}
function validCycle(item) {
  if (item.version!==4) return item.cycle===undefined;
  const c=item.cycle;
  if(!c || Object.keys(c).sort().join()!=='day,ids,kg,week' ||
     !Number.isInteger(c.week) || c.week<1 || c.week>12 ||
     !Number.isInteger(c.day) || c.day<0 || c.day>4 ||
     !Array.isArray(c.ids) || !Array.isArray(c.kg) || !Array.isArray(item.counts) ||
     c.ids.length<7 || c.ids.length>40 || c.ids.length!==item.counts.length ||
     c.kg.length!==c.ids.length || !item.stats) return false;
  return c.ids.every((id,i)=>Number.isInteger(id) && id>=0 && id<=64 &&
    ([13,14,15,16].includes(id) && item.counts[i]>0 ?
      Number.isFinite(c.kg[i]) && c.kg[i]>=0 && c.kg[i]<=100 : c.kg[i]===null)) &&
    Object.entries(item.reserve??{}).every(([i,r])=>Number(i)>=6 &&
      String(c.ids.lastIndexOf(c.ids[i]))===i && item.counts[i]>0 && ['0','1','2','3+'].includes(r));
}
function validStats(stats, version, length) {
  const size = version===4 ? length : version === 3 ? 10 : 18;
  if (stats === undefined) return true;
  const duration = (n) => n === null || (Number.isSafeInteger(n) && n >= 0);
  return (
    stats &&
    Object.keys(stats).sort().join() === 'elapsed,plannedRests,rests,started,targets' &&
    Array.isArray(stats.plannedRests) &&
    stats.plannedRests.length === size &&
    stats.plannedRests.every(duration) &&
    Number.isSafeInteger(stats.started) &&
    stats.started > 0 &&
    Array.isArray(stats.elapsed) &&
    stats.elapsed.length === size &&
    stats.elapsed.every(duration) &&
    Array.isArray(stats.rests) &&
    stats.rests.length < size &&
    stats.rests.every(duration) &&
    Array.isArray(stats.targets) &&
    stats.targets.length === size &&
    stats.targets.every((t) => typeof t === 'string' && t.length <= 1000)
  );
}
if (typeof module !== 'undefined') module.exports = { validStats, validExtra, validCycle };

function secondsSince(start) {
  return start ? Math.max(0, Math.round((Date.now() - start) / 1000)) : null;
}
function durationText(value) {
  if (value == null) return '—';
  return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0');
}
function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function installStats() {
  byId('openHistory').onclick = () => {
    byId('history').open = true;
  };
  byId('filters').append(byId('selectors'), byId('comparison'));
  byId('movement').replaceChildren(...groups.map(([name], i) => new Option(name, i)));
  byId('chartType').onchange = drawChart;
  byId('movement').onchange = drawChart;
  reserveField.hidden = true;
  for (const option of Array.from(reserveField.options).slice(1)) {
    const button = element('button', option.value);
    button.type = 'button';
    button.onclick = () => {
      reserveField.value = reserveField.value === option.value ? '' : option.value;
      showReserve();
      field.focus();
    };
    byId('choices').append(button);
  }
  if (matchMedia('(max-width: 760px)').matches) byId('route').open = false;
}
function showReserve() {
  byId('choices').hidden = byId('reserveLabel').hidden;
  for (const button of byId('choices').children) {
    button.setAttribute('aria-pressed', String(button.textContent === reserveField.value));
  }
}
function showPrevious(index, version) {
  const previous = data.history.find(
    (item) =>
      item.version !== 4 && item.version !== 3 && item.id !== data.active?.id && pictureIndex(index, item.version) === pictureIndex(index, version),
  );
  byId('previous').textContent =
    previous && index >= 6 && index < steps.length
      ? `В прошлый раз в этом подходе · ${previous.counts[index]}`
      : '';
}
function drawChart() {
  const [, legacy, next] = groups[byId('movement').value];
  const series = [];
  for (const item of data.history) {
    if (item.version === 3 || (item.version===4 && charge(item.cycle.day) !== (byId('chartType').value==='charge'))) continue;
    if(item.version!==4 && byId('chartType').value==='charge') continue;
    const values = slots(item, legacy, next).map((i) => item.counts[i]);
    if (values.length) series.push({ loads:slots(item,legacy,next).map(i=>item.cycle?.kg[i]).filter(n=>n!=null), date: item.date, values, total: values.reduce((a, b) => a + b, 0) });
  }
  const peak = Math.max(1, ...series.map((s) => s.total));
  byId('best').textContent =
    `Лучший подход за всё время · ${Math.max(0, ...series.flatMap((s) => s.values))}`;
  const chart = byId('chart');
  chart.replaceChildren();
  for (const { date, values, total, loads } of series.slice(0, 12).reverse()) {
    const column = element('div', '');
    const bar = element('i', '');
    bar.style.height = `${(total / peak) * 64}px`;
    column.title = dateFormat.format(date);
    column.append(
      element('b', total),
      bar,
      element('small', values.join(' / ')),
      ...(loads.length ? [element('small',loads.join(' / ')+' кг')] : []),
      dateFormat.format(date).slice(0, 5),
    );
    chart.append(column);
  }
  chart.scrollLeft = chart.scrollWidth;
  const trend = byId('trend');
  trend.replaceChildren();
  if (!series.length) {
    trend.textContent = 'Пока нет результатов.';
    return;
  }
  const attempts = series.flatMap((s) => s.values).filter(Boolean);
  const latest = series[0];
  const comparable = series.filter((s) => s.values.length === latest.values.length && s.loads.join()===latest.loads.join());
  const sum = attempts.reduce((a, b) => a + b, 0);
  const average = attempts.length ? (sum / attempts.length).toFixed(1) : '—';
  const metrics = [
    [Number(byId('movement').value)>=14?'Всего секунд':'Всего повторов', sum],
    ['В среднем за подход', average],
    ['Лучший итог за ' + latest.values.length + ' подх.', Math.max(...comparable.map((s) => s.total))],
    ['Пропущено подходов', series.flatMap((s) => s.values).length - attempts.length],
  ];
  if(latest.loads.length) {
    metrics.push(['Макс. вес одной гантели',Math.max(...series.flatMap(s=>s.loads))+' кг']);
  }
  if (comparable.length > 1) {
    const change = latest.total - comparable[1].total;
    metrics.push(['К прошлой с тем же числом подходов', change > 0 ? '+' + change : change]);
  }
  if (latest.values.length > 1 && latest.values[0] && latest.values.at(-1)) {
    const percent = Math.round(100 * (latest.values.at(-1) / latest.values[0] - 1));
    metrics.push(['Последний подход к первому', (percent > 0 ? '+' : '') + percent + '%']);
  }
  for (const [label, value] of metrics) {
    const cell = element('div', label);
    cell.append(element('b', value));
    trend.append(cell);
  }
}
function showStats(item) {
  byId('analytics').hidden = !item;
  if (!item) return;
  drawChart();
  const stats = validStats(item.stats,item.version,item.counts.length) ? item.stats : undefined;
  const work = item.counts.slice(6);
  const rests = stats?.rests.filter((n) => n != null) ?? [];
  const metrics = [
    ['Тренировок', data.history.length],
    ['За 28 дней', data.history.filter((s) => s.date >= Date.now() - 28 * 86400000).length],
    ['Последняя', dateFormat.format(data.history[0].date).slice(0, 5)],
    ['Рабочих подходов', data.history.reduce((n, s) => n + s.counts.slice(6).filter(Boolean).length, 0)],
  ];
  byId('metrics').replaceChildren(
    ...metrics.map(([name, value]) => {
      const cell = element('div', '');
      cell.append(element('strong', value), name);
      return cell;
    }),
  );
  const host = byId('breakdown');
  host.replaceChildren(
    element('p', isMachine(item)?'Зарядка · '+durationText(item.counts.reduce((a,b)=>a+b,0))+' по записи · '+item.counts.filter(Boolean).length+' из '+item.counts.length+' движений':`Выполнено ${work.filter(Boolean).length} из ${work.length} рабочих подходов`),
  );
  const preceding = data.history.find((other) => other.date < item.date);
  if (preceding) {
    const hours = Math.floor((item.date - preceding.date) / 3600000);
    host.append(
      element('p', `Между завершениями тренировок · ${Math.floor(hours / 24)} дн. ${hours % 24} ч.`),
    );
  }
  if (stats) {
    const pace = paceSummary(item.counts, stats.targets, stats.plannedRests, stats.rests, item.counts.length);
    host.append(element('p', paceText(pace)));
    const totalRest = rests.reduce((a, b) => a + b, 0);
    const hits = work.filter((n, i) => n > 0 && n >= parseInt(stats.targets[i + 6], 10)).length;
    host.append(
      element(
        'p',
        `Общее время ${durationText(Math.round((item.date - stats.started) / 1000))} · Отдых ${durationText(totalRest)} · Средняя пауза ${durationText(rests.length ? Math.round(totalRest / rests.length) : null)} · Минимум плана выполнен в ${hits} подходах`,
      ),
    );
    host.append(
      element('small', isMachine(item)?'Секунды заполняются по таймеру или вручную. Общее время включает остановки, время шага исключает паузу.':'Время шага включает ввод результата и время в фоне. Пауза измерена от записи результата до окончания таймера или нажатия «Закончить отдых».'),
    );
  }
  const table = element('table', '');
  const head = table.createTHead().insertRow();
  for (const title of ['Упражнение', 'Цель', 'Факт', 'Запас', 'Шаг', 'Пауза / план'])
    head.append(element('th', title));
  const body = table.createTBody();
  const plan = item.version===4 ? item.cycle.ids.map((id,i)=>[isMachine(item)?buildMachine(item.cycle.week,item.cycle.day).plan[i]?.[0]??'Зарядка':i<6?'Разминка':'Основная часть',exerciseInfo(id)[0]]) : item.version === 3 ? lightPlan : item.version === 2 ? (currentPlan()?.steps ?? steps) : steps;
  item.counts.forEach((count, i) => {
    if (plan[i][0] !== plan[i - 1]?.[0]) {
      const phase = body.insertRow().insertCell();
      phase.colSpan = 6;
      phase.textContent = plan[i][0];
    }
    const row = body.insertRow();
    const name =
      item.version===4 ? plan[i][1] : pictureIndex(i, item.version) === 11
        ? 'Пайк-отжимания'
        : pictureIndex(i, item.version) === 12
          ? 'Обратные скручивания'
          : plan[i][1];
    for (const value of [
      name,
      stats?.targets[i],
      displayWeight(item,i),
      item.reserve?.[i],
      durationText(stats?.elapsed[i]),
      stats?.plannedRests[i]
        ? durationText(stats.rests[i]) + ' / ' + durationText(stats.plannedRests[i])
        : '—',
    ]) {
      row.insertCell().textContent = value ?? '—';
    }
  });
  host.append(table);
}
