import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRecommendationEvents1765800000000 implements MigrationInterface {
  name = 'AddRecommendationEvents1765800000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "recommendation_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "menu_item_id" uuid NOT NULL,
        "event_type" varchar(20) NOT NULL,
        "score" numeric(6,4),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_recommendation_events" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_recommendation_events_type" CHECK (
          "event_type" IN ('IMPRESSION', 'CLICK', 'ADD_TO_CART')
        ),
        CONSTRAINT "FK_recommendation_events_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_recommendation_events_menu_item" FOREIGN KEY ("menu_item_id")
          REFERENCES "menu_items"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_recommendation_events_user_created"
      ON "recommendation_events" ("user_id", "created_at")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP TABLE IF EXISTS "recommendation_events"',
    );
  }
}
