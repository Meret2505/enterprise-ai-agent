import { Body, Controller, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { UIMessage } from 'ai';
import { AiService } from './ai.service';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('analyze')
  async analyze(@Body('text') text: string) {
    return this.aiService.analyzeText(text);
  }

  @Post('chat')
  async chat(@Body('messages') messages: UIMessage[], @Res() res: Response) {
    return this.aiService.streamChat(messages, res);
  }
}
