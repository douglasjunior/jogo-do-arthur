import { describe, expect, it } from '@rstest/core';
import { nextButton } from '../src/ui/navigation.js';
import { changeCodeLetter, codeSlots, nextEmptySlot } from '../src/ui/code-slots.js';

describe('directional navigation', () => {
  const points = [{ x: 100, y: 100 }, { x: 180, y: 100 }, { x: 100, y: 160 }, { x: 180, y: 160 }];

  it('moves in all four directions', () => {
    expect(nextButton(points, 0, 'right')).toBe(1);
    expect(nextButton(points, 1, 'down')).toBe(3);
    expect(nextButton(points, 3, 'left')).toBe(2);
    expect(nextButton(points, 2, 'up')).toBe(0);
  });

  it('stays on the current button at an edge', () => {
    expect(nextButton(points, 0, 'up')).toBe(0);
    expect(nextButton(points, 3, 'right')).toBe(3);
  });

  it('prefers a nearby button in the same column over a diagonal', () => {
    const buttons = [{ x: 10, y: 0 }, { x: 45, y: 20 }, { x: 10, y: 50 }];
    expect(nextButton(buttons, 0, 'down')).toBe(2);
  });
});

describe('room code slots', () => {
  it('starts with six blanks and takes letters from the text field by position', () => {
    expect(codeSlots('')).toEqual(['', '', '', '', '', '']);
    expect(codeSlots('b dFgh')).toEqual(['B', '', 'D', 'F', 'G', 'H']);
  });

  it('cycles through consonants in either direction without moving the other letters', () => {
    expect(changeCodeLetter('', 2, 1)).toBe('  B');
    expect(changeCodeLetter('  B', 2, -1)).toBe('  Z');
    expect(changeCodeLetter('BCDZGH', 3, 1)).toBe('BCDBGH');
    expect(changeCodeLetter('BCDFGH', 2, 1)).toBe('BCFFGH');
    expect(changeCodeLetter('BC', 3, -1)).toBe('BC Z');
  });

  it('finds the next empty slot, wrapping to the beginning, or reports a complete code', () => {
    expect(nextEmptySlot('BC  GH', 1)).toBe(2);
    expect(nextEmptySlot('B DFGH', 5)).toBe(1);
    expect(nextEmptySlot('BCDFG', 5)).toBe(5);
    expect(nextEmptySlot('BCDFGH', 4)).toBe(-1);
  });
});
