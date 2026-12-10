---
permalink: /rest-api/endpoints/relations
parent: Endpoints
---

# Relations

Relations link a content item (the source) to other content items (the targets). Nick stores the relations in the relation fields of the source, like `relatedItems` of the categorization behavior (a "Relation List") or `preview_image_link` (a "Relation Choice"). The name of a relation is the name of its field.

The `@relations` endpoint lists relations, like the `@relations` service of plone.restapi. Call it on the site root.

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
