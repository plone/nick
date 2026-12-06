/**
 * Action seed tests.
 * @module seeds/action/action.test
 */

// External imports
import { describe, expect, it } from 'vitest';
import path from 'path';

// Internal imports
import '../../app';
import { seedAction } from './action';

describe('Action seed', () => {
  it('should seed a profile with only some categories', async () => {
    const trx = global.txn!;
    await trx('action').where({ id: 'redirection' }).delete();

    await seedAction(
      trx,
      path.resolve(__dirname, '../../profiles/core/upgrades/1021'),
    );

    const action = await trx('action').where({ id: 'redirection' }).first();
    expect(action).toMatchObject({
      category: 'object_buttons',
      title: 'URL management',
      permission: 'Modify',
      order: 5,
    });
  });
});
