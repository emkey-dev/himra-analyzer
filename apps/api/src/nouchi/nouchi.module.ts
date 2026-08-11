import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { NouchiService } from './nouchi.service';

@Module({
  imports: [PrismaModule],
  providers: [NouchiService],
  exports: [NouchiService],
})
export class NouchiModule {}
