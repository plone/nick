---
permalink: /rest-api/endpoints/workflows
parent: Endpoints
---

# Workflows

The `@workflows` endpoint describes the workflows which can be assigned to content types, like the `@workflows` service of plone.restapi. Use the [`@content-types`](content-types.md) endpoint to change the workflow of a content type, and the [`@workflow`](workflow.md) endpoint to change the state of an item.

The endpoint needs the `Manage Site` permission.

## List Workflows

Send a `GET` request to `@workflows`:

```http
{% include_relative examples/workflows/list.req %}
```

Or use the client directly:

```ts
{% include_relative examples/workflows/list.ts %}
```

```http
{% include_relative examples/workflows/list.res %}
```

The items are sorted by title, and each has its `id`, `title`, `description`, `initial_state` and the ids of its `states`. Nick assigns a workflow to each content type and has no default workflow, so `default` is `null`.

## Get a Workflow

Send a `GET` request to the URL of the workflow:

```http
{% include_relative examples/workflows/get.req %}
```

Or use the client directly:

```ts
{% include_relative examples/workflows/get.ts %}
```

```http
{% include_relative examples/workflows/get.res %}
```

Unknown workflows give `404 Not Found`. The response has the properties of the listing, and:

- `states`: the states, each with its `id`, `title`, `description`, the ids of the `transitions` leaving it, its `visibility` and its `permission_roles`, the roles which have each permission in the state
- `transitions`: the transitions, each with its `id`, `title`, `description`, `new_state` and `guard`; the permissions of the guard are the permission of the transition
- `types`: the ids of the content types using the workflow

`visibility` sums up who can see items in the state, from the roles with the `View` permission:

| Value        | Who can see items                                                   |
| ------------ | ------------------------------------------------------------------- |
| `anyone`     | Anonymous visitors.                                                 |
| `members`    | Logged in users: the roles include `Authenticated` or `Member`.     |
| `restricted` | Only the roles listed, like `Owner`, `Reviewer` or `Administrator`. |
| `unknown`    | The state doesn't decide it: the `View` permission is acquired.     |
