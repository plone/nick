/**
 * Behaviors routes, like the `@behaviors` service of plone.restapi.
 * @module routes/behaviors/behaviors
 */

// Type imports
import type { Knex } from 'knex';
import type { Request } from '../../types';

// Internal imports
import { getBehaviors } from '../../helpers/behaviors/behaviors';
import { getRootUrl } from '../../helpers/url/url';

export default [
  {
    op: 'get',
    view: '/@behaviors',
    permission: 'Manage Site',
    client: 'getBehaviors',
    cache: 'manage',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const items = await getBehaviors(req, trx);
      return {
        json: {
          '@id': `${getRootUrl(req)}/@behaviors`,
          items,
          items_total: items.length,
        },
      };
    },
  },
];
