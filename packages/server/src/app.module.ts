import { Module } from '@nestjs/common';

import { AppController } from './app.controller.js';
import { RoomsModule } from './modules/rooms/rooms.module.js';


@Module({
  imports: [RoomsModule],
  controllers: [AppController],
})
export class AppModule {}
