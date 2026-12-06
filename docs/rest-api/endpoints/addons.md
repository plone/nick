---
permalink: /rest-api/endpoints/addons
parent: Endpoints
---

# Add-ons

The `@addons` endpoint lists the add-ons of a Nick site, and installs and upgrades them. It has the shape of the `@addons` endpoint of plone.restapi.

The add-ons are the profiles in the configuration (`profiles` in `config.ts` or the `PROFILES` environment variable), except the core profile. The code of a profile, like its routes and models, is loaded when Nick starts, so an add-on is added to a site by adding its profile to the configuration. The id of an add-on is the id of its profile, like `@plone/nick:default`; it can be sent in the URL encoded or not.

The endpoint needs the `Manage Site` permission.

## List Add-ons

Send a `GET` request to the `@addons` endpoint:

```http
{% include_relative examples/addons/list.req %}
```

Or use the client directly:

```ts
{% include_relative examples/addons/list.ts %}
```

The response contains the add-ons:

```http
{% include_relative examples/addons/list.res %}
```

- `id`: the id of the profile
- `title` and `description`: from the metadata of the profile
- `version`: the version of the package of the profile
- `is_installed`: whether the profile is installed
- `upgrade_info`: for an installed add-on, the installed version and the version on the file system of the profile, and whether an upgrade is `available`

Add `upgradeable` to the query string to list only the add-ons with a pending upgrade.

## Read an Add-on

Send a `GET` request to the URL of the add-on:

```http
{% include_relative examples/addons/get.req %}
```

Or use the client directly:

```ts
{% include_relative examples/addons/get.ts %}
```

```http
{% include_relative examples/addons/get.res %}
```

## Install an Add-on

Send a `POST` request to `install` of the add-on:

```http
{% include_relative examples/addons/install.req %}
```

Or use the client directly:

```ts
{% include_relative examples/addons/install.ts %}
```

```http
{% include_relative examples/addons/install.res %}
```

The `migrate` module installs the profiles of the configuration which aren't installed yet when Nick is deployed, so this is only needed when it hasn't run since a profile was added. The database migrations of the package of the add-on aren't run. Installing an installed add-on gives `400 Bad Request`.

## Upgrade an Add-on

Send a `POST` request to `upgrade` of the add-on to run its pending upgrade steps:

```http
{% include_relative examples/addons/upgrade.req %}
```

Or use the client directly:

```ts
{% include_relative examples/addons/upgrade.ts %}
```

```http
{% include_relative examples/addons/upgrade.res %}
```

When a step fails, none of the steps are kept. Use [`@upgrade`](upgrade.md) to upgrade all profiles.

With the header `Prefer: return=representation`, installing and upgrading return the list of the add-ons instead of `204 No Content`, like plone.restapi.

## Uninstall an Add-on

Nick profiles have no uninstall step, so uninstalling an add-on gives `400 Bad Request`:

```http
{% include_relative examples/addons/uninstall.req %}
```

```http
{% include_relative examples/addons/uninstall.res %}
```

To remove an add-on, remove its profile from the configuration.
