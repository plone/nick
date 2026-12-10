HTTP/1.1 200 OK
Content-Type: application/json

{
  "@id": "http://localhost:8080/@relations?source=%2Fevents",
  "relations": {
    "relatedItems": {
      "items": [
        {
          "source": {
            "@id": "http://localhost:8080/events",
            "@type": "Folder",
            "UID": "1a2123ba-14e8-4910-8e6b-c04a40d72a41",
            "description": "",
            "review_state": "published",
            "title": "Events",
            "type_title": "Folder"
          },
          "target": {
            "@id": "http://localhost:8080/news",
            "@type": "Folder",
            "UID": "32215c67-86de-462a-8cc0-eabcd2b39c26",
            "description": "News Items",
            "review_state": "published",
            "title": "News",
            "type_title": "Folder"
          }
        }
      ],
      "items_total": 1
    }
  }
}
