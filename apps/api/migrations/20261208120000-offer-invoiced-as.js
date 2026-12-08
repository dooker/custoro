"use strict";

// An offer that was accepted had to be typed in again as an invoice, line by line: the app could
// only switch the offer itself to an invoice, which gave up the offer as it was sent and kept its
// old number and date (issue 59).
//
// An offer can now be made into a new invoice, with the next invoice number, today's date and the
// offer's lines. The offer stays as it was and points to that invoice: this adds the column
// invoices.invoiced_as, NULL for every row that exists (no offer has been made into an invoice
// yet), its unique key (one invoice per offer, and the index the foreign key needs) and the
// foreign key to the invoice, within the same company.
//
// Every step checks what exists first, so this is safe on a fresh install (db/01-schema.sql
// already has the change) and on a second run, on MySQL 8.4 and MariaDB 11.4. Nothing to refuse:
// the new column starts empty.

const { addIndexIfMissing, getColumn, hasForeignKey } = require("../config/migrationHelpers");

exports.up = async (db) => {
    if (!(await getColumn(db, "invoices", "invoiced_as"))) {
        await db.runSql(`ALTER TABLE invoices ADD COLUMN invoiced_as INT DEFAULT NULL;`);
    }

    await addIndexIfMissing(
        db,
        "invoices",
        "uq_invoices_invoiced_as",
        "UNIQUE KEY uq_invoices_invoiced_as (tenant_id, invoiced_as)"
    );

    if (!(await hasForeignKey(db, "invoices", "fk_invoices_invoiced_as"))) {
        await db.runSql(`
            ALTER TABLE invoices
                ADD CONSTRAINT fk_invoices_invoiced_as FOREIGN KEY (tenant_id, invoiced_as)
                    REFERENCES invoices (tenant_id, id) ON DELETE RESTRICT;
        `);
    }
};

// Not reversible on purpose: dropping the column would lose which invoice each offer became, and
// on fresh installs the column belongs to the base schema.
exports.down = async () => {};

exports._meta = {
    version: 1
};
