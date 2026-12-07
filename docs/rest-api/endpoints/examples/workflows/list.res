HTTP/1.1 200 OK
Content-Type: application/json

{
  "@id": "http://localhost:8080/@workflows",
  "default": null,
  "items": [
    {
      "@id": "http://localhost:8080/@workflows/simple_publication_workflow",
      "id": "simple_publication_workflow",
      "title": "Simple Publication Workflow",
      "description": "Simple workflow that is useful for basic web sites. Things start out as private, and can either be submitted for review, or published directly. The creator of a content item can edit the item even after it is published.",
      "initial_state": "private",
      "states": [
        "pending",
        "private",
        "published"
      ]
    }
  ]
}
