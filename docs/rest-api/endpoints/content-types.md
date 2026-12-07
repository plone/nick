---
permalink: /rest-api/endpoints/content-types
parent: Endpoints
---

# Content Types

The `@content-types` endpoint lists, configures, creates, copies and deletes content types. It follows the `@content-types` service of plone.restapi, which the content types control panel of Plone frontends uses. Use the [`@types`](types.md) endpoint to edit the schema of a content type.

The endpoint needs the `Manage Site` permission. Encode the ids of content types in URLs. Unknown content types give `404 Not Found`.

| Method   | Path                     | Result                                    |
| -------- | ------------------------ | ----------------------------------------- |
| `GET`    | `/@content-types`        | Every content type with its settings.     |
| `GET`    | `/@content-types/{type}` | One content type with its settings.       |
| `POST`   | `/@content-types`        | Create a content type, or copy one.       |
| `PATCH`  | `/@content-types/{type}` | Change some settings of a content type.   |
| `DELETE` | `/@content-types/{type}` | Delete a content type which has no items. |

## List Content Types

Send a `GET` request to `@content-types`:

```http
{% include_relative examples/content_types/list.req %}
```

Or use the client directly:

```ts
{% include_relative examples/content_types/list.ts %}
```

The response contains `@id`, `items` and `items_total`. Each item is a content type, as described below.

## Get a Content Type

Send a `GET` request to the URL of the content type:

```http
{% include_relative examples/content_types/get.req %}
```

Or use the client directly:

```ts
{% include_relative examples/content_types/get.ts %}
```

```http
{% include_relative examples/content_types/get.res %}
```

- `content_count`: the number of items of the type, also those the user can't see
- `schema`: the JSON schema of the settings, with fieldsets
- `data`: the values of the settings; choices are terms (`{ token, title }`)
- `workflow`: the workflow of the type. `chain` has the workflow of the type; Nick has one workflow per type, and no default workflow, so `follows_default` is `false`. See [Change the Workflow](#change-the-workflow)

The settings:

| Fieldset     | Field                        | Value                                                                                             |
| ------------ | ---------------------------- | ------------------------------------------------------------------------------------------------- |
| `general`    | `title`                      | Title, not empty.                                                                                 |
| `general`    | `description`                | Description.                                                                                      |
| `contents`   | `global_allow`               | Whether items of the type can be added inside items of the types which allow all types.           |
| `contents`   | `allowed_content_types_mode` | Which types can be added inside items of the type: `all`, `selected` or `none`.                   |
| `contents`   | `allowed_content_types`      | Ids of the selected types.                                                                        |
| `behaviors`  | `behaviors`                  | The ordered list of the behaviors of the type, see [Change the Behaviors](#change-the-behaviors). |
| `visibility` | `in_navigation`              | Whether items of the type are shown in the navigation.                                            |

`in_navigation` is kept in `displayed_types` of the [navigation control panel](controlpanels.md), so changing either changes both. A new type isn't shown in the navigation, a copy is shown when its source is, and a deleted type is removed from it.

Add-ons can add their own fieldsets after these, see [Type settings](/developer-guide/types#type-settings).

`all` allows every type, and keeps the selection for when the mode changes to `selected` later. `selected` allows only the selected types, so it needs at least one. `none` allows no types, so the selection must be empty.

## Change Settings

Send a `PATCH` request to the URL of the content type with the settings to change:

```http
{% include_relative examples/content_types/patch.req %}
```

Or use the client directly:

```ts
{% include_relative examples/content_types/patch.ts %}
```

```http
{% include_relative examples/content_types/patch.res %}
```

Settings which are not sent keep their value. A choice can be sent as its token or as a term. All changes are validated before any is stored: invalid values and unknown fields give `400 Bad Request` with the fields and messages. The rules of the mode are checked against the stored values too, so changing only the mode to `none` fails while types are selected:

```http
{% include_relative examples/content_types/patch_invalid.res %}
```

### Change the Behaviors

`behaviors` is the complete, ordered list of the behaviors of the type, from the [`@behaviors`](behaviors.md) endpoint. A `PATCH` replaces the list, so a behavior left out is disabled:

```http
{% include_relative examples/content_types/patch_behaviors.req %}
```

Or use the client directly:

```ts
{% include_relative examples/content_types/patch_behaviors.ts %}
```

Behaviors stored on the type which aren't known, like those of a removed add-on, aren't listed and are kept. Use the `behaviors` parameter of the [`@types`](types.md) endpoint to preview the edit form with other behaviors.

## Change the Workflow

Send a `GET` request to `workflow` of the content type to get its workflow:

```http
{% include_relative examples/content_types/get_workflow.req %}
```

```http
{% include_relative examples/content_types/get_workflow.res %}
```

Send a `POST` request to `workflow` of the content type to change it. The body has:

| Property    | Description                                                                       |
| ----------- | --------------------------------------------------------------------------------- |
| `workflow`  | Id of the new workflow, from the [`@workflows`](workflows.md) endpoint. Required. |
| `state_map` | Maps the states of the current workflow to states of the new one. Optional.       |
| `dry_run`   | When `true`, nothing changes, and the response is the planned change.             |

Nick content types always have a workflow and Nick has no default workflow, so `null` and `follows_default` give `400 Bad Request`, like unknown workflows and unknown states in `state_map`.

### Plan the Change

With `dry_run`, the response has the number of items of the type in each state, and a suggested new state for each:

```http
{% include_relative examples/content_types/post_workflow_dry_run.req %}
```

```http
{% include_relative examples/content_types/post_workflow_dry_run.res %}
```

The suggested state keeps who can see the items: the most visible state of the new workflow which isn't more visible than the current state, comparing their `visibility` (`unknown` and `restricted` are the least visible, then `members`, then `anyone`). When every state is more visible, it's the least visible one. Among equally visible states, the one with the same id wins, then the one with the same title, then the initial state, then the first state. The counts include items the user can't see.

### Apply the Change

Without `dry_run`, the workflow of the type changes, the items of the type move to their new states, and their security is updated:

```http
{% include_relative examples/content_types/post_workflow.req %}
```

Or use the client directly:

```ts
{% include_relative examples/content_types/post_workflow.ts %}
```

```http
{% include_relative examples/content_types/post_workflow.res %}
```

States left out of `state_map` get the suggested state. `changed` is the number of items of the type. The change happens during the request, so it can take long for types with many items. When the workflow stays the same, nothing changes and `changed` is `0`.

## Create a Content Type

Send a `POST` request to `@content-types` with a `title`, and optionally an `id` and a `description`:

```http
{% include_relative examples/content_types/post.req %}
```

Or use the client directly:

```ts
{% include_relative examples/content_types/post.ts %}
```

Without an `id`, the id is made from the title. The new type has an empty schema, the `dublin_core` and `id_from_title` behaviors, and allows no types inside it. The response is the new content type, with its URL in the `Location` header:

```http
{% include_relative examples/content_types/post.res %}
```

When a content type with the id exists, the server responds with `409 Conflict`.

### Copy a Content Type

Add `copy_from` with the id of a content type to copy it:

```http
{% include_relative examples/content_types/copy.req %}
```

Or use the client directly:

```ts
{% include_relative examples/content_types/copy.ts %}
```

The copy has the schema, the behaviors, the settings and the workflow of the source, and its description when none is sent.

## Delete a Content Type

Send a `DELETE` request to the URL of the content type:

```http
{% include_relative examples/content_types/delete.req %}
```

Or use the client directly:

```ts
{% include_relative examples/content_types/delete.ts %}
```

```http
{% include_relative examples/content_types/delete.res %}
```

The type is also removed from the allowed types of the other types. While the type has items, the server responds with `409 Conflict` and their number:

```http
{% include_relative examples/content_types/delete_nonempty.res %}
```

The type of the site root can't be deleted.
