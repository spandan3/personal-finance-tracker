def test_signup_login_and_me(client):
    r = client.post("/api/auth/signup", json={"email": "Sam@Example.com", "password": "secret123"})
    assert r.status_code == 201
    assert client.post("/api/auth/signup", json={"email": "sam@example.com", "password": "x" * 8}).status_code == 409

    bad = client.post("/api/auth/login", json={"email": "sam@example.com", "password": "wrong-pass"})
    assert bad.status_code == 401

    token = client.post("/api/auth/login", json={"email": "sam@example.com", "password": "secret123"}).json()
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token['access_token']}"})
    assert me.json()["email"] == "sam@example.com"


def test_transactions_require_sign_in(client):
    assert client.get("/api/transactions").status_code == 401
    assert client.get("/api/transactions", headers={"Authorization": "Bearer nonsense"}).status_code == 401


def test_predict_is_public(client):
    body = client.post("/api/predict", json={"description": "Tim Hortons #4412"}).json()
    assert body["category"] == "food"
    assert body["source"] == "merchant"


def test_create_classifies_and_user_can_correct(client, auth):
    tx = client.post(
        "/api/transactions", json={"description": "Uber trip", "amount": 23.5, "date": "2026-11-02"}, headers=auth
    ).json()
    assert tx["category"] == tx["predicted_category"] == "transportation"

    fixed = client.patch(f"/api/transactions/{tx['id']}", json={"category": "food"}, headers=auth).json()
    assert fixed["category"] == "food"
    assert fixed["predicted_category"] == "transportation"

    assert client.patch(f"/api/transactions/{tx['id']}", json={"category": "pets"}, headers=auth).status_code == 422


def test_users_cannot_see_each_others_transactions(client, auth):
    tx = client.post(
        "/api/transactions", json={"description": "Rent", "amount": 1500, "date": "2026-11-01"}, headers=auth
    ).json()
    other = client.post("/api/auth/signup", json={"email": "other@example.com", "password": "secret123"}).json()
    other_auth = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.get("/api/transactions", headers=other_auth).json() == []
    assert client.delete(f"/api/transactions/{tx['id']}", headers=other_auth).status_code == 404


def test_bulk_import_summary_and_export(client, auth):
    rows = [
        {"description": "Loblaws", "amount": 80.0, "date": "2026-10-03"},
        {"description": "Netflix", "amount": 20.0, "date": "2026-10-10"},
        {"description": "Loblaws", "amount": 40.0, "date": "2026-11-03"},
        {"description": "Phone bill", "amount": 60.0, "date": "2026-11-05", "category": "housing"},
    ]
    created = client.post("/api/transactions/bulk", json={"transactions": rows}, headers=auth)
    assert created.status_code == 201 and len(created.json()) == 4

    s = client.get("/api/summary", headers=auth).json()
    assert s["total_spent"] == 200.0
    assert s["transaction_count"] == 4
    assert s["top_category"] == "food"
    assert s["by_month"] == [{"month": "2026-10", "total": 100.0}, {"month": "2026-11", "total": 100.0}]

    november = client.get("/api/summary", params={"start": "2026-11-01"}, headers=auth).json()
    assert november["total_spent"] == 100.0

    food = client.get("/api/transactions", params={"category": "food"}, headers=auth).json()
    assert len(food) == 2

    csv_text = client.get("/api/transactions/export", headers=auth).text
    assert csv_text.splitlines()[0] == "date,description,amount,category"
    assert len(csv_text.splitlines()) == 5


def test_delete(client, auth):
    tx = client.post(
        "/api/transactions", json={"description": "Gym", "amount": 50, "date": "2026-11-01"}, headers=auth
    ).json()
    assert client.delete(f"/api/transactions/{tx['id']}", headers=auth).status_code == 204
    assert client.get("/api/transactions", headers=auth).json() == []


def test_demo_data_is_recent_and_plausible():
    from datetime import date

    from app.demo import demo_transactions

    items = demo_transactions(today=date(2026, 12, 1))
    assert max(t.date for t in items) <= date(2026, 12, 1)
    assert min(t.date for t in items) >= date(2026, 6, 4)
    monthly = sum(t.amount for t in items) / 6
    assert 2000 < monthly < 6000
