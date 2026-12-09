/**
 * Upgrade 1024 tests.
 * @module profiles/core/upgrades/1024/index.test
 */

// External imports
import { describe, expect, it } from 'vitest';

// Internal imports
import '../../../../app';
import { init } from './index';

describe('Upgrade 1024', () => {
  it('should fill the relations index and remove the is referencing index', async () => {
    const trx = global.txn!;

    // Set the catalog as it was before
    await trx.raw(
      'ALTER TABLE catalog ADD COLUMN "_isReferencing" uuid[], DROP COLUMN "_relations"',
    );
    await trx.raw('ALTER TABLE catalog ADD COLUMN "_relations" jsonb');
    await trx('index').insert({
      id: '_isReferencing',
      name: 'isReferencing',
      type: 'uuid[]',
      attr: 'isReferencing',
      metadata: false,
      enabled: false,
    });

    await init(trx);

    // The relations of the documents are indexed with their field
    const events = await trx('document').where({ path: '/events' }).first();
    const news = await trx('document').where({ path: '/news' }).first();
    const row = await trx('catalog').where({ document: events.uuid }).first();
    expect(row._relations).toEqual([
      { field: 'relatedItems', target: news.uuid },
    ]);
    const none = await trx('catalog').where({ document: news.uuid }).first();
    expect(none._relations).toEqual([]);

    // The is referencing index is gone
    expect(await trx('index').where({ id: '_isReferencing' })).toEqual([]);
    const columns = await trx('information_schema.columns')
      .where({ table_name: 'catalog', column_name: '_isReferencing' })
      .select('column_name');
    expect(columns).toEqual([]);
  });
});
