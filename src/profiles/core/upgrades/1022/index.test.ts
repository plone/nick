/**
 * Upgrade 1022 tests.
 * @module profiles/core/upgrades/1022/index.test
 */

// External imports
import { describe, expect, it } from 'vitest';

// Internal imports
import { init, renames } from './index';

describe('Upgrade 1022', () => {
  it("should use Plone's field names in the mail control panel", async () => {
    const trx = global.txn!;
    const controlpanel = await trx('controlpanel')
      .where({ id: 'mail' })
      .first();

    // Set the mail control panel as it was before
    const old = Object.fromEntries(
      Object.entries(renames).map(([key, value]) => [value, key]),
    );
    const rename = (object: Record<string, any>) =>
      Object.fromEntries(
        Object.entries(object).map(([key, value]) => [old[key] || key, value]),
      );
    const { schema } = controlpanel;
    await trx('controlpanel')
      .where({ id: 'mail' })
      .update({
        schema: {
          ...schema,
          fieldsets: schema.fieldsets.map((fieldset: any) => ({
            ...fieldset,
            fields: fieldset.fields.map((field: string) => old[field] || field),
          })),
          properties: rename(schema.properties),
          required: schema.required.map((field: string) => old[field] || field),
        },
        data: {
          ...rename(controlpanel.data),
          host: 'mail.example.com',
          pass: 'secret',
        },
      });

    await init(trx);

    const upgraded = await trx('controlpanel').where({ id: 'mail' }).first();
    expect(upgraded.data).toMatchObject({
      smtp_host: 'mail.example.com',
      smtp_pass: 'secret',
      smtp_port: controlpanel.data.smtp_port,
      smtp_userid: controlpanel.data.smtp_userid,
      email_from_address: controlpanel.data.email_from_address,
    });
    expect(upgraded.data).not.toHaveProperty('host');
    expect(upgraded.schema.fieldsets).toStrictEqual(schema.fieldsets);
    expect(upgraded.schema.required).toStrictEqual(schema.required);
    expect(Object.keys(upgraded.schema.properties)).toStrictEqual(
      Object.keys(schema.properties),
    );
  });
});
