import 'dotenv/config';
import { createPool, createSqlTag } from 'slonik';
import { createPgDriverFactory } from '@slonik/pg-driver';
import bcrypt from 'bcryptjs';

const sql = createSqlTag({});

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  const driverFactory = createPgDriverFactory();
  const pool = await createPool(databaseUrl, { driverFactory });

  await pool.transaction(async (tx) => {
    // Initial admin user (password: admin123!)
    const adminPasswordHash = await bcrypt.hash('admin123!', 12);
    await tx.query(sql.unsafe`
      INSERT INTO admin_users (username, password_hash, display_name)
      VALUES ('admin', ${adminPasswordHash}, 'System Administrator')
      ON CONFLICT (username) DO NOTHING
    `);
    console.log('Admin user created (username: admin, password: admin123!)');

    // Categories
    const babyCareId = await tx.oneFirst(sql.unsafe`
      INSERT INTO categories (name, slug, sort_order)
      VALUES ('Baby Care', 'baby-care', 0)
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `);

    const pacifiersId = await tx.oneFirst(sql.unsafe`
      INSERT INTO categories (name, slug, parent_id, sort_order)
      VALUES ('Pacifiers', 'pacifiers', ${babyCareId as string}, 0)
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `);

    await tx.oneFirst(sql.unsafe`
      INSERT INTO categories (name, slug, parent_id, sort_order)
      VALUES ('Bottles', 'bottles', ${babyCareId as string}, 1)
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `);

    // Criteria definitions
    const colorId = await tx.oneFirst(sql.unsafe`
      INSERT INTO criteria_definitions (name, slug, value_type, value_config, sort_order)
      VALUES ('Color', 'color', 'color', ${sql.jsonb({ format: 'hex' })}, 0)
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `);

    const sizeId = await tx.oneFirst(sql.unsafe`
      INSERT INTO criteria_definitions (name, slug, value_type, value_config, sort_order)
      VALUES ('Size', 'size', 'string', ${sql.jsonb({ options: ['S', 'M', 'L'] })}, 1)
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `);

    const materialId = await tx.oneFirst(sql.unsafe`
      INSERT INTO criteria_definitions (name, slug, value_type, value_config, sort_order)
      VALUES ('Material', 'material', 'string', ${sql.jsonb({ options: ['Latex', 'Silicone'] })}, 2)
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `);

    // Product group
    const groupId = await tx.oneFirst(sql.unsafe`
      INSERT INTO product_groups (category_id, name, slug, description)
      VALUES (${pacifiersId as string}, 'Pacifier X', 'pacifier-x', 'Premium orthodontic pacifier with natural feel')
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `);

    // Assign criteria to group
    for (const [i, critId] of [colorId, sizeId, materialId].entries()) {
      await tx.query(sql.unsafe`
        INSERT INTO product_group_criteria (product_group_id, criteria_definition_id, sort_order)
        VALUES (${groupId as string}, ${critId as string}, ${i})
        ON CONFLICT (product_group_id, criteria_definition_id) DO NOTHING
      `);
    }

    // Product variants: 2 colors x 3 sizes, all Latex
    const colors = [
      { hex: '#FF6B9D', label: 'Rose' },
      { hex: '#87CEEB', label: 'Sky Blue' },
    ];
    const sizes = ['S', 'M', 'L'];
    const basePrices: Record<string, number> = { S: 8.99, M: 9.99, L: 10.99 };

    for (const color of colors) {
      for (const size of sizes) {
        const skuColor = color.label.replace(/\s+/g, '').toUpperCase().slice(0, 4);
        const sku = `PAC-X-${skuColor}-${size}`;
        const name = `Pacifier X - ${color.label} - ${size}`;

        const productId = await tx.oneFirst(sql.unsafe`
          INSERT INTO products (product_group_id, sku, name, price, stock_qty, is_active)
          VALUES (${groupId as string}, ${sku}, ${name}, ${basePrices[size]}, ${Math.floor(Math.random() * 100) + 10}, TRUE)
          ON CONFLICT (sku) DO UPDATE SET name = EXCLUDED.name
          RETURNING id
        `);

        // Color criteria value
        await tx.query(sql.unsafe`
          INSERT INTO product_criteria_values (product_id, criteria_definition_id, value)
          VALUES (${productId as string}, ${colorId as string}, ${sql.jsonb({ hex: color.hex, label: color.label })})
          ON CONFLICT (product_id, criteria_definition_id) DO UPDATE SET value = EXCLUDED.value
        `);

        // Size criteria value
        await tx.query(sql.unsafe`
          INSERT INTO product_criteria_values (product_id, criteria_definition_id, value)
          VALUES (${productId as string}, ${sizeId as string}, ${sql.jsonb({ value: size })})
          ON CONFLICT (product_id, criteria_definition_id) DO UPDATE SET value = EXCLUDED.value
        `);

        // Material criteria value
        await tx.query(sql.unsafe`
          INSERT INTO product_criteria_values (product_id, criteria_definition_id, value)
          VALUES (${productId as string}, ${materialId as string}, ${sql.jsonb({ value: 'Latex' })})
          ON CONFLICT (product_id, criteria_definition_id) DO UPDATE SET value = EXCLUDED.value
        `);
      }
    }

    console.log('Seed data inserted successfully.');
  });

  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
