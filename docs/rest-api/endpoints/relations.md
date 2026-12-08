---
permalink: /rest-api/endpoints/relations
parent: Endpoints
---

# Relations

Relations link a content item (the source) to other content items (the targets). Nick stores the relations in the relation fields of the source, like `relatedItems` of the categorization behavior (a "Relation List") or `preview_image_link` (a "Relation Choice"). The name of a relation is the name of its field.

The `@relations` endpoint lists, adds and removes relations, like the `@relations` service of plone.restapi. Call it on the site root.

## Listing relations

Get the relations of a source with a GET request and the `source` parameter:

```http
{% include_relative examples/relations/get_source.req %}
```

Or use the client directly:

```ts
{% include_relative examples/relations/get_source.ts %}
```

The server responds with the relations grouped by relation name:

```http
{% include_relative examples/relations/get_source.res %}
```

Get the items which refer to an item, for example to show the "Links and references" of an item, with the `target` parameter:

```http
{% include_relative examples/relations/get_target.req %}
```

```ts
{% include_relative examples/relations/get_target.ts %}
```

```http
{% include_relative examples/relations/get_target.res %}
```

The endpoint accepts these parameters, at least one of `source`, `target` and `relation` is required:

- `source`: The path or the UID of the source.
- `target`: The path or the UID of the target.
- `relation`: The name of the relation. The response always has this relation, also without items.
- `onlyBroken`: When `true`, only the relations whose target was deleted are listed, as a list of the url of the source and the UID of the target.

Only relations of which the current user can view both the source and the target are listed.

## Statistics

Without parameters, the endpoint returns the number of relations by relation name, and the number of broken relations. This requires the `Manage Site` permission:

```http
{% include_relative examples/relations/get_all.req %}
```

```ts
{% include_relative examples/relations/get_all.ts %}
```

```http
{% include_relative examples/relations/get_all.res %}
```

## Adding relations

Add relations with a POST request and a list of `items`, each with a `source`, a `target` (paths or UIDs) and a `relation`:

```http
{% include_relative examples/relations/post.req %}
```

```ts
{% include_relative examples/relations/post.ts %}
```

```http
{% include_relative examples/relations/post.res %}
```

The relation must be a relation field of the source and the current user needs the `Modify` permission on the source. A relation which already exists is not added again, and a "Relation Choice" field has only one target, so a new target replaces the current one.

Unlike Plone, Nick has no relation catalog, so relations which are not stored in a field of the source can't be added.

## Removing relations

Remove relations with a DELETE request and a list of `items`:

```http
{% include_relative examples/relations/delete.req %}
```

```ts
{% include_relative examples/relations/delete.ts %}
```

```http
{% include_relative examples/relations/delete.res %}
```

Instead of `items`, give a `source`, a `target` and/or a `relation` to remove all relations which match them. The current user needs the `Modify` permission on the sources.

## Fixing relations

Remove the broken relations, whose target was deleted, from the relation fields with a POST request to `@relations/rebuild`. This requires the `Manage Site` permission. The `flush` parameter of plone.restapi is accepted, but has no effect, as there is no relation catalog to rebuild:

```http
{% include_relative examples/relations/rebuild.req %}
```

```ts
{% include_relative examples/relations/rebuild.ts %}
```

```http
{% include_relative examples/relations/rebuild.res %}
```
