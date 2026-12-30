// Watches the open rooms while the player chooses one. The server sends the whole list each time something in it changes.
import { KART_COUNTS } from '../race/grid.js';
import { resolveUrl } from './room.js';

const RETRY_MS = 3000;

const validRoom = ({ code, karts, players } = {}) => /^[A-Z]{6}$/.test(code) && KART_COUNTS.includes(karts) &&
  Number.isSafeInteger(players) && players >= 1 && players <= karts;

export function watchRooms({ WebSocket: WS = globalThis.WebSocket, window: win = globalThis.window, onRooms, onLost }) {
  let socket = null, retryTimer = null;

  function open() {
    const ws = socket = new WS(resolveUrl(win));
    ws.addEventListener('open', () => ws.send(JSON.stringify({ type: 'rooms.watch' })));
    ws.addEventListener('message', ({ data }) => {
      if (ws !== socket) return;
      let message;
      try {
        message = JSON.parse(data);
      } catch {
        return;
      }
      if (message?.type === 'rooms.list' && Array.isArray(message.rooms)) onRooms(message.rooms.filter((room) => validRoom(room ?? undefined)));
    });
    ws.addEventListener('close', () => {
      if (ws !== socket) return;
      onLost();
      retryTimer = setTimeout(open, RETRY_MS);
    });
  }

  open();
  return () => {
    clearTimeout(retryTimer);
    const ws = socket;
    socket = null;
    ws.close();
  };
}
