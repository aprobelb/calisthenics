const {validStats,validExtra,validCycle} = require('../stats.js');
const fs = require('node:fs');
const event = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
const fenced = event.issue.body.match(/\x60\x60\x60json\s*([\s\S]*?)\x60\x60\x60/);
const item = fenced && JSON.parse(fenced[1]);
function validReserve({reserve,version,counts}) {
  const validSteps = version === 2 ? ['12','15','16'] : ['16'];
  return reserve === undefined || (reserve && typeof reserve === 'object' && !Array.isArray(reserve)
    && Object.entries(reserve).every(([step,value]) => validSteps.includes(step)
      && counts[step] > 0 && ['0','1','2','3+'].includes(value)));
}
if (!item || typeof item.id !== 'string' || !/^[a-z0-9-]{1,80}$/i.test(item.id)
  || !Number.isSafeInteger(item.date) || item.date < 1 || item.date > 8640000000000000
  || !validCycle(item) || ![1,2,3,4].includes(item.version ?? 1)
  || !Array.isArray(item.counts) || item.version!==4 && item.counts.length !== (item.version === 3 ? 10 : 18)
  || !item.counts.every(n => Number.isInteger(n) && n >= 0 && n <= 9999) || (item.version!==4 && !validReserve(item)) || !validExtra(item.extraPullups) || !validStats(item.stats,item.version,item.counts.length)) {
  throw new Error('Invalid workout result');
}
const file = 'data/history.json';
const history = JSON.parse(fs.readFileSync(file,'utf8'));
const {id,date,version,counts,reserve,stats,extraPullups,cycle} = item;
const index = history.findIndex(saved => saved.id === id);
if (index < 0) history.push({id,date,version:version ?? 1,counts,reserve,stats,extraPullups,cycle});
else if (history[index].date < date) history[index] = {id,date,version:version ?? 1,counts,reserve,stats,extraPullups,cycle};
history.sort((a,b) => b.date-a.date);
fs.writeFileSync(file,JSON.stringify(history,null,2)+'\n');
