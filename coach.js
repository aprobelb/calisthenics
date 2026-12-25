function targetLimit(text) {
  const match = text?.match(/^(\d+)(?:\s*[–—-]\s*(\d+))?(?=\s|$)/);
  return Number(match?.[2] ?? match?.[1]);
}

// Count only completed working sets and observed transitions, excluding warm-up.
function paceSummary(counts, targets, planned, rests, end) {
  const above = [];
  const short = [];
  let measured = 0;
  let saved = 0;
  for (let i = 6; i < end; i++) {
    if (counts[i] > targetLimit(targets[i])) above.push(i);
    if (!counts[i] || !planned?.[i] || rests?.[i] == null) continue;
    measured++;
    if (rests[i] < planned[i] / 2) {
      short.push(i);
      saved += planned[i] - rests[i];
    }
  }
  return {above, short, measured, saved};
}

function paceText(summary) {
  const parts = ['Подходов выше плана — ' + summary.above.length];
  if (summary.measured) parts.push('Пауз короче половины плана — ' + summary.short.length + ' из ' + summary.measured);
  if (summary.saved) parts.push('На этих паузах сокращено ' + durationText(summary.saved));
  return parts.join(' · ');
}

function coachMessage(session) {
  if (session?.version === 4) return cycleCoach(session);
  if (!session || session.version === 3 || session.index < 6) return '';
  const {index, counts, rests, plannedRests, reserve, version} = session;
  const plan = session.plan ?? steps;
  const targets = plan.map(step => step[2]);
  const summary = paceSummary(counts, targets, plannedRests, rests, index);
  if (index === plan.length) return paceText(summary);
  const last = index - 1;
  const recent = summary.short.filter(i => i >= index - 4);
  const nearLimit = i => ['0','1'].includes(reserve?.[i]);
  const above = summary.above;
  if (session.rest) {
    if (nearLimit(last)) return 'Запас меньше двух. Дождись конца таймера и оставь два повтора в следующем подходе.';
    if (above.includes(last)) return 'Выше плана на ' + (counts[last] - targetLimit(targets[last])) + '. Отдохни до сигнала, дальше держись цели.';
    if (recent.length >= 2) return 'За последние подходы ты несколько раз сократил отдых. Эту паузу выдержи полностью.';
    return '';
  }
  if (Number(field.value) > targetLimit(targets[index])) {
    return 'Ты превысил цель. Запиши фактическое число и закончи подход.';
  }
  if (index === 17 && version === 2 && (above.includes(12) || nearLimit(12))) {
    return 'Плечи уже поработали в пайк-отжиманиях. До ' + targetLimit(targets[index]) + ' отжиманий с запасом в два повтора.';
  }
  if (index === 16 && version === 2 && (above.includes(6) || above.includes(11) || recent.length >= 2)) {
    return 'Ограничься одним лёгким подтягиванием. Если сил мало, запиши 0.';
  }
  if (recent.includes(last)) {
    const advice = recent.length >= 2 || above.length >= 2
      ? 'Следующую паузу выдержи полностью.' : 'Если дыхание ещё не восстановилось, дай себе время.';
    return 'Пауза ' + rests[last] + ' из ' + plannedRests[last] + ' с. ' + advice;
  }
  if (above.length >= 2 || nearLimit(last)) return 'Держись цели и оставь два чистых повтора в запасе.';
  return '';
}

function updateCoach() {
  const box = byId('coach');
  box.textContent = coachMessage(data.active);
  box.hidden = !box.textContent;
}
