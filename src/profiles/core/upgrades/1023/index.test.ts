/**
 * Upgrade 1023 tests.
 * @module profiles/core/upgrades/1023/index.test
 */

// External imports
import { describe, expect, it } from 'vitest';

// Internal imports
import '../../../../app';
import { init, types } from './index';

describe('Upgrade 1023', () => {
  it('should add the seo behavior and enable it on Page, Event and Site', async () => {
    const trx = global.txn!;

    // Set the behaviors and the types as they were before
    await trx('behavior').where({ id: 'seo' }).delete();
    const before: Record<string, string[]> = {};
    for (const id of types) {
      const type = await trx('type').where({ id }).first();
      before[id] = type.schema.behaviors.filter(
        (behavior: string) => behavior !== 'seo',
      );
      await trx('type')
        .where({ id })
        .update({ schema: { ...type.schema, behaviors: before[id] } });
    }

    await init(trx);
    // Running it again changes nothing
    await init(trx);

    const behavior = await trx('behavior').where({ id: 'seo' }).first();
    expect(Object.keys(behavior.schema.properties)).toContain('seo_noindex');
    for (const id of types) {
      const type = await trx('type').where({ id }).first();
      expect(type.schema.behaviors).toStrictEqual([...before[id], 'seo']);
      expect(type._schema.properties).toHaveProperty('seo_title');
    }
  });
});
