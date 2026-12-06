---
permalink: /rest-api/endpoints/upgrade
parent: Endpoints
---

# Upgrade

The database of a Nick site needs to be in sync with the profiles on the file system. The `@upgrade` endpoint shows the pending upgrade steps of the installed profiles, and runs them, like `pnpm seed:upgrade`. It has the shape of the `@upgrade` endpoint of plone.restapi.

The endpoint needs the `Manage Site` permission.

## Get Upgrade Information

Send a `GET` request to the `@upgrade` endpoint:

```http
{% include_relative examples/upgrade/get.req %}
```

Or use the client directly:

```ts
{% include_relative examples/upgrade/get.ts %}
```

The response contains the pending upgrade steps:

```http
{% include_relative examples/upgrade/get.res %}
```

`fs` is the version of the `@plone/nick:core` profile on the file system, and `instance` the version installed in the database. The upgrade steps are grouped by the versions they upgrade from and to. The steps of other profiles than core, like those of add-ons, are prefixed with the id of their profile, like `@acme/nick-addon:default 1000-1001`.

## Dry Run the Upgrade

Send a `POST` request to the `@upgrade` endpoint with `dry_run` set to `true`:

```http
{% include_relative examples/upgrade/post_dry_run.req %}
```

Or use the client directly:

```ts
{% include_relative examples/upgrade/post_dry_run.ts %}
```

A dry run runs all the steps, but doesn't keep the result:

```http
{% include_relative examples/upgrade/post_dry_run.res %}
```

## Run the Upgrade

Send a `POST` request to the `@upgrade` endpoint with `dry_run` set to `false`:

```http
{% include_relative examples/upgrade/post.req %}
```

Or use the client directly:

```ts
{% include_relative examples/upgrade/post.ts %}
```

The response contains the result of the upgrade:

```http
{% include_relative examples/upgrade/post.res %}
```

Every step runs in its own transaction. When a step fails, the steps before it are kept, the report ends with the error and `upgraded` is `false`; the next upgrade resumes with the step that failed. Only one process upgrades at a time.

The database migrations (`pnpm migrate`) are not run by this endpoint. The `migrate` module, which runs them when Nick is deployed, also runs the pending upgrade steps.
