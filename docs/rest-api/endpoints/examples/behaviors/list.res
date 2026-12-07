HTTP/1.1 200 OK
Content-Type: application/json

{
  "@id": "http://localhost:8080/@behaviors",
  "items": [
    {
      "name": "basic",
      "title": "Basic metadata",
      "description": "Adds title and description fields.",
      "fieldsets": [
        {
          "id": "default",
          "title": "Default",
          "fields": [
            "title",
            "description"
          ]
        }
      ]
    },
    {
      "name": "blocks",
      "title": "Blocks",
      "description": "Enables Volto Blocks support",
      "fieldsets": [
        {
          "id": "layout",
          "title": "Layout",
          "fields": [
            "blocks",
            "blocks_layout"
          ]
        }
      ]
    },
    {
      "name": "categorization",
      "title": "Categorization",
      "description": "Adds keywords and language fields.",
      "fieldsets": [
        {
          "id": "categorization",
          "title": "Categorization",
          "fields": [
            "subjects",
            "language",
            "relatedItems",
            "coverage"
          ]
        }
      ]
    },
    {
      "name": "children_from_query",
      "title": "Children from query",
      "description": "Lists the results of the query of an item as its children.",
      "fieldsets": []
    },
    {
      "name": "dates",
      "title": "Dates",
      "description": "Adds effective and expiration dates.",
      "fieldsets": [
        {
          "id": "dates",
          "title": "Dates",
          "fields": [
            "effective",
            "expires"
          ]
        }
      ]
    },
    {
      "name": "dublin_core",
      "title": "Dublin Core metadata",
      "description": "Adds standard metadatafields",
      "fieldsets": [
        {
          "id": "default",
          "title": "Default",
          "fields": [
            "title",
            "description"
          ]
        },
        {
          "id": "categorization",
          "title": "Categorization",
          "fields": [
            "subjects",
            "language",
            "relatedItems",
            "coverage"
          ]
        },
        {
          "id": "ownership",
          "title": "Ownership",
          "fields": [
            "rights",
            "source",
            "publisher"
          ]
        }
      ]
    },
    {
      "name": "exclude_from_nav",
      "title": "Exclude from navigation",
      "description": "If selected, this item will not appear in the navigation tree.",
      "fieldsets": [
        {
          "id": "settings",
          "title": "Settings",
          "fields": [
            "exclude_from_nav"
          ]
        }
      ]
    },
    {
      "name": "folderish",
      "title": "Folderish",
      "description": "Items of this type can contain other items.",
      "fieldsets": []
    },
    {
      "name": "id_from_title",
      "title": "Name from title",
      "description": "Generates the id of new items from their title.",
      "fieldsets": []
    },
    {
      "name": "navigation_root",
      "title": "Navigation root",
      "description": "Items of this type are the root of the navigation of the items inside them.",
      "fieldsets": []
    },
    {
      "name": "ownership",
      "title": "Ownership",
      "description": "Adds ownership and rights fields.",
      "fieldsets": [
        {
          "id": "ownership",
          "title": "Ownership",
          "fields": [
            "rights",
            "source",
            "publisher"
          ]
        }
      ]
    },
    {
      "name": "preview_image_link",
      "title": "Preview Image Link",
      "description": "Gives the ability to rename an item from its edit form.",
      "fieldsets": [
        {
          "id": "default",
          "title": "Default",
          "fields": [
            "preview_image_link",
            "preview_caption_link"
          ]
        }
      ]
    },
    {
      "name": "short_name",
      "title": "Short name",
      "description": "Gives the ability to rename an item from its edit form.",
      "fieldsets": [
        {
          "id": "settings",
          "title": "Settings",
          "fields": [
            "id"
          ]
        }
      ]
    },
    {
      "name": "versioning",
      "title": "Versioning",
      "description": "Versioning support",
      "fieldsets": [
        {
          "id": "default",
          "title": "Default",
          "fields": [
            "changeNote"
          ]
        }
      ]
    }
  ],
  "items_total": 14
}
