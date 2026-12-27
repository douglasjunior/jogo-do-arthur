import type { IRoomStorePort, StoredRoom } from '../ports/room-store.port.js';


export class FakeRoomStore implements IRoomStorePort {
  private readonly rooms = new Map<string, StoredRoom>();

  loadAll(): StoredRoom[] {
    return [...this.rooms.values()].map(room => structuredClone(room));
  }

  save(room: StoredRoom): void {
    this.rooms.set(room.code, structuredClone(room));
  }

  remove(code: string): void {
    this.rooms.delete(code);
  }

  has(code: string): boolean {
    return this.rooms.has(code);
  }

  get(code: string): StoredRoom | undefined {
    const room = this.rooms.get(code);
    return room ? structuredClone(room) : undefined;
  }

  size(): number {
    return this.rooms.size;
  }
}
