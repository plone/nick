/**
 * Workflows helper, for the `@workflows` endpoint and the workflow changes
 * of content types.
 * @module helpers/workflows/workflows
 */

// Type imports
import type { Request, WorkflowType } from '../../types';

// Internal imports
import { Workflow } from '../../models/workflow/workflow';

/**
 * Who can see items in a state: `anyone`, `members`, `restricted`, or
 * `unknown` when the state doesn't decide it.
 */
export type Visibility = 'anyone' | 'members' | 'restricted' | 'unknown';

// How visible items are, for the suggested states
const ranks: Record<Visibility, number> = {
  unknown: 0,
  restricted: 0,
  members: 1,
  anyone: 2,
};

/**
 * Get the roles which have each permission in a state, like the
 * `permission_roles` of plone.restapi. Nick stores the permissions by role.
 * @method getPermissionRoles
 * @param {WorkflowType} json Workflow json.
 * @param {string} state Id of the state.
 * @returns {Record<string, string[]>} Roles by permission.
 */
export function getPermissionRoles(
  json: WorkflowType,
  state: string,
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  Object.entries(json.states?.[state]?.permissions || {}).forEach(
    ([role, permissions]) =>
      (permissions as string[]).forEach((permission) => {
        result[permission] = [...(result[permission] || []), role];
      }),
  );
  return Object.fromEntries(
    Object.keys(result)
      .sort()
      .map((permission) => [permission, result[permission].sort()]),
  );
}

/**
 * Get who can see items in a state, from the roles with the View permission.
 * @method getVisibility
 * @param {WorkflowType} json Workflow json.
 * @param {string} state Id of the state.
 * @returns {Visibility} The visibility.
 */
export function getVisibility(json: WorkflowType, state: string): Visibility {
  if (!json.states?.[state] || Workflow.isAcquired(json, state, 'View')) {
    return 'unknown';
  }
  const roles = getPermissionRoles(json, state).View || [];
  if (roles.includes('Anonymous')) {
    return 'anyone';
  }
  if (roles.includes('Authenticated') || roles.includes('Member')) {
    return 'members';
  }
  return 'restricted';
}

/**
 * Get the JSON of a workflow, like plone.restapi.
 * @method workflowToJson
 * @param {Object} workflow The workflow.
 * @param {Request} req Request object.
 * @param {string} url Url of the workflow.
 * @param {string[]} types Ids of the types using the workflow, to get the
 * full JSON with the states and transitions.
 * @returns {Object} JSON of the workflow.
 */
export function workflowToJson(
  workflow: any,
  req: Request,
  url: string,
  types?: string[],
): Record<string, any> {
  const json: WorkflowType = workflow.json || { states: {}, transitions: {} };
  const states = Object.keys(json.states || {});
  const summary = {
    '@id': url,
    id: workflow.id,
    title: req.i18n(workflow.title || workflow.id),
    description: workflow.description ? req.i18n(workflow.description) : '',
    initial_state: json.initial_state || states[0] || null,
  };
  if (!types) {
    return { ...summary, states };
  }
  return {
    ...summary,
    states: states.map((id) => {
      const state: any = json.states[id];
      return {
        id,
        title: req.i18n(state.title || id),
        description: state.description ? req.i18n(state.description) : '',
        transitions: state.transitions || [],
        visibility: getVisibility(json, id),
        permission_roles: getPermissionRoles(json, id),
      };
    }),
    transitions: Object.entries(json.transitions || {}).map(
      ([id, transition]: [string, any]) => ({
        id,
        title: req.i18n(transition.title || id),
        description: transition.description
          ? req.i18n(transition.description)
          : '',
        new_state: transition.new_state,
        guard: {
          permissions: transition.permission ? [transition.permission] : [],
          roles: [],
          expression: '',
        },
      }),
    ),
    types,
  };
}

/**
 * Suggest the state of a new workflow for the items in a state of the current
 * workflow, so who can see them stays the same as much as possible: the most
 * visible state of the new workflow which isn't more visible than the current
 * one, or the least visible state when they all are. Among equally visible
 * states the one with the same id wins, then the same title, then the initial
 * state, then the first state.
 * @method suggestState
 * @param {WorkflowType} current Json of the current workflow.
 * @param {string} state Id of the current state.
 * @param {WorkflowType} target Json of the new workflow.
 * @returns {string | null} Id of the suggested state.
 */
export function suggestState(
  current: WorkflowType,
  state: string,
  target: WorkflowType,
): string | null {
  const states = Object.keys(target.states || {});
  if (states.length === 0) {
    return null;
  }
  const rank = (json: WorkflowType, id: string) =>
    ranks[getVisibility(json, id)];
  const currentRank = rank(current, state);
  const lower = states.filter((id) => rank(target, id) <= currentRank);
  const candidates = lower.length > 0 ? lower : states;
  const best =
    lower.length > 0
      ? Math.max(...candidates.map((id) => rank(target, id)))
      : Math.min(...candidates.map((id) => rank(target, id)));
  const equal = candidates.filter((id) => rank(target, id) === best);
  const title = current.states?.[state]?.title;
  return (
    equal.find((id) => id === state) ||
    equal.find((id) => title && target.states[id]?.title === title) ||
    equal.find((id) => id === target.initial_state) ||
    equal[0]
  );
}
