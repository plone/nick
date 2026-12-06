HTTP/1.1 200 OK
Content-Type: application/json

{
  "@id": "http://localhost:8080/@users",
  "items": [
    {
      "@id": "http://localhost:8080/@users/admin",
      "description": "Admin user",
      "id": "admin",
      "location": "World",
      "fullname": "Admin",
      "email": "admin@example.com",
      "portrait": null,
      "roles": [
        "Administrator"
      ],
      "username": "admin",
      "groups": {
        "@id": "http://localhost:8080/@users/admin",
        "items": [],
        "items_total": 0
      }
    },
    {
      "@id": "http://localhost:8080/@users/anonymous",
      "id": "anonymous",
      "fullname": "Anonymous",
      "email": "anonymous@example.com",
      "portrait": null,
      "roles": [
        "Anonymous"
      ],
      "username": "anonymous",
      "groups": {
        "@id": "http://localhost:8080/@users/anonymous",
        "items": [],
        "items_total": 0
      }
    }
  ],
  "items_total": 2
}
