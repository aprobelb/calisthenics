const guideAudio=new Audio();
let guideKey='',guideOn=true, gameKey='',sideKey='';
try {guideOn=localStorage.getItem('machine.voice')!=='off'} catch {}
function speakMove(id){
  guideAudio.pause();
  byId('voiceError').hidden=true;
  if(!guideOn)return;
  guideAudio.src='assets/machine/'+id+'.mp3';
  guideAudio.play().catch(e=>{
    if(e.name!=='AbortError' && guideOn)byId('voiceError').hidden=false;
  });
}
function guideControls(s,visible){
  byId('guide').hidden=!visible;
  const active=visible && isMachine(s);
  byId('pauseGuide').hidden=!active;
  byId('replayGuide').hidden=!active;
  byId('voiceGuide').textContent=guideOn?'Голос включён':'Голос выключен';
  byId('voiceGuide').setAttribute('aria-pressed',String(guideOn));
  byId('pauseGuide').textContent=s?.pausedAt?'Продолжить':'Пауза';
  const k=active?s.id+'/'+s.index+'/'+s.stepStart+'/'+!!s.rest:'';
  keepScreen(active && !s.pausedAt);
  if(k===guideKey)return;
  guideKey=k;
  guideAudio.pause();
  if(active && !s.pausedAt && !s.rest)speakMove(s.cycle.ids[s.index]);
}
function pauseGuide(){
  const s=data.active;
  if(!isMachine(s)||s.index>=s.plan.length)return;
  const now=Date.now();
  if(s.pausedAt){
    const gap=now-s.pausedAt;
    if(s.rest){s.rest+=gap;s.restStart+=gap;}
    else {s.exerciseEnd+=gap;s.stepStart+=gap;}
    delete s.pausedAt;
    guideKey=s.id+'/'+s.index+'/'+s.stepStart+'/'+!!s.rest;
    if(guideOn && guideAudio.src && !guideAudio.ended && !s.rest)guideAudio.play().catch(()=>byId('voiceError').hidden=false);
  }else{
    s.pausedAt=now;
    guideAudio.pause();
  }
  save();render(false);
}
function guideTick(s,remaining){
  const k=s.id+'/'+s.index;
  const id=s.cycle.ids[s.index];
  const half=cycleSeconds(s)/2;
  if(machineSides.includes(id)&&remaining<=half && remaining>0 && sideKey!==k){
    sideKey=k;
    speakMove('side');
    chime(392);
  }
  if(s.index===13 && remaining<=17 && remaining>13 && gameKey!==k){
    gameKey=k;
    speakMove('game'+machineIndex(s.cycle.week,s.cycle.day));
  }
  if(remaining===0 && s.index===s.plan.length-1 && gameKey!==k){
    gameKey=k;
    speakMove('end');
  }
  if(remaining===0 && s.index<s.plan.length-1 && !document.hidden &&
     Date.now()-s.exerciseEnd<2000 && field.value==='' && !field.validity.badInput){
    record(cycleSeconds(s));
    return true;
  }
  return false;
}
let screenLock,requesting=false,wantScreen=false;
async function keepScreen(on){
  wantScreen=on;
  if(!on){screenLock?.release().catch(()=>{});screenLock=null;return;}
  if(screenLock || requesting || !navigator.wakeLock || document.hidden)return;
  requesting=true;
  try{
    const lock=await navigator.wakeLock.request('screen');
    if(!wantScreen){await lock.release();return;}
    screenLock=lock;
    lock.onrelease=()=>{if(screenLock===lock)screenLock=null;};
  }catch{}finally{requesting=false;}
}
function initGuide(){
  byId('voiceGuide').onclick=()=>{
    guideOn=!guideOn;
    try{localStorage.setItem('machine.voice',guideOn?'on':'off')}catch{}
    guideControls(data.active,true);
    guideAudio.pause();
    if(guideOn && !data.active?.pausedAt)byId('replayGuide').click();
  };
  byId('replayGuide').onclick=()=>{
    const s=data.active;
    const id=isMachine(s)?s.cycle.ids[s.index]:machineDays[machineIndex(selectedWeek,selectedDay)][2][0];
    if(!guideOn){byId('voiceGuide').click();return;}
    speakMove(id);
  };
  byId('pauseGuide').onclick=pauseGuide;
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && isMachine(data.active) && !data.active.pausedAt)pauseGuide();
  });
}
