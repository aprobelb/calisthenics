async function pairingKey(code, salt) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name:'PBKDF2', hash:'SHA-256', salt, iterations:600000 },
    material, { name:'AES-GCM', length:256 }, false, ['encrypt','decrypt']
  );
}

const pairState = byId('linkState');
const pairCode = byId('pairCode');
function clearPairCode() {
  pairCode.textContent = '';
  pairCode.hidden = true;
}
window.addEventListener('pagehide', clearPairCode);
byId('transfer').addEventListener('toggle', () => {
  if (!byId('transfer').open) clearPairCode();
});

byId('makeLink').onclick = async () => {
  const token = githubToken();
  if (!token) {
    pairState.textContent = 'Создай файл в браузере, где уже настроен GitHub.';
    return;
  }
  try {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => alphabet[n % 32]).join('');
    const key = await pairingKey(code, salt);
    const sealed = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(token));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['QST1',salt,iv,sealed], {type:'application/octet-stream'}));
    link.download = 'calisthenics.quest';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    pairCode.textContent = 'Код файла · ' + code.match(/.{4}/g).join('-');
    pairCode.hidden = false;
    pairState.textContent = 'Введи код только на своём устройстве. Закрой этот раздел, чтобы скрыть код.';
  } catch {
    pairState.textContent = 'Создать файл не удалось. Открой сайт по HTTPS.';
  }
};

byId('readLink').onclick = async () => {
  const file = byId('linkFile').files[0];
  const code = byId('linkCode').value.toUpperCase().replace(/[\s-]/g,'');
  if (!file || file.size > 2048 || file.size < 49 || code.length!==16) {
    pairState.textContent = 'Выбери файл .quest и введи все 16 символов кода.';
    return;
  }
  try {
    const packet = new Uint8Array(await file.arrayBuffer());
    if (new TextDecoder().decode(packet.slice(0,4))!=='QST1') throw Error();
    const key = await pairingKey(code,packet.slice(4,20));
    const raw = await crypto.subtle.decrypt({name:'AES-GCM',iv:packet.slice(20,32)},key,packet.slice(32));
    const token = new TextDecoder().decode(raw);
    if(!/^github_pat_[A-Za-z0-9_]+$/.test(token)) throw Error();
    byId('linkCode').value = '';
    byId('linkFile').value = '';
    pairState.textContent = 'Проверяю доступ к GitHub…';
    await enableAutosave(token);
    pairState.textContent = githubToken()===token && !syncDenied ? 'Подключено. Можно удалить файл.' : byId('autoStatus').textContent;
  } catch {
    pairState.textContent = 'Не удалось открыть файл. Проверь код и выбранный файл.';
  }
};
if (location.hash==='#transfer') {
  byId('history').open = byId('autoSettings').open = byId('transfer').open = true;
  byId('transfer').scrollIntoView();
}
