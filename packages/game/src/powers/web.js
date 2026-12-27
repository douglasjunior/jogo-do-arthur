export function createWebSystem(ctx) {
  const webs = [];

  function dropWeb(k, exit) {
    const c = { n: ctx.nextNumber(), owner: k.id, ...exit, dodges: {} };
    if (webs.length === 12) webs.shift();
    webs.push(c);
    return c;
  }

  function ensnare(k, c, time) {
    k.stuck = 1.8;
    k.protectedUntil = time + 1.8 + 2;
    k.v = Math.min(k.v, 8);
    ctx.notify({ kind: 'hit', who: k.id, owner: c.owner, withPower: 'web', s: c.s, d: c.d, h: c.h });
  }

  function reset() {
    webs.length = 0;
  }

  return { webs, dropWeb, ensnare, reset };
}
