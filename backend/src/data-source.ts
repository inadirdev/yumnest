import { DataSource } from 'typeorm';
import { join } from 'node:path';

function requiredEnvironmentValue(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required database setting: ${name}`);
  }
  return value;
}

const dataSource = new DataSource({
  type: 'postgres',
  host: requiredEnvironmentValue('DB_HOST'),
  port: Number(requiredEnvironmentValue('DB_PORT')),
  username: requiredEnvironmentValue('DB_USERNAME'),
  password: requiredEnvironmentValue('DB_PASSWORD'),
  database: requiredEnvironmentValue('DB_DATABASE'),
  entities: [],
  migrations: [join(__dirname, 'migrations', '*.js')],
  synchronize: false,
});

export default dataSource;
