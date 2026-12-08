import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { embed, embedMany } from 'ai';
import { Pool } from 'pg';

@Injectable()
export class KnowledgeService {
  private google;
  private pool: Pool;

  constructor(private configService: ConfigService) {
    this.google = createGoogleGenerativeAI({
      apiKey: this.configService.get<string>('GOOGLE_GENERATIVE_AI_API_KEY'),
    });
    this.pool = new Pool({
      connectionString:
        'postgresql://postgres:password@localhost:5433/ai_knowledge',
    });
  }

  async createDocumentRecord(filename: string): Promise<number> {
    const res = await this.pool.query(
      'INSERT INTO knowledge_documents (filename,status) VALUES ($1,$2) RETURNING id',
      [filename, 'processing'],
    );
    return res.rows[0].id;
  }

  async onModuleInit() {
    // Проверяем соединение с базой данных при инициализации модуля
    try {
      await this.pool.query('SELECT NOW()');
      console.log('Connected to PostgreSQL database successfully.');
    } catch (error) {
      console.error('Error connecting to PostgreSQL database:', error);
    }
  }

  private chunkText(text: string, chunkSize = 500, overlap = 100): string[] {
    const chunks: string[] = [];
    let start = 0;
    while (start < text.length) {
      const end = start + chunkSize;
      chunks.push(text.slice(start, end).trim());
      start += chunkSize - overlap;
    }
    return chunks.filter((chunk) => chunk.length > 0);
  }

  async addDocument(text: string, source: string) {
    const chunks = this.chunkText(text);
    const { embeddings } = await embedMany({
      model: this.google.textEmbeddingModel('gemini-embedding-001'),
      values: chunks,
      providerOptions: {
        google: {
          outputDimensionality: 768,
          taskType: 'RETRIEVAL_DOCUMENT',
        },
      },
    });

    for (let i = 0; i < chunks.length; i++) {
      const vectorString = `[${embeddings[i].join(',')}]`; // Преобразуем массив в строку
      await this.pool.query(
        'INSERT INTO knowledge_chunks (content, metadata, embedding) VALUES ($1, $2, $3)',
        [chunks[i], JSON.stringify({ source }), vectorString],
      );
    }
    return { savedChunks: chunks.length };
  }

  async searchSimilar(query: string, limit = 3, minSimilarity = 0.65) {
    const { embedding } = await embed({
      model: this.google.textEmbeddingModel('gemini-embedding-001'),
      value: query,
      providerOptions: {
        google: {
          outputDimensionality: 768,
          taskType: 'RETRIEVAL_DOCUMENT',
        },
      },
    });

    const vectorString = `[${embedding.join(',')}]`; // Преобразуем массив в строку
    const result = await this.pool.query(
      `SELECT id, content, metadata,1 -
        (embedding <=> $1::vector) AS similarity
        FROM knowledge_chunks
        WHERE 1 - (embedding <=> $1::vector) >= $3
        ORDER BY embedding <=> $1::vector
        LIMIT $2`,
      [vectorString, limit, minSimilarity],
    );
    return result.rows;
  }
}
