HTTP/1.1 201 Created
Content-Type: application/json
Location: http://localhost:8080/@content-types/conference_event

{
  "@id": "http://localhost:8080/@content-types/conference_event",
  "id": "conference_event",
  "title": "Conference event",
  "content_count": 0,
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
    "title": "Conference event",
    "description": "An event at a conference.",
    "global_allow": true,
    "allowed_content_types_mode": {
      "token": "none",
      "title": "No types"
    },
    "allowed_content_types": [],
    "behaviors": [
      {
        "token": "dublin_core",
        "title": "Dublin Core metadata"
      },
      {
        "token": "id_from_title",
        "title": "Name from title"
      }
    ],
    "in_navigation": false
  },
  "workflow": {
    "chain": [
      "simple_publication_workflow"
    ],
    "follows_default": false
  }
}
