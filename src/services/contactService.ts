import { createSqlTag, type DatabasePool } from 'slonik';
import { contactRowSchema, type ContactRow } from '../schemas/contactSchema.js';
import type { ContactKind } from '../constants/contacts.js';

const sql = createSqlTag({});

export async function listContacts(pool: DatabasePool) {
  const rows = await pool.any(
    sql.type(contactRowSchema)`SELECT * FROM contacts ORDER BY sort_order, kind`
  );
  return rows.map(toContact);
}

/**
 * What the storefront gets: visible rows only, and never a blank one — an
 * empty value would render as a dead link in the footer.
 */
export async function listVisibleContacts(pool: DatabasePool) {
  const rows = await pool.any(
    sql.type(contactRowSchema)`
      SELECT * FROM contacts
      WHERE is_visible = TRUE AND value <> ''
      ORDER BY sort_order, kind
    `
  );
  return rows.map(({ kind, value }) => ({ kind, value }));
}

export async function updateContact(
  pool: DatabasePool,
  kind: ContactKind,
  data: { value?: string; isVisible?: boolean }
) {
  const existing = await pool.one(
    sql.type(contactRowSchema)`SELECT * FROM contacts WHERE kind = ${kind}`
  );

  const row = await pool.one(
    sql.type(contactRowSchema)`
      UPDATE contacts SET
        value = ${data.value !== undefined ? data.value.trim() : existing.value},
        is_visible = ${data.isVisible ?? existing.is_visible},
        updated_at = NOW()
      WHERE kind = ${kind}
      RETURNING *
    `
  );

  return toContact(row);
}

function toContact(row: ContactRow) {
  return {
    id: row.id,
    kind: row.kind,
    value: row.value,
    isVisible: row.is_visible,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
