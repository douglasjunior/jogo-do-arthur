export function readRoomCode(address) {
  const code = new URL(address).searchParams.get('sala');
  return /^[BCDFGHJKLMNPQRSTVWXZ]{6}$/i.test(code) ? code.toUpperCase() : null;
}

export function buildRoomLink(address, code) {
  const url = new URL(address);
  url.search = '';
  url.hash = '';
  url.searchParams.set('sala', code);
  return url.href;
}
