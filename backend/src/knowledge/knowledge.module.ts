import { Module } from '@nestjs/common';
import { KnowledgeService } from './knowledge.service';
import { KnowledgeController } from './knowledge.controller';
import { BullModule } from '@nestjs/bullmq';
import { DocumentProcessor } from './document.processor';
@Module({
  imports: [
    BullModule.registerQueue({
      name: 'document-ingestion',
    }),
  ],
  providers: [KnowledgeService, DocumentProcessor],
  controllers: [KnowledgeController],
  exports: [KnowledgeService],
})
export class KnowledgeModule {}
