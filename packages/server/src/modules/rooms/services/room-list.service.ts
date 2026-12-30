import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

import type { IRoomSocket } from '../ports/room-transport.port.js';

import { RoomRegistryService } from './room-registry.service.js';


/** Joins the changes of a busy moment in one message. */
const SHARE_DELAY_MS = 500;

@Injectable()
export class RoomListService implements OnModuleInit, OnModuleDestroy {
  /** Each watcher with the last list it received. */
  private readonly watchers = new Map<IRoomSocket, string>();
  private unsubscribe?: () => void;
  private shareTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly registry: RoomRegistryService) {}

  onModuleInit(): void {
    this.unsubscribe = this.registry.onRoomsChange(() => this.scheduleShare());
  }

  onModuleDestroy(): void {
    this.unsubscribe?.();
    if (this.shareTimer) {
      clearTimeout(this.shareTimer);
      this.shareTimer = null;
    }
    this.watchers.clear();
  }

  watch(socket: IRoomSocket): void {
    this.watchers.set(socket, '');
    socket.onClose(() => this.watchers.delete(socket));
    this.share([socket]);
  }

  private scheduleShare(): void {
    if (this.watchers.size === 0) {
      return;
    }
    this.shareTimer ??= setTimeout(() => {
      this.shareTimer = null;
      this.share([...this.watchers.keys()]);
    }, SHARE_DELAY_MS);
  }

  private share(sockets: readonly IRoomSocket[]): void {
    const rooms = this.registry.openRooms();
    const content = JSON.stringify(rooms);
    for (const socket of sockets) {
      if (this.watchers.get(socket) !== content) {
        this.watchers.set(socket, content);
        socket.send({ type: 'rooms.list', rooms });
      }
    }
  }
}
