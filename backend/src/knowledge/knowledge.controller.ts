import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { KnowledgeService } from './knowledge.service';

@Controller('knowledge')
export class KnowledgeController {
  constructor(private readonly knowledgeService: KnowledgeService) {}

  @Post('add')
  async add(@Body() body: { text: string; source: string }) {
    return this.knowledgeService.addDocument(body.text, body.source);
  }

  @Get('search')
  async search(@Query('q') query: string) {
    return this.knowledgeService.searchSimilar(query);
  }
}
