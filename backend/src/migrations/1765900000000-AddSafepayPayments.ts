import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSafepayPayments1765900000000 implements MigrationInterface {
  name = 'AddSafepayPayments1765900000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "CHK_orders_payment_method"
    `);
    await queryRunner.query(`
      ALTER TABLE "orders"
      ADD CONSTRAINT "CHK_orders_payment_method"
      CHECK ("payment_method" IS NULL OR "payment_method" IN ('CASH_ON_DELIVERY', 'ONLINE_CARD'))
    `);
    await queryRunner.query(`
      CREATE TABLE "payments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "order_id" uuid NOT NULL,
        "customer_id" uuid NOT NULL,
        "amount" numeric(12,2) NOT NULL,
        "currency" varchar(3) NOT NULL DEFAULT 'PKR',
        "payment_method" varchar(32) NOT NULL,
        "payment_status" varchar(16) NOT NULL,
        "gateway" varchar(32) NOT NULL,
        "gateway_reference" varchar(128),
        "idempotency_key" varchar(64) NOT NULL,
        "request_fingerprint" char(64) NOT NULL,
        "paid_at" timestamptz,
        "failed_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_payments" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_payments_amount_nonnegative" CHECK ("amount" >= 0),
        CONSTRAINT "CHK_payments_currency" CHECK ("currency" = 'PKR'),
        CONSTRAINT "CHK_payments_status" CHECK ("payment_status" IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED', 'REFUNDED')),
        CONSTRAINT "CHK_payments_method" CHECK ("payment_method" IN ('CASH_ON_DELIVERY', 'ONLINE_CARD')),
        CONSTRAINT "FK_payments_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_payments_customer" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_payments_customer_idempotency"
      ON "payments" ("customer_id", "idempotency_key")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_payments_gateway_reference"
      ON "payments" ("gateway", "gateway_reference")
      WHERE "gateway_reference" IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_payments_order_created_at"
      ON "payments" ("order_id", "created_at")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_payments_status_created_at"
      ON "payments" ("payment_status", "created_at")
    `);
    await queryRunner.query(`
      CREATE TABLE "payment_webhook_events" (
        "event_id" varchar(128) NOT NULL,
        "payment_id" uuid NOT NULL,
        "event_type" varchar(64) NOT NULL,
        "amount_paisa" numeric(20,0),
        "currency" varchar(3),
        "processing_status" varchar(16) NOT NULL DEFAULT 'RECEIVED',
        "processing_started_at" timestamptz,
        "processed_at" timestamptz,
        "received_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_payment_webhook_events" PRIMARY KEY ("event_id"),
        CONSTRAINT "FK_payment_webhook_events_payment" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_payment_webhook_events_status_received"
      ON "payment_webhook_events" ("processing_status", "received_at")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const [{ count }] = await queryRunner.query(
      `SELECT COUNT(*)::int AS count FROM "payments"`,
    );
    if (Number(count) > 0) {
      throw new Error(
        'Cannot roll back Safepay payments while payment records exist; preserve the financial audit data.',
      );
    }
    await queryRunner.query('DROP TABLE "payment_webhook_events"');
    await queryRunner.query('DROP TABLE "payments"');
    await queryRunner.query(`
      ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "CHK_orders_payment_method"
    `);
    await queryRunner.query(`
      ALTER TABLE "orders"
      ADD CONSTRAINT "CHK_orders_payment_method"
      CHECK ("payment_method" IS NULL OR "payment_method" = 'CASH_ON_DELIVERY')
    `);
  }
}