HTTP/1.1 200 OK
Content-Type: application/json

{
  "@id": "http://localhost:8080/@addons",
  "items": [
    {
      "@id": "http://localhost:8080/@addons/@plone/nick:default",
      "id": "@plone/nick:default",
      "title": "Nick Example Content",
      "description": "Example content of Nick",
      "version": "3.1.4",
      "is_installed": true,
      "profile_type": "default",
      "install_profile_id": "@plone/nick:default",
      "install_profile": {
        "id": "@plone/nick:default",
        "product": "@plone/nick",
        "title": "Nick Example Content",
        "description": "Example content of Nick",
        "version": "1000"
      },
      "uninstall_profile_id": "",
      "has_uninstall_profile": false,
      "other_profiles": [],
      "upgrade_profiles": {},
      "upgrade_info": {
        "available": false,
        "hasProfile": true,
        "installedVersion": "1000",
        "newVersion": "1000",
        "required": false
      }
    }
  ],
  "items_total": 1
}
