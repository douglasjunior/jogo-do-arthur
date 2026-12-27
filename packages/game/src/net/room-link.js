import { isLocalHost } from './bad-network.js';

// Only for development: on the published page, a shared link must not be able to point players at someone else's server.
export function readServer(address) {
  const { hostname, searchParams } = new URL(address);
  return isLocalHost(hostname) ? searchParams.get('server') || undefined : undefined;
}

export function readRoomCode(address) {
  const code = new URL(address).searchParams.get('sala');
  return /^[BCDFGHJKLMNPQRSTVWXZ]{6}$/i.test(code) ? code.toUpperCase() : null;
}

export function buildRoomLink(address, code) {
  const url = new URL(address), server = readServer(address);
  url.search = '';
  url.hash = '';
  url.searchParams.set('sala', code);
  if (server) url.searchParams.set('server', server);
  return url.href;
}
