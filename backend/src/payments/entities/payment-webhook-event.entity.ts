import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Payment } from './payment.entity';

export enum PaymentWebhookProcessingStatus {
  RECEIVED = 'RECEIVED',
  PROCESSING = 'PROCESSING',
  PROCESSED = 'PROCESSED',
}

@Entity('payment_webhook_events')
@Index('IDX_payment_webhook_events_status_received', [
  'processingStatus',
  'receivedAt',
])
export class PaymentWebhookEvent {
  @PrimaryColumn({ name: 'event_id', type: 'varchar', length: 128 })
  eventId!: string;

  @ManyToOne(() => Payment, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'payment_id' })
  payment!: Relation<Payment>;

  @Column({ name: 'event_type', type: 'varchar', length: 64 })
  eventType!: string;

  @Column({ name: 'amount_paisa', type: 'numeric', precision: 20, scale: 0, nullable: true })
  amountPaisa!: string | null;

  @Column({ type: 'varchar', length: 3, nullable: true })
  currency!: string | null;

  @Column({
    name: 'processing_status',
    type: 'varchar',
    length: 16,
    default: PaymentWebhookProcessingStatus.RECEIVED,
  })
  processingStatus!: PaymentWebhookProcessingStatus;

  @Column({ name: 'processing_started_at', type: 'timestamptz', nullable: true })
  processingStartedAt!: Date | null;

  @Column({ name: 'processed_at', type: 'timestamptz', nullable: true })
  processedAt!: Date | null;

  @CreateDateColumn({ name: 'received_at', type: 'timestamptz' })
  receivedAt!: Date;
}