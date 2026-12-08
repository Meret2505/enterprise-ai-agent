import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AiModule } from './ai/ai.module';
import { ConfigModule } from '@nestjs/config';
import { KnowledgeModule } from './knowledge/knowledge.module';
import { TasksModule } from './tasks/tasks.module';

@Module({
  imports: [AiModule, ConfigModule.forRoot({ isGlobal: true }), KnowledgeModule, TasksModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
