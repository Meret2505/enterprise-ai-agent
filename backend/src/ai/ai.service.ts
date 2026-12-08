import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createMCPClient } from '@ai-sdk/mcp';
import { Experimental_StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio';
import * as path from 'path';
import {
  generateText,
  Output,
  UIMessage,
  convertToModelMessages,
  streamText,
  stepCountIs,
  tool,
} from 'ai';
import { Response } from 'express';
import { z } from 'zod';
import { KnowledgeService } from '../knowledge/knowledge.service';
import { TasksService } from '../tasks/tasks.service';

const AnalysisSchema = z.object({
  summary: z.string().describe('Краткая суть текста в одном предложении'),
  sentiment: z
    .enum(['positive', 'negative', 'neutral'])
    .describe('Эмоциональный окрас сообщения'),
  priority: z
    .number()
    .min(1)
    .max(5)
    .describe('Приоритет от 1 (низкий) до 5 (критический)'),
  category: z
    .enum(['bug', 'feature_request', 'praise', 'other'])
    .describe('Категория сообщения'),
  actionItems: z
    .array(z.string())
    .describe(
      'Список конкретных шагов, которые нужно предпринять в ответ на сообщение',
    ),
});

export type AnalysisResponse = z.infer<typeof AnalysisSchema>;

@Injectable()
export class AiService {
  private google;
  private mcpClient: Awaited<ReturnType<typeof createMCPClient>> | null = null;
  constructor(
    private configService: ConfigService,
    private knowledgeService: KnowledgeService,
    private tasksService: TasksService,
  ) {
    this.google = createGoogleGenerativeAI({
      apiKey: this.configService.get<string>('GOOGLE_GENERATIVE_AI_API_KEY'),
    });
  }

  async onModuleInit() {
    const workspacePath = path.resolve(process.cwd(), 'workspace');
    this.mcpClient = await createMCPClient({
      transport: new Experimental_StdioMCPTransport({
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-filesystem', workspacePath],
      }),
    });
    console.log(`[MCP] Подключен к файловой системе: ${workspacePath}`);
  }

  async onModuleDestroy() {
    if (this.mcpClient) {
      await this.mcpClient.close();
    }
  }

  async analyzeText(text: string): Promise<AnalysisResponse> {
    const { output } = await generateText({
      model: this.google('gemini-3.5-flash-lite'),
      system:
        'Ты — опытный продакт-менеджер. Анализируй входящие сообщения от пользователей четко, объективно и на русском языке.',
      prompt: text,
      output: Output.object({
        schema: AnalysisSchema,
      }),
      temperature: 0.2,
    });

    return output;
  }
  async streamChat(messages: UIMessage[], res: Response) {
    const lastUserMessage = [...messages]
      .reverse()
      .find((m) => m.role === 'user');
    const queryText = lastUserMessage
      ? lastUserMessage.parts
          .filter((p) => p.type === 'text')
          .map((p) => p.text)
          .join('')
      : '';

    const relevantChunks = queryText
      ? await this.knowledgeService.searchSimilar(queryText, 3, 0.65)
      : [];

    const contextBlock =
      relevantChunks.length > 0
        ? relevantChunks
            .map(
              (chunk) =>
                `[Источник: ${chunk.metadata.source}]\n${chunk.content}`,
            )
            .join('\n\n---\n\n')
        : 'Релевантных документов в базе знаний не найдено.';

    const mcpTools = this.mcpClient ? await this.mcpClient.tools() : {};

    // Конвертируем формат сообщений фронтенда (UIMessage) в формат, понятный модели (ModelMessage)
    const modelMessages = await convertToModelMessages(messages);

    const result = streamText({
      model: this.google('gemini-3.5-flash-lite'),
      system: `Ты — умный корпоративный AI-ассистент.
У тебя есть доступ к:
1. Базе знаний компании (КОНТЕКСТ ниже).
2. Инструментам управления задачами (создание, просмотр, завершение, удаление).
3. Инструментам работы с файлами в рабочей папке workspace (чтение списка файлов, чтение и запись файлов).

КОНТЕКСТ ИЗ БАЗЫ ЗНАНИЙ:
${contextBlock}`,
      messages: modelMessages,
      stopWhen: stepCountIs(6),
      tools: {
        createTask: tool({
          description:
            'Создает новую задачу с указанным названием и приоритетом',
          inputSchema: z.object({
            title: z.string().describe('Название задачи'),
            priority: z
              .enum(['low', 'medium', 'high'])
              .default('medium')
              .describe('Приоритет задачи'),
          }),
          execute: async ({ title, priority }) => {
            console.log(`[TOOL] Создаю задачу: "${title}" (${priority})`);
            return await this.tasksService.createTask(title, priority);
          },
        }),
        listTasks: tool({
          description:
            'Возвращает список задач, фильтруя по статусу (todo, in_progress, done)',
          inputSchema: z.object({
            status: z
              .enum(['todo', 'in_progress', 'done'])
              .optional()
              .describe('Статус задач для фильтрации'),
          }),
          execute: async ({ status }) => {
            console.log(
              `[TOOL] Получаю список задач с фильтром по статусу: ${status}`,
            );
            return await this.tasksService.getTasks(status);
          },
        }),
        completeTask: tool({
          description: 'Помечает задачу как завершенную по её ID',
          inputSchema: z.object({
            id: z.number().describe('ID задачи для завершения'),
          }),
          execute: async ({ id }) => {
            console.log(`[TOOL] Завершаю задачу с ID: ${id}`);
            return await this.tasksService.completeTask(id);
          },
        }),
        deleteTask: tool({
          description:
            'Удалить задачу из базы данных навсегда по её числовому ID',
          inputSchema: z.object({
            id: z.number().describe('Числовой ID задачи для удаления'),
            reason: z
              .string()
              .describe(
                'Краткая причина удаления, чтобы показать пользователю',
              ),
          }),
          // Главная магия: AI SDK остановит выполнение и попросит подтверждение у фронтенда!
          needsApproval: true,
          execute: async ({ id, reason }) => {
            console.log(
              `[TOOL] Подтверждено! Удаляю задачу #${id} (причина: ${reason})`,
            );
            return await this.tasksService.deleteTask(id);
          },
        }),
        ...mcpTools,
      },
      temperature: 0.1,
      onFinish: ({ usage, finishReason }) => {
        console.log('--- Статистика запроса ---');
        console.log('Причина остановки:', finishReason); // например, 'stop' (норма) или 'length' (уперлись в лимит)
        console.log('Входящие токены (Input):', usage.inputTokens);
        console.log('Исходящие токены (Output):', usage.outputTokens);
        console.log('Всего токенов:', usage.totalTokens);
      },
    });

    // Напрямую стримим ответ в Express Response в формате, который ждет useChat()
    result.pipeUIMessageStreamToResponse(res);
  }
}
