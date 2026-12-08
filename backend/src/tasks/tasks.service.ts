import { Injectable } from '@nestjs/common';
import { Pool } from 'pg';

@Injectable()
export class TasksService {
  private pool: Pool;

  constructor() {
    this.pool = new Pool({
      connectionString:
        'postgresql://postgres:password@localhost:5433/ai_knowledge',
    });
  }

  async createTask(title: string, priority: 'low' | 'medium' | 'high') {
    const result = await this.pool.query(
      'INSERT INTO tasks (title, priority) VALUES ($1, $2) RETURNING *',
      [title, priority],
    );
    return result.rows[0];
  }

  async getTasks(status?: 'todo' | 'in_progress' | 'done') {
    if (status) {
      const res = await this.pool.query(
        'SELECT * FROM tasks WHERE status = $1 ORDER BY id DESC',
        [status],
      );
      return res.rows;
    }
    const res = await this.pool.query('SELECT * FROM tasks ORDER BY id DESC');
    return res.rows;
  }

  async completeTask(id: number) {
    const result = await this.pool.query(
      'UPDATE tasks SET status = $1 WHERE id = $2 RETURNING *',
      ['done', id],
    );
    return result.rows[0] || { error: `Задача с ID ${id} не найдена` };
  }
  async deleteTask(id: number) {
    const res = await this.pool.query(
      'DELETE FROM tasks WHERE id = $1 RETURNING *',
      [id],
    );
    return res.rows[0] || { error: `Задача с ID ${id} не найдена` };
  }
}
