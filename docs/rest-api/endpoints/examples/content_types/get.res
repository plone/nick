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
    "allowed_content_types": []
  },
  "workflow": {
    "chain": [
      "simple_publication_workflow"
    ],
    "follows_default": false
  }
}
