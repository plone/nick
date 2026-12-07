HTTP/1.1 200 OK
Content-Type: application/json

{
  "@id": "http://localhost:8080/@content-types/Event",
  "id": "Event",
  "title": "Event",
  "content_count": 3,
  "schema": {
    "fieldsets": [
      {
        "id": "general",
        "title": "General",
        "fields": [
          "title",
          "description"
        ]
      },
      {
        "id": "contents",
        "title": "Contents",
        "fields": [
          "global_allow",
          "allowed_content_types_mode",
          "allowed_content_types"
        ]
      },
      {
        "id": "behaviors",
        "title": "Behaviors",
        "fields": [
          "behaviors"
        ]
      },
      {
        "id": "visibility",
        "title": "Visibility",
        "fields": [
          "in_navigation"
        ]
      }
    ],
    "properties": {
      "title": {
        "description": "",
        "factory": "Text line (String)",
        "minLength": 1,
        "title": "Title",
        "type": "string"
      },
      "description": {
        "default": "",
        "description": "",
        "factory": "Text",
        "title": "Description",
        "type": "string",
        "widget": "textarea"
      },
      "global_allow": {
        "description": "Allow adding content of this type in any folder",
        "factory": "Yes/No",
        "title": "Globally addable",
        "type": "boolean"
      },
      "allowed_content_types_mode": {
        "choices": [
          [
            "all",
            "All types"
          ],
          [
            "selected",
            "Selected types"
          ],
          [
            "none",
            "No types"
          ]
        ],
        "description": "Whether all types, only the selected types, or no types can be added inside content of this type",
        "enum": [
          "all",
          "selected",
          "none"
        ],
        "enumNames": [
          "All types",
          "Selected types",
          "No types"
        ],
        "factory": "Choice",
        "title": "Allowed content types",
        "type": "string"
      },
      "allowed_content_types": {
        "additionalItems": true,
        "default": [],
        "description": "Kept while all types are allowed",
        "factory": "Multiple Choice",
        "items": {
          "description": "",
          "factory": "Choice",
          "title": "",
          "type": "string",
          "vocabulary": {
            "@id": "http://localhost:8080/@vocabularies/types"
          }
        },
        "title": "Selected types",
        "type": "array",
        "uniqueItems": true
      },
      "behaviors": {
        "additionalItems": true,
        "default": [],
        "description": "The complete list of the type's behaviors. Their order sets where their fields appear in the edit form.",
        "factory": "Multiple Choice",
        "items": {
          "description": "",
          "factory": "Choice",
          "title": "",
          "type": "string",
          "vocabulary": {
            "@id": "http://localhost:8080/@vocabularies/behaviors"
          }
        },
        "title": "Behaviors",
        "type": "array",
        "uniqueItems": true
      },
      "in_navigation": {
        "description": "Show items of this type in the navigation",
        "factory": "Yes/No",
        "title": "Display in navigation",
        "type": "boolean"
      }
    },
    "required": [
      "title",
      "global_allow",
      "allowed_content_types_mode"
    ]
  },
  "data": {
    "title": "Event",
    "description": "",
    "global_allow": true,
    "allowed_content_types_mode": {
      "token": "all",
      "title": "All types"
    },
    "allowed_content_types": [],
    "behaviors": [
      {
        "token": "dublin_core",
        "title": "Dublin Core metadata"
      },
      {
        "token": "dates",
        "title": "Dates"
      },
      {
        "token": "blocks",
        "title": "Blocks"
      },
      {
        "token": "versioning",
        "title": "Versioning"
      },
      {
        "token": "short_name",
        "title": "Short name"
      },
      {
        "token": "id_from_title",
        "title": "Name from title"
      },
      {
        "token": "folderish",
        "title": "Folderish"
      },
      {
        "token": "exclude_from_nav",
        "title": "Exclude from navigation"
      }
    ],
    "in_navigation": true
  },
  "workflow": {
    "chain": [
      "simple_publication_workflow"
    ],
    "follows_default": false
  }
}
