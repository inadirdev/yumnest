import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { Notification } from './entities/notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepository: Repository<Notification>,
  ) {}

  async notify(userId: string | null | undefined, subject: string, body: string) {
    if (!userId) return;
    const saved = await this.notificationsRepository.save(
      this.notificationsRepository.create({
        user: { id: userId },
        subject: subject.slice(0, 200),
        body,
      }),
    );
    if (process.env.SMTP_HOST?.trim()) {
      await this.sendEmail(userId, subject, body);
    }
    return saved;
  }

  async listMine(userId: string) {
    const rows = await this.notificationsRepository.find({
      where: { user: { id: userId } },
      order: { createdAt: 'DESC' },
      take: 30,
    });
    return rows.map((row) => ({
      id: row.id,
      subject: row.subject,
      body: row.body,
      createdAt: row.createdAt,
    }));
  }

  private async sendEmail(userId: string, subject: string, body: string) {
    try {
      const nodemailer = (await import('nodemailer')) as {
        createTransport: (options: object) => {
          sendMail: (message: object) => Promise<unknown>;
        };
      };
      const user = await this.notificationsRepository.manager.findOne(User, {
        where: { id: userId },
      });
      if (!user) return;
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 587),
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
          : undefined,
      });
      await transport.sendMail({
        from: process.env.SMTP_FROM ?? 'Yumnest <noreply@yumnest.local>',
        to: user.email,
        subject,
        text: body,
      });
    } catch {
      // The in-app notification is already saved when email is unavailable.
    }
  }
}
