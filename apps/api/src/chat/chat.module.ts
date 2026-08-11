import { Module } from '@nestjs/common';
import { RagModule } from '../rag/rag.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ChatService } from './chat.service';

@Module({
  imports: [PrismaModule, RagModule],
  providers: [ChatService],
  exports: [ChatService],
})
export class ChatModule {}
