"""Phase 2: Invoice workflow tests (Draft → Generated → Sent → Viewed → Paid).

Covers:
- POST /api/bills with status='Generated'
- POST /api/bills/{id}/send transitions to 'Sent To Client', idempotent, logs Resent
- POST /api/bills/{id}/view (client role) promotes Sent -> Viewed; doesn't regress
- Client can't view another client's bill (403)
- PUT /api/bills/{id} status='Paid'
- GET /api/activity scoped for client
"""
import os
import uuid
import pytest
import requests

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or "https://edit-vault-9.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"
TAG = uuid.uuid4().hex[:6]


@pytest.fixture(scope="module")
def admin_session():
    r = requests.post(f"{API}/login", json={"username": "admin", "password": "admin123"}, timeout=15)
    assert r.status_code == 200, r.text
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}", "Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def test_client(admin_session):
    """Create a fresh client + a second client for cross-access tests."""
    uname_a = f"p2fe_a_{TAG}"
    uname_b = f"p2fe_b_{TAG}"
    ra = admin_session.post(f"{API}/clients", json={
        "name": f"TEST_P2_ClientA_{TAG}",
        "username": uname_a,
        "password": "pw1",
        "monthlyFee": 100,
    })
    assert ra.status_code == 200, ra.text
    rb = admin_session.post(f"{API}/clients", json={
        "name": f"TEST_P2_ClientB_{TAG}",
        "username": uname_b,
        "password": "pw1",
        "monthlyFee": 100,
    })
    assert rb.status_code == 200, rb.text
    data = {"a_id": ra.json()["id"], "a_uname": uname_a,
            "b_id": rb.json()["id"], "b_uname": uname_b}
    yield data
    # Teardown
    admin_session.delete(f"{API}/clients/{data['a_id']}")
    admin_session.delete(f"{API}/clients/{data['b_id']}")


def _client_session(uname, pw="pw1"):
    r = requests.post(f"{API}/login", json={"username": uname, "password": pw}, timeout=15)
    assert r.status_code == 200, r.text
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}", "Content-Type": "application/json"})
    return s


# ---- Backend regression ----
class TestRegression:
    def test_admin_login(self):
        r = requests.post(f"{API}/login", json={"username": "admin", "password": "admin123"}, timeout=15)
        assert r.status_code == 200

    def test_list_clients(self, admin_session):
        r = admin_session.get(f"{API}/clients")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_list_videos(self, admin_session):
        r = admin_session.get(f"{API}/videos")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_list_bills(self, admin_session):
        r = admin_session.get(f"{API}/bills")
        assert r.status_code == 200
        assert isinstance(r.json(), list)


# ---- Bill workflow ----
class TestBillWorkflow:
    bill_id = None
    other_bill_id = None

    def test_create_generated_bill(self, admin_session, test_client):
        r = admin_session.post(f"{API}/bills", json={
            "client_id": test_client["a_id"],
            "year": 2026, "month": 1,
            "subtotal": 500, "discount": 0, "tax": 0,
            "status": "Generated",
        })
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["status"] == "Generated"
        assert data["total_amount"] == 500
        assert "invoice_no" in data
        TestBillWorkflow.bill_id = data["id"]

    def test_send_transitions_to_sent(self, admin_session):
        r = admin_session.post(f"{API}/bills/{TestBillWorkflow.bill_id}/send")
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["status"] == "Sent To Client"
        assert data.get("sent_at")

    def test_send_idempotent_and_logs_resent(self, admin_session):
        r = admin_session.post(f"{API}/bills/{TestBillWorkflow.bill_id}/send")
        assert r.status_code == 200
        assert r.json()["status"] == "Sent To Client"
        # Activity should include a "Resent invoice" entry
        act = admin_session.get(f"{API}/activity?limit=50").json()
        resent = [a for a in act if a.get("action") == "Resent invoice"]
        assert len(resent) >= 1, f"No 'Resent invoice' entry found; got actions={[a.get('action') for a in act[:10]]}"

    def test_client_view_promotes_to_viewed(self, test_client):
        s = _client_session(test_client["a_uname"])
        r = s.post(f"{API}/bills/{TestBillWorkflow.bill_id}/view")
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["status"] == "Viewed"
        assert data.get("viewed_at")

    def test_client_view_idempotent_no_regress(self, test_client):
        s = _client_session(test_client["a_uname"])
        r = s.post(f"{API}/bills/{TestBillWorkflow.bill_id}/view")
        assert r.status_code == 200
        assert r.json()["status"] == "Viewed"  # not regressing to 'Sent To Client'

    def test_other_client_cannot_view(self, admin_session, test_client):
        # Create a bill for client A already exists; log in as client B and try to view it
        s = _client_session(test_client["b_uname"])
        r = s.post(f"{API}/bills/{TestBillWorkflow.bill_id}/view")
        assert r.status_code == 403

    def test_admin_marks_paid(self, admin_session):
        r = admin_session.put(f"{API}/bills/{TestBillWorkflow.bill_id}", json={"status": "Paid"})
        assert r.status_code == 200
        assert r.json()["status"] == "Paid"

        # GET to verify persistence
        r2 = admin_session.get(f"{API}/bills/{TestBillWorkflow.bill_id}")
        assert r2.status_code == 200
        assert r2.json()["status"] == "Paid"


# ---- Activity scoping ----
class TestActivityScoping:
    def test_admin_sees_all(self, admin_session):
        r = admin_session.get(f"{API}/activity")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_client_sees_only_own(self, test_client):
        s = _client_session(test_client["a_uname"])
        r = s.get(f"{API}/activity")
        assert r.status_code == 200
        entries = r.json()
        # All returned entries must match this client's name
        expected_name = f"TEST_P2_ClientA_{TAG}"
        for e in entries:
            assert e.get("client") == expected_name, f"Leaked entry: {e}"
