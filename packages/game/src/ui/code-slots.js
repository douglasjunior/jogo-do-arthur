const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
const SIZE = 6;

export function codeSlots(value) {
  return Array.from({ length: SIZE }, (_, index) => {
    const letter = value[index]?.toUpperCase();
    return letter && LETTERS.includes(letter) ? letter : '';
  });
}

export function changeCodeLetter(value, slot, step) {
  const slots = codeSlots(value);
  const current = slots[slot] ? LETTERS.indexOf(slots[slot]) : -1;
  const next = current < 0 ? (step > 0 ? 0 : LETTERS.length - 1) : (current + step + LETTERS.length) % LETTERS.length;
  slots[slot] = LETTERS[next];
  return slots.map((letter) => letter || ' ').join('').trimEnd();
}

export function nextEmptySlot(value, from) {
  const slots = codeSlots(value);
  for (let offset = 1; offset <= SIZE; offset++) {
    const slot = (from + offset) % SIZE;
    if (!slots[slot]) return slot;
  }
  return -1;
}
