import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPlatformFeatures1765700000000 implements MigrationInterface {
  name = 'AddPlatformFeatures1765700000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "restaurants"
      ADD COLUMN IF NOT EXISTS "approval_status" varchar(20) NOT NULL DEFAULT 'APPROVED'
    `);
    await queryRunner.query(`
      ALTER TABLE "restaurants"
      ADD COLUMN IF NOT EXISTS "opens_at" time
    `);
    await queryRunner.query(`
      ALTER TABLE "restaurants"
      ADD COLUMN IF NOT EXISTS "closes_at" time
    `);
    await queryRunner.query(`
      ALTER TABLE "restaurants"
      ADD COLUMN IF NOT EXISTS "latitude" numeric(9,6)
    `);
    await queryRunner.query(`
      ALTER TABLE "restaurants"
      ADD COLUMN IF NOT EXISTS "longitude" numeric(9,6)
    `);
    await queryRunner.query(`
      ALTER TABLE "offers"
      ADD COLUMN IF NOT EXISTS "code" varchar(40)
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_offers_code"
      ON "offers" ("code")
      WHERE "code" IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "restaurant_tables" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "restaurant_id" uuid NOT NULL,
        "label" varchar(40) NOT NULL,
        "qr_token" varchar(64) NOT NULL,
        "seats" integer NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_restaurant_tables" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_restaurant_tables_token" UNIQUE ("qr_token"),
        CONSTRAINT "UQ_restaurant_tables_label" UNIQUE ("restaurant_id", "label"),
        CONSTRAINT "CHK_restaurant_tables_seats" CHECK ("seats" > 0),
        CONSTRAINT "FK_restaurant_tables_restaurant" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "reservations"
      ADD COLUMN IF NOT EXISTS "table_id" uuid
    `);
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'FK_reservations_table'
        ) THEN
          ALTER TABLE "reservations"
          ADD CONSTRAINT "FK_reservations_table"
          FOREIGN KEY ("table_id") REFERENCES "restaurant_tables"("id") ON DELETE SET NULL;
        END IF;
      END $$
    `);
    await queryRunner.query(`
      ALTER TABLE "orders"
      ADD COLUMN IF NOT EXISTS "offer_id" uuid
    `);
    await queryRunner.query(`
      ALTER TABLE "orders"
      ADD COLUMN IF NOT EXISTS "promo_code" varchar(40)
    `);
    await queryRunner.query(`
      ALTER TABLE "orders"
      ADD COLUMN IF NOT EXISTS "table_id" uuid
    `);
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'FK_orders_offer'
        ) THEN
          ALTER TABLE "orders"
          ADD CONSTRAINT "FK_orders_offer"
          FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE SET NULL;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'FK_orders_table'
        ) THEN
          ALTER TABLE "orders"
          ADD CONSTRAINT "FK_orders_table"
          FOREIGN KEY ("table_id") REFERENCES "restaurant_tables"("id") ON DELETE SET NULL;
        END IF;
      END $$
    `);
    await queryRunner.query(`
      ALTER TABLE "reviews"
      ADD COLUMN IF NOT EXISTS "order_id" uuid
    `);
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'FK_reviews_order'
        ) THEN
          ALTER TABLE "reviews"
          ADD CONSTRAINT "FK_reviews_order"
          FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL;
        END IF;
      END $$
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notifications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "subject" varchar(200) NOT NULL,
        "body" text NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notifications" PRIMARY KEY ("id"),
        CONSTRAINT "FK_notifications_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_notifications_user_created_at"
      ON "notifications" ("user_id", "created_at")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "notifications"');
    await queryRunner.query(
      'ALTER TABLE "reviews" DROP CONSTRAINT IF EXISTS "FK_reviews_order"',
    );
    await queryRunner.query(
      'ALTER TABLE "reviews" DROP COLUMN IF EXISTS "order_id"',
    );
    await queryRunner.query(
      'ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "FK_orders_table"',
    );
    await queryRunner.query(
      'ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "FK_orders_offer"',
    );
    await queryRunner.query(
      'ALTER TABLE "orders" DROP COLUMN IF EXISTS "table_id"',
    );
    await queryRunner.query(
      'ALTER TABLE "orders" DROP COLUMN IF EXISTS "promo_code"',
    );
    await queryRunner.query(
      'ALTER TABLE "orders" DROP COLUMN IF EXISTS "offer_id"',
    );
    await queryRunner.query(
      'ALTER TABLE "reservations" DROP CONSTRAINT IF EXISTS "FK_reservations_table"',
    );
    await queryRunner.query(
      'ALTER TABLE "reservations" DROP COLUMN IF EXISTS "table_id"',
    );
    await queryRunner.query('DROP TABLE IF EXISTS "restaurant_tables"');
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_offers_code"');
    await queryRunner.query(
      'ALTER TABLE "offers" DROP COLUMN IF EXISTS "code"',
    );
    await queryRunner.query(
      'ALTER TABLE "restaurants" DROP COLUMN IF EXISTS "longitude"',
    );
    await queryRunner.query(
      'ALTER TABLE "restaurants" DROP COLUMN IF EXISTS "latitude"',
    );
    await queryRunner.query(
      'ALTER TABLE "restaurants" DROP COLUMN IF EXISTS "closes_at"',
    );
    await queryRunner.query(
      'ALTER TABLE "restaurants" DROP COLUMN IF EXISTS "opens_at"',
    );
    await queryRunner.query(
      'ALTER TABLE "restaurants" DROP COLUMN IF EXISTS "approval_status"',
    );
  }
}
