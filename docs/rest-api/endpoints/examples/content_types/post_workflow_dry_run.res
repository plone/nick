HTTP/1.1 200 OK
Content-Type: application/json

{
  "workflow": "intranet_workflow",
  "current": "simple_publication_workflow",
  "states": [
    {
      "id": "pending",
      "count": 0,
      "suggested": "private"
    },
    {
      "id": "private",
      "count": 1,
      "suggested": "private"
    },
    {
      "id": "published",
      "count": 2,
      "suggested": "external"
    }
  ],
  "unaffected": 0
}
