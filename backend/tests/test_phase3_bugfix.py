"""Phase 3 bug-fix pass:
- DELETE /api/clients/{id} cascades to bills, videos, expenses
- DELETE /api/bills/{id} removes only that bill
- POST /api/categories persists a new category
"""
import os
import uuid
import pytest
import requests

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or "").rstrip("/")
API = f"{BASE_URL}/api"
TAG = uuid.uuid4().hex[:6]


@pytest.fixture(scope="module")
def admin():
    r = requests.post(f"{API}/login", json={"username": "admin", "password": "admin123"}, timeout=15)
    assert r.status_code == 200
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}", "Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def created_client(admin):
    r = admin.post(f"{API}/clients", json={
        "name": f"TEST_CascadeClient_{TAG}",
        "username": f"cascade_{TAG}",
        "password": "pw1", "monthlyFee": 100,
    })
    assert r.status_code == 200, r.text
    cid = r.json()["id"]
    yield cid
    # Cleanup if not already deleted
    admin.delete(f"{API}/clients/{cid}")


class TestClientCascadeDelete:
    def test_cascade_deletes_bills_videos_expenses(self, admin, created_client):
        cid = created_client
        # Create a video
        rv = admin.post(f"{API}/videos", json={
            "client_id": cid, "name": f"TEST_Vid_{TAG}", "amount": 10, "year": 2026, "month": 1,
        })
        assert rv.status_code == 200
        # Create an expense
        re = admin.post(f"{API}/expenses", json={
            "client_id": cid, "date": "2026-01-05",
            "description": f"TEST_Exp_{TAG}", "amount": 20,
            "status": "Unpaid", "year": 2026, "month": 1,
        })
        assert re.status_code == 200
        # Create a bill
        rb = admin.post(f"{API}/bills", json={
            "client_id": cid, "year": 2026, "month": 1,
            "subtotal": 100, "discount": 0, "tax": 0, "status": "Generated",
        })
        assert rb.status_code == 200

        # Confirm they exist
        assert any(v["client_id"] == cid for v in admin.get(f"{API}/videos?client_id={cid}").json())
        assert any(e["client_id"] == cid for e in admin.get(f"{API}/expenses?client_id={cid}").json())
        assert any(b["client_id"] == cid for b in admin.get(f"{API}/bills?client_id={cid}").json())

        # DELETE client
        rd = admin.delete(f"{API}/clients/{cid}")
        assert rd.status_code == 200

        # Confirm all children are gone
        assert admin.get(f"{API}/videos?client_id={cid}").json() == []
        assert admin.get(f"{API}/expenses?client_id={cid}").json() == []
        assert admin.get(f"{API}/bills?client_id={cid}").json() == []


class TestBillDelete:
    def test_delete_specific_bill(self, admin):
        # New client + 2 bills; delete first, other remains
        rc = admin.post(f"{API}/clients", json={
            "name": f"TEST_BillDel_{TAG}", "username": f"bd_{TAG}",
            "password": "pw1", "monthlyFee": 100,
        })
        cid = rc.json()["id"]
        try:
            b1 = admin.post(f"{API}/bills", json={
                "client_id": cid, "year": 2026, "month": 1,
                "subtotal": 100, "discount": 0, "tax": 0, "status": "Generated",
            }).json()
            b2 = admin.post(f"{API}/bills", json={
                "client_id": cid, "year": 2026, "month": 2,
                "subtotal": 200, "discount": 0, "tax": 0, "status": "Generated",
            }).json()
            assert b1["id"] != b2["id"]

            rd = admin.delete(f"{API}/bills/{b1['id']}")
            assert rd.status_code == 200

            listing = admin.get(f"{API}/bills?client_id={cid}").json()
            ids = [b["id"] for b in listing]
            assert b1["id"] not in ids
            assert b2["id"] in ids

            # Deleting a non-existent bill -> 404
            r_missing = admin.delete(f"{API}/bills/nope-xxx")
            assert r_missing.status_code == 404
        finally:
            admin.delete(f"{API}/clients/{cid}")


class TestCategoryPersist:
    def test_add_category_persists(self, admin):
        name = f"TEST_Cat_{TAG}"
        r = admin.post(f"{API}/categories", json={"name": name})
        assert r.status_code == 200
        values = r.json()
        assert name in values

        # GET returns it
        r2 = admin.get(f"{API}/categories")
        assert r2.status_code == 200
        assert name in r2.json()

        # Adding again is idempotent (no dup)
        r3 = admin.post(f"{API}/categories", json={"name": name})
        assert r3.status_code == 200
        assert r3.json().count(name) == 1
