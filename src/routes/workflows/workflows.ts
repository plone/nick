/**
 * Workflows routes, like the `@workflows` service of plone.restapi.
 * @module routes/workflows/workflows
 */

// Type imports
import type { Knex } from 'knex';
import type { Request } from '../../types';

// Internal imports
import { RequestException } from '../../helpers/error/error';
import { getRootUrl } from '../../helpers/url/url';
import { workflowToJson } from '../../helpers/workflows/workflows';
import models from '../../models';

export default [
  {
    op: 'get',
    view: '/@workflows',
    permission: 'Manage Site',
    client: 'getWorkflows',
    cache: 'manage',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const Workflow = models.get('Workflow');
      const workflows = await Workflow.fetchAll({}, { order: 'id' }, trx);
      const items = workflows.models
        .map((workflow: any) =>
          workflowToJson(
            workflow,
            req,
            `${getRootUrl(req)}/@workflows/${encodeURIComponent(workflow.id)}`,
          ),
        )
        .sort((a: any, b: any) => a.title.localeCompare(b.title));
      return {
        json: {
          '@id': `${getRootUrl(req)}/@workflows`,
          // Nick assigns a workflow to each type, it has no default workflow
          default: null,
          items,
        },
      };
    },
  },
  {
    op: 'get',
    view: '/@workflows/:id',
    permission: 'Manage Site',
    client: 'getWorkflowDefinition',
    cache: 'manage',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const Workflow = models.get('Workflow');
      const workflow = await Workflow.fetchById(req.params.id, {}, trx);
      if (!workflow) {
        throw new RequestException(404, { error: req.i18n('Not found.') });
      }
      const types = await trx('type')
        .where({ workflow: workflow.id })
        .orderBy('id')
        .pluck('id');
      return {
        json: workflowToJson(
          workflow,
          req,
          `${getRootUrl(req)}/@workflows/${encodeURIComponent(workflow.id)}`,
          types,
        ),
      };
    },
  },
];
