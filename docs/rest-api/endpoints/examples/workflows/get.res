HTTP/1.1 200 OK
Content-Type: application/json

{
  "@id": "http://localhost:8080/@workflows/simple_publication_workflow",
  "id": "simple_publication_workflow",
  "title": "Simple Publication Workflow",
  "description": "Simple workflow that is useful for basic web sites. Things start out as private, and can either be submitted for review, or published directly. The creator of a content item can edit the item even after it is published.",
  "initial_state": "private",
  "states": [
    {
      "id": "pending",
      "title": "Pending review",
      "description": "Waiting to be reviewed, not editable by the owner.",
      "transitions": [
        "publish",
        "reject",
        "retract"
      ],
      "visibility": "restricted",
      "permission_roles": {
        "Modify": [
          "Administrator",
          "Reviewer"
        ],
        "View": [
          "Administrator",
          "Contributor",
          "Editor",
          "Owner",
          "Reader",
          "Reviewer"
        ]
      }
    },
    {
      "id": "private",
      "title": "Private",
      "description": "Can only be seen and edited by the owner.",
      "transitions": [
        "publish",
        "submit"
      ],
      "visibility": "restricted",
      "permission_roles": {
        "Modify": [
          "Administrator",
          "Editor",
          "Owner"
        ],
        "View": [
          "Administrator",
          "Contributor",
          "Editor",
          "Owner",
          "Reader"
        ]
      }
    },
    {
      "id": "published",
      "title": "Published",
      "description": "Visible to everyone, editable by the owner.",
      "transitions": [
        "reject",
        "retract"
      ],
      "visibility": "anyone",
      "permission_roles": {
        "Modify": [
          "Administrator",
          "Editor",
          "Owner"
        ],
        "View": [
          "Anonymous",
          "Authenticated",
          "Reader"
        ]
      }
    }
  ],
  "transitions": [
    {
      "id": "reject",
      "title": "Send back",
      "description": "",
      "new_state": "private",
      "guard": {
        "permissions": [
          "Review"
        ],
        "roles": [],
        "expression": ""
      }
    },
    {
      "id": "submit",
      "title": "Submit for publication",
      "description": "",
      "new_state": "pending",
      "guard": {
        "permissions": [
          "Submit"
        ],
        "roles": [],
        "expression": ""
      }
    },
    {
      "id": "publish",
      "title": "Publish",
      "description": "",
      "new_state": "published",
      "guard": {
        "permissions": [
          "Review"
        ],
        "roles": [],
        "expression": ""
      }
    },
    {
      "id": "retract",
      "title": "Retract",
      "description": "",
      "new_state": "private",
      "guard": {
        "permissions": [
          "Submit"
        ],
        "roles": [],
        "expression": ""
      }
    }
  ],
  "types": [
    "Event",
    "Feed",
    "File",
    "Folder",
    "Image",
    "Page",
    "Site",
    "Video"
  ]
}
