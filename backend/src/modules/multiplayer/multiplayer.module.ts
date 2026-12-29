import { Module } from '@nestjs/common';
import { MultiplayerService } from './multiplayer.service';
import { MultiplayerGateway } from './multiplayer.gateway';

@Module({
  providers: [MultiplayerService, MultiplayerGateway],
})
export class MultiplayerModule { }