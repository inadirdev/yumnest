import * as bcrypt from 'bcrypt';
import { stdin, stdout } from 'node:process';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { DataSource } from 'typeorm';
import { User, UserRole } from '../users/entities/user.entity';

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
  entities: [join(__dirname, '..', '**', '*.entity.js')],
  synchronize: false,
});

function readSecret(prompt: string): Promise<string> {
  if (!stdin.isTTY || !stdout.isTTY) {
    return Promise.reject(new Error('Run this command from a terminal.'));
  }

  stdout.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();

  return new Promise((resolve, reject) => {
    let value = '';

    const finish = (error?: Error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
      stdout.write('\n');
      if (error) reject(error);
      else resolve(value);
    };

    const onData = (key: Buffer) => {
      const character = key.toString('utf8');
      if (character === '\u0003') {
        finish(new Error('Canceled.'));
      } else if (character === '\r' || character === '\n') {
        finish();
      } else if (character === '\u007f' || character === '\b') {
        value = Array.from(value).slice(0, -1).join('');
        stdout.write('\b \b');
      } else if (character >= ' ' && character !== '\u007f') {
        value += character;
        stdout.write('*');
      }
    };

    stdin.on('data', onData);
  });
}

async function createInitialAdmin() {
  await dataSource.initialize();
  try {
    const input = createInterface({ input: stdin, output: stdout });
    let fullName: string;
    let email: string;
    try {
      fullName = (await input.question('Administrator full name: ')).trim();
      email = (await input.question('Administrator email: '))
        .trim()
        .toLowerCase();
    } finally {
      input.close();
    }

    const password = await readSecret('Password (minimum 8 characters): ');
    const confirmation = await readSecret('Confirm password: ');
    if (!fullName || fullName.length > 150) {
      throw new Error('Name must be between 1 and 150 characters.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
      throw new Error('Enter a valid email address.');
    }
    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      throw new Error(
        'Password must be at least 8 characters and no more than 72 UTF-8 bytes.',
      );
    }
    if (password !== confirmation) {
      throw new Error('Passwords do not match.');
    }

    await dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock($1)', [728004629]);
      const users = manager.getRepository(User);
      if (await users.findOneBy({ role: UserRole.ADMIN })) {
        throw new Error(
          'An administrator already exists; use the admin dashboard to add staff accounts.',
        );
      }
      if (await users.findOneBy({ email })) {
        throw new Error('That email is already registered.');
      }
      await users.save(
        users.create({
          fullName,
          email,
          password: await bcrypt.hash(password, 12),
          phone: null,
          role: UserRole.ADMIN,
          isActive: true,
        }),
      );
    });

    stdout.write(
      `Initial administrator created for ${email}. You can now sign in at /admin/login.\n`,
    );
  } finally {
    await dataSource.destroy();
  }
}

void createInitialAdmin().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Could not create the administrator.';
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});