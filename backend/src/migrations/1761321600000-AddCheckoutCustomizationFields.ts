import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCheckoutCustomizationFields1761321600000
  implements MigrationInterface
{
  name = 'AddCheckoutCustomizationFields1761321600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "menu_items"
      ADD COLUMN IF NOT EXISTS "customization_groups" jsonb NOT NULL DEFAULT '[]'::jsonb
    `);
    await queryRunner.query(`
      ALTER TABLE "orders"
      ADD COLUMN IF NOT EXISTS "contact_phone" varchar(32) NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "orders"
      ADD COLUMN IF NOT EXISTS "payment_method" varchar(32) NULL
    `);

    const constraints = (await queryRunner.query(`
      SELECT pg_get_constraintdef(oid) AS "definition"
      FROM pg_constraint
      WHERE conrelid = '"orders"'::regclass
        AND conname = 'CHK_orders_payment_method'
    `)) as Array<{ definition: string }>;

    if (constraints.length === 0) {
      await queryRunner.query(`
        ALTER TABLE "orders"
        ADD CONSTRAINT "CHK_orders_payment_method"
        CHECK ("payment_method" IS NULL OR "payment_method" = 'CASH_ON_DELIVERY')
      `);
    } else if (
      !constraints[0].definition.includes('payment_method') ||
      !constraints[0].definition.includes('CASH_ON_DELIVERY') ||
      !constraints[0].definition.includes('IS NULL')
    ) {
      throw new Error('Existing payment method constraint is incompatible.');
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const [{ hasData }] = (await queryRunner.query(`
      SELECT
        EXISTS (
          SELECT 1 FROM "menu_items"
          WHERE "customization_groups" <> '[]'::jsonb
        ) OR EXISTS (
          SELECT 1 FROM "orders"
          WHERE "contact_phone" IS NOT NULL OR "payment_method" IS NOT NULL
        ) AS "hasData"
    `)) as Array<{ hasData: boolean }>;

    if (hasData) {
      throw new Error(
        'Cannot revert checkout fields while customization or order contact/payment data exists.',
      );
    }

    await queryRunner.query(
      'ALTER TABLE "orders" DROP CONSTRAINT "CHK_orders_payment_method"',
    );
    await queryRunner.query(
      'ALTER TABLE "orders" DROP COLUMN "payment_method"',
    );
    await queryRunner.query('ALTER TABLE "orders" DROP COLUMN "contact_phone"');
    await queryRunner.query(
      'ALTER TABLE "menu_items" DROP COLUMN "customization_groups"',
    );
  }
}
