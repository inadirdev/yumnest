import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let healthController: HealthController;
  let query: jest.Mock;

  beforeEach(async () => {
    query = jest.fn();
    const app: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: DataSource, useValue: { query } }],
    }).compile();

    healthController = app.get<HealthController>(HealthController);
  });

  it('reports the database as connected when the health query succeeds', async () => {
    await expect(healthController.getHealth()).resolves.toEqual({
      application: 'running',
      database: 'connected',
    });
    expect(query).toHaveBeenCalledWith('SELECT 1');
  });

  it('reports the database as disconnected when the health query fails', async () => {
    query.mockRejectedValue(new Error('database unavailable'));

    await expect(healthController.getHealth()).resolves.toEqual({
      application: 'running',
      database: 'disconnected',
    });
  });
});
