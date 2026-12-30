import { Injectable } from '@nestjs/common';

import type { IRoomSocket } from '../ports/room-transport.port.js';
import { RoomListService } from '../services/room-list.service.js';


@Injectable()
export class WatchRoomsUseCase {
  constructor(private readonly roomList: RoomListService) {}

  execute(socket: IRoomSocket): void {
    this.roomList.watch(socket);
  }
}
