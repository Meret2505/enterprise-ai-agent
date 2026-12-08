import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { AiController } from './ai.controller';
import { KnowledgeModule } from '../knowledge/knowledge.module';
import { TasksModule } from '../tasks/tasks.module';

@Module({
  providers: [AiService],
  controllers: [AiController],
  imports: [KnowledgeModule, TasksModule],
})
export class AiModule {}
