import { describe, expect, it } from '@rstest/core';
import { buildRoomLink, readRoomCode, readServer } from '../src/net/room-link.js';

const page = 'https://example.com/jogo-do-arthur/';

describe('room links', () => {
  it('should read a six-letter code regardless of case', () => {
    expect(readRoomCode(page + '?delay=150&sala=bCdFgh#game')).toBe('BCDFGH');
    expect(readRoomCode(page + '?sala=NPVWXZ')).toBe('NPVWXZ');
  });

  it('should ignore missing or invalid codes', () => {
    expect(readRoomCode(page)).toBeNull();
    for (const code of ['', 'BCDFG', 'BCDFGHJ', 'BCDFGA', 'BCDFG1', 'BCDFGY', 'BCDFGH%0A', '%20BCDFGH']) {
      expect(readRoomCode(page + '?sala=' + code)).toBeNull();
    }
  });

  it('should replace the query and remove the fragment', () => {
    expect(buildRoomLink(page + '?sala=NPVWXZ&delay=150&jitter=50&loss=5#game', 'BCDFGH'))
      .toBe(page + '?sala=BCDFGH');
  });

  it('should ignore a server override on the published page', () => {
    const address = page + '?server=wss://example.org/rooms';
    expect(readServer(address)).toBeUndefined();
    expect(buildRoomLink(address, 'BCDFGH')).toBe(page + '?sala=BCDFGH');
    expect(readServer('http://192.168.0.2:8080/')).toBeUndefined();
  });

  it('should keep the local server override and the current page path', () => {
    const address = 'http://localhost:8080/index.html';
    const server = 'ws://localhost:3200/rooms';
    const link = new URL(buildRoomLink(address + '?server=' + server + '&loss=5', 'BCDFGH'));
    expect(link.origin + link.pathname).toBe(address);
    expect([...link.searchParams]).toEqual([['sala', 'BCDFGH'], ['server', server]]);
  });
});
