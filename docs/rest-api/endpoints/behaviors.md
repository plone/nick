---
permalink: /rest-api/endpoints/behaviors
parent: Endpoints
---

# Behaviors

The `@behaviors` endpoint lists the behaviors which can be enabled on content types, like the `@behaviors` service of plone.restapi. Use the [`@content-types`](content-types.md) endpoint to enable behaviors on a content type, and to change their order.

The endpoint needs the `Manage Site` permission.

## List Behaviors

Send a `GET` request to `@behaviors`:

```http
{% include_relative examples/behaviors/list.req %}
```

Or use the client directly:

```ts
{% include_relative examples/behaviors/list.ts %}
```

```http
{% include_relative examples/behaviors/list.res %}
```

The items are sorted by name, and each has:

- `name`: the name of the behavior, as used in the `behaviors` of a content type
- `title` and `description`: translated
- `fieldsets`: the fields the behavior adds to the edit form, by fieldset, each with an `id`, a `title` and the names of its `fields`; empty for behaviors which add no fields

Besides the behaviors with a schema, the list has the behaviors with code, like `id_from_title`, and the markers `folderish` and `navigation_root`. The `behaviors` vocabulary lists the same behaviors.
