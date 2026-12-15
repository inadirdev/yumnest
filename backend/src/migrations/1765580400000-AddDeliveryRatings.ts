import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDeliveryRatings1765580400000 implements MigrationInterface {
  name = 'AddDeliveryRatings1765580400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "delivery_ratings" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "order_id" uuid NOT NULL,
        "customer_id" uuid NOT NULL,
        "delivery_person_id" uuid NOT NULL,
        "rating" smallint NOT NULL,
        "comment" varchar(500),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_delivery_ratings" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_delivery_ratings_order" UNIQUE ("order_id"),
        CONSTRAINT "CHK_delivery_ratings_rating_range" CHECK ("rating" >= 1 AND "rating" <= 5),
        CONSTRAINT "FK_delivery_ratings_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id"),
        CONSTRAINT "FK_delivery_ratings_customer" FOREIGN KEY ("customer_id") REFERENCES "users"("id"),
        CONSTRAINT "FK_delivery_ratings_rider" FOREIGN KEY ("delivery_person_id") REFERENCES "users"("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_delivery_ratings_rider"
      ON "delivery_ratings" ("delivery_person_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "delivery_ratings"');
  }
}
