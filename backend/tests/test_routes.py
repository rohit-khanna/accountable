from backend.app.main import app

# Every method and address the app answers. Moving code between folders must not change it.
ROUTES = [
    "POST /api/activities",
    "DELETE /api/activities/{activity_id}",
    "PUT /api/activities/{activity_id}",
    "POST /api/activities/{activity_id}/done",
    "GET /api/bills",
    "POST /api/bills",
    "GET /api/bills/dashboard",
    "GET /api/bills/suppliers",
    "GET /api/bills/{bill_id}",
    "PUT /api/bills/{bill_id}",
    "POST /api/bills/{bill_id}/paid",
    "POST /api/bills/{bill_id}/unpaid",
    "GET /api/company-settings",
    "PUT /api/company-settings",
    "GET /api/contacts",
    "POST /api/contacts",
    "DELETE /api/contacts/{contact_id}",
    "GET /api/contacts/{contact_id}",
    "PUT /api/contacts/{contact_id}",
    "GET /api/contacts/{contact_id}/delete-preview",
    "GET /api/dashboard",
    "GET /api/deals",
    "POST /api/deals",
    "DELETE /api/deals/{deal_id}",
    "GET /api/deals/{deal_id}",
    "PUT /api/deals/{deal_id}",
    "GET /api/deals/{deal_id}/delete-preview",
    "POST /api/deals/{deal_id}/move",
    "POST /api/deals/{deal_id}/reopen",
    "POST /api/money/totals",
    "GET /api/organizations",
    "POST /api/organizations",
    "DELETE /api/organizations/{org_id}",
    "GET /api/organizations/{org_id}",
    "PUT /api/organizations/{org_id}",
    "GET /api/organizations/{org_id}/delete-preview",
    "GET /api/products",
    "POST /api/products",
    "GET /api/products/{product_id}",
    "PUT /api/products/{product_id}",
    "POST /api/products/{product_id}/archive",
    "POST /api/products/{product_id}/restore",
    "GET /api/search",
    "GET /api/time-zones",
    "GET /health",
    "GET /{path}",
]


def test_the_app_answers_the_same_addresses():
    # The app's own description of the API is off for visitors, but it can still be built here.
    paths = app.openapi()["paths"]
    assert sorted(f"{method.upper()} {path}" for path in paths for method in paths[path]) == sorted(ROUTES)
