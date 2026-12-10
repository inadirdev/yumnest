import { Controller, Get } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Controller('health')
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async getHealth(): Promise<{
    application: 'running';
    database: 'connected' | 'disconnected';
  }> {
    try {
      await this.dataSource.query('SELECT 1');
      return { application: 'running', database: 'connected' };
    } catch {
      return { application: 'running', database: 'disconnected' };
    }
  }
}
