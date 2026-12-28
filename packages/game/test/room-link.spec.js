import { describe, expect, it } from '@rstest/core';
import { buildRoomLink, readRoomCode } from '../src/net/room-link.js';

const page = 'https://example.com/jogo-do-arthur/';

describe('room links', () => {
  it('should read a six-letter code regardless of case', () => {
    expect(readRoomCode(page + '?utm_source=whatsapp&sala=bCdFgh#game')).toBe('BCDFGH');
    expect(readRoomCode(page + '?sala=NPVWXZ')).toBe('NPVWXZ');
  });

  it('should ignore missing or invalid codes', () => {
    expect(readRoomCode(page)).toBeNull();
    for (const code of ['', 'BCDFG', 'BCDFGHJ', 'BCDFGA', 'BCDFG1', 'BCDFGY', 'BCDFGH%0A', '%20BCDFGH']) {
      expect(readRoomCode(page + '?sala=' + code)).toBeNull();
    }
  });

  it('should replace the query and remove the fragment', () => {
    expect(buildRoomLink(page + '?sala=NPVWXZ&utm_source=whatsapp#game', 'BCDFGH'))
      .toBe(page + '?sala=BCDFGH');
  });
});
