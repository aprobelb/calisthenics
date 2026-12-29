const schedule = [
  ['Пн','А · Турник и отжимания',[6,7,8,11,12]],
  ['Вт','Зарядка · Контроль тела',[4,8,10,9,3]],
  ['Ср','Б · Турник, гантели и ноги',[13,15,16,14,10]],
  ['Пт','В · Смешанная',[6,7,13,14,12]],
  ['Сб','Зарядка · Динамика',[3,7,8,9,10]]
];
// Weekly ceilings for pull-ups, push-ups, pike presses, accessory reps and rounds.
const progression = [
  [2,10,5,8,2],[2,10,6,9,2],[3,11,6,10,2],[2,8,4,7,2],
  [3,11,6,8,3],[3,12,6,9,3],[4,12,7,10,3],[2,9,5,7,2],
  [4,13,7,8,3],[4,14,7,9,3],[5,14,8,10,3],[5,15,8,10,3]
];
const cycleStart = Date.UTC(2026,11,28);
const offsets = [0,1,2,4,5];
const cycleEnabled = !lightRequested && !new URLSearchParams(location.search).has('classic');
const todayNumber = Math.floor((Date.now()+10800000-cycleStart)/86400000);
const todayWeek = Math.min(12,Math.max(1,Math.floor(todayNumber/7)+1));
let selectedWeek = todayWeek;
let selectedDay = todayNumber < 0 ? 0 : offsets.findIndex(n=>n>=todayNumber%7);
if (selectedDay < 0) {
  selectedWeek = Math.min(12,selectedWeek+1);
  selectedDay = 0;
}
const weighted = [13,14,15,16];
const cycleExercises = {
  13:['Тяга гантели одной рукой','Обопрись рукой на устойчивую скамью. Направь локоть к тазу, держи спину ровно. При дискомфорте в колене оставь обе стопы на полу. Запиши повторы слабой стороны.','на руку'],
  14:['Румынская тяга','Две гантели у бёдер. Слегка согни колени, отводи таз назад, веди гантели близко к ногам. Остановись до округления спины.','повт.'],
  15:['Присед с гантелью','Держи одну гантель у груди двумя руками. Начни без веса, опускайся до комфортной глубины. При боли пропусти.','повт.'],
  16:['Жим гантелей стоя','Подними две лёгкие гантели от плеч вверх без толчка ногами и прогиба в пояснице. Плавно верни к плечам.','повт.'],
  17:['Подтягивание с паузой','Прямой хват. При необходимости помоги ногами с устойчивой опоры. Задержись сверху на 2 секунды, опускайся 3 секунды. Один повтор с запасом.','повт.']
};
const cyclePictures = [
  ['Dumbbell-Row','dumbbell-row'],['Dumbbell-Romanian-Deadlift','dumbbell-romanian-deadlift'],
  ['Dumbbell-Goblet-Squat','dumbbell-goblet-squat'],['Standing-Dumbbell-Overhead-Press','standing-dumbbell-shoulder-press'],
  ['pause','pull-up']
];
for (const [file,slug] of cyclePictures) pictures.push({url:'assets/'+file+'.gif',source:'https://fitnessprogramer.com/exercise/'+slug+'/',credit:'FitnessProgramer'});
for (const [i,[name,hint,credit]] of mobilitySteps.slice(0,5).entries()) {
  cycleExercises[18+i]=[name,hint,'сек.'];
  pictures.push({url:'assets/mobility-'+i+'.gif',source:'#mobility',credit});
}
machineMoves.forEach(([lesson,t,name,cue],n)=>{
  const id=n+23;
  cycleExercises[id]=[name,cue,'сек.'];
  const url=id===64?'assets/mobility-5.gif':'assets/machine/'+id+'.gif';
  pictures.push({url,source:url,credit:'ChargeMachine · № '+lesson+' · '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')});
});
function exerciseInfo(id) {
  if (cycleExercises[id]) return cycleExercises[id];
  const row = id === 10 ? steps[10] : (currentPlan()?.steps ?? steps)[id===11?12:id===12?10:id];
  return [row[1],row[3],row[4]];
}
function charge(day) { return day===1 || day===4; }
function workIndices(item,id) {
  return item.cycle.ids.flatMap((key,i)=>i>=6 && key===id ? [i] : []);
}
function lastWork(id,day) {
  return data.history.find(item=>item.version===4 && item.id!==data.active?.id &&
    charge(item.cycle.day)===charge(day) && workIndices(item,id).length);
}
function cycleTarget(id,day,week) {
  const [pull,push,pike,accessory]=progression[week-1];
  if (charge(day)) return ({3:8,4:10,7:5,8:5,9:10,10:6})[id];
  let goal=({6:pull,7:push,11:pike,17:1})[id] ?? accessory;
  const prior=lastWork(id,day);
  if (prior && !weighted.includes(id) && id!==17) {
    const slots=workIndices(prior,id);
    const min=Math.min(...slots.map(i=>prior.counts[i]));
    const reserve=prior.reserve?.[slots.at(-1)];
    if (min>0 && reserve==='0') goal=Math.min(goal,Math.max(1,min-1));
    else if (min>0 && min<goal && ![4,8].includes(prior.cycle.week)) {
      const step = id===6 ? 1 : 2;
      goal=Math.min(goal,min+step*Number(['2','3+'].includes(reserve)));
    }
  }
  return goal;
}
function buildCycle(week,day) {
  if(charge(day))return buildMachine(week,day);
  const rounds=progression[week-1][4];
  const ids=[0,1,2,3,4,0];
  const plan=ids.map(id=>{
    if (id<18) return [...(currentPlan()?.steps ?? steps)[id]];
    const [name,hint,unit]=exerciseInfo(id);
    return ['Разминка',name,'60 секунд',hint,unit];
  });
  plan[5][2]='30 секунд';
  if(day===2){
    const deload=[4,8].includes(week);
    const sets=deload?2:3;
    for(let n=1;n<=sets;n++){
      ids.push(17);
      plan.push(['Турник · подход '+n+' из '+sets,exerciseInfo(17)[0],deload?'1 повт.':'1–2 повт.',
        'Прямой хват. Подними подбородок выше перекладины без рывка, замри на секунду и плавно опустись. Если тяжело, сделай один. Оставь два повтора в запасе. Отдых 90–120 секунд.','повт.']);
    }
  }
  for(let r=1;r<=rounds;r++){
    for(const id of schedule[day][2]){
      const [name,cue,unit]=exerciseInfo(id);
      const goal=cycleTarget(id,day,week);
      const target=goal+' '+unit;
      const hint=id===6?'Прямой хват. Веди локти к рёбрам, подними подбородок выше перекладины без рывка. Оставь два чистых повтора.':
        id===12?'На выдохе слегка подкрути таз, возвращайся плавно и без раскачивания.':
        id===11?'Подними таз, веди голову чуть вперёд между ладонями. Сохраняй комфортную глубину.':cue;
      plan.push(['Круг '+r+' из '+rounds,name,target,hint]);
      ids.push(id);
    }
  }
  if (day!==2 && rounds===2 && ![4,8].includes(week)){
    for (const id of [6,7]){
      const [name,cue]=exerciseInfo(id);
      plan.push(['Финальный подход',name,cycleTarget(id,day,week)+' повт.',cue]);
      ids.push(id);
    }
  }
  if(day===0 && ![4,8].includes(week)){
    plan.push(['Техника',cycleExercises[17][0],'1 повт.',cycleExercises[17][1]]);
    ids.push(17);
  }
  return {version:4,plan,cycle:{week,day,ids,kg:[]}};
}
function cycleRest(session,i) {
  if(isMachine(session))return i===session.plan.length-1?0:[4,8].includes(session.cycle.week)?20:15;
  if(i===session.plan.length-1 || i<5)return 0;
  if(i===5)return 30;
  if(session.cycle.day===2 && session.cycle.ids[i]===17)return 105;
  if(charge(session.cycle.day))return session.plan[i][0]===session.plan[i+1][0]?35:60;
  return [6,7,11,14,15,16].includes(session.cycle.ids[i])?90:60;
}
function selectCycle(week,day) {
  selectedWeek=week;
  selectedDay=day;
  if(data.active?.version===4 && data.active.index===sessionLength(data.active)){
    data.active=null;
    save();
  }
  render(false);
}
function cycleLabel(item) {
  return item?.version===4 ? 'Н'+item.cycle.week+' · '+schedule[item.cycle.day][0]+' · ' : '';
}
function calendar(session) {
  byId('calendar').hidden=!cycleEnabled;
  if(!cycleEnabled)return;
  const locked=session && session.index<sessionLength(session);
  if(session){
    selectedDay=session.cycle.day;
    selectedWeek=session.cycle.week;
  }
  const done=new Set(data.history.filter(item=>item.version===4 && item.counts.slice(6).some(Boolean))
    .map(item=>item.cycle.week+'-'+item.cycle.day));
  byId('week').value=selectedWeek;
  byId('week').disabled=Boolean(locked);
  const phase=selectedWeek<=2?'Адаптация':[4,8].includes(selectedWeek)?'Разгрузка':selectedWeek===12?'Контрольная неделя':'Рост нагрузки';
  byId('cycleSummary').textContent=phase+' · '+done.size+' из 60 занятий';
  byId('days').replaceChildren(...schedule.map(([label,title],i)=>{
    const date=new Date(cycleStart+86400000*((selectedWeek-1)*7+offsets[i]));
    const button=element('button',label+' · '+date.toLocaleDateString('ru',{day:'2-digit',month:'2-digit',timeZone:'UTC'}));
    const completed=done.has(selectedWeek+'-'+i);
    button.append(element('span',(charge(i)?'Зарядка · '+machineDays[machineIndex(selectedWeek,i)][0]:title)+(completed?' ✓':'')));
    button.disabled=Boolean(locked);
    button.setAttribute('aria-pressed',String(i===selectedDay));
    button.onclick=()=>selectCycle(selectedWeek,i);
    return button;
  }));
  const easy=charge(selectedDay);
  const restDay=todayNumber>=0 && todayNumber<84 && !offsets.includes(todayNumber%7);
  const intro=todayNumber<0?'Старт 28 декабря. ':restDay?'Сегодня отдых. ':'';
  byId('cycleTip').textContent=intro+(easy?machineTip(selectedWeek,selectedDay):'Силовая · оставь 2 повтора в запасе. Цели можно снизить по самочувствию.');
}
function displayWeight(item,i) {
  const weight=item.cycle?.kg[i];
  return item.counts[i]+(isMachine(item)?' с':'')+(weight==null?'':' × '+weight+' кг');
}
function cycleEntry(session,index,newEntry) {
  const id=session?.cycle?.ids[index];
  const input=byId('kg');
  const enabled=!form.hidden && weighted.includes(id);
  input.disabled=!enabled;
  byId('loadLabel').hidden=!enabled;
  if(!cycleEnabled)return;
  const last=session && index>=6 && id!==undefined ? lastWork(id,session.cycle.day) : null;
  const previous=last?workIndices(last,id):[];
  byId('previous').textContent=last?'Прошлый раз · '+previous.map(i=>displayWeight(last,i)).join(' / '):'';
  if(enabled && newEntry) {
    const earlier=workIndices(session,id).filter(i=>i<index).at(-1);
    input.value=session.cycle.kg[index]??session.cycle.kg[earlier]??last?.cycle.kg[previous.at(-1)]??'';
  }
  byId('loadHint').textContent=enabled && last && last.reserve?.[previous.at(-1)]==='3+' && previous.every(i=>last.counts[i]>=targetLimit(last.stats.targets[i]))
    ? 'Если все цели выполнены, можно попробовать минимальную прибавку веса.' : 'Начни с лёгкого веса. Для варианта без веса укажи 0.';
}
function cycleCoach(s){
  if(isMachine(s))return s.index===s.plan.length-1?'После таймера нажми «Записать», чтобы сохранить зарядку.':'';
  const i=s.index;
  if(i<6 || i>=s.plan.length)return '';
  const last=i-1;
  if(!s.rest && Number(field.value)>targetLimit(s.plan[i][2]))return 'Цель превышена. Запиши факт и закончи подход.';
  if(['0','1'].includes(s.reserve?.[last]))return 'В прошлом подходе почти не было запаса. Отдохни полностью и снизь нагрузку.';
  const summary=paceSummary(s.counts,s.plan.map(step=>step[2]),s.plannedRests,s.rests,i);
  if(summary.short.slice(-2).filter(n=>n>=i-4).length>=2)return 'Две короткие паузы за последние подходы. Следующую выдержи полностью.';
  if(summary.above.length>=2)return 'Уже дважды превысил план. Оставь запас сил.';
  return '';
}
function initCalendar(){
  for(let i=1;i<=12;i++) byId('week').add(new Option('Неделя '+i+' из 12',i));
  byId('week').onchange=e=>selectCycle(Number(e.target.value),selectedDay);
  byId('connect').onclick=()=>byId('syncSettings').click();
}
