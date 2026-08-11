import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { StructureService } from './structure.service';

@Module({
  imports: [PrismaModule],
  providers: [StructureService],
  exports: [StructureService],
})
export class StructureModule {}
