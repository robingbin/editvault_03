"""Regression tests for the EditVault backend.

Covers the 4 recently reported bugs + baseline CRUD:
1. Client credential updates persist via API
2. Client portal data endpoints (videos/expenses/bills scoped for client)
3. Admin credential updates persist via API
4. POST /api/maintenance/clear_all wipes business data but keeps admins
"""

import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/") or "http://localhost:8001"
API = f"{BASE_URL}/api"

TAG = uuid.uuid4().hex[:6]


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------
@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(f"{API}/login", json={"username": "admin", "password": "admin123"}, timeout=15)
    assert r.status_code == 200, f"admin login failed: {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="session")
def admin_client(admin_token):
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"})
    return s


# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------
class TestAuth:
    def test_login_admin(self):
        r = requests.post(f"{API}/login", json={"username": "admin", "password": "admin123"}, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["profile"]["role"] == "admin"
        assert data["profile"]["username"] == "admin"
        assert isinstance(data["token"], str) and len(data["token"]) > 10

    def test_login_bad_password(self):
        r = requests.post(f"{API}/login", json={"username": "admin", "password": "wrong"}, timeout=15)
        assert r.status_code == 401

    def test_me_requires_auth(self):
        r = requests.get(f"{API}/me", timeout=15)
        assert r.status_code == 401

    def test_me_with_token(self, admin_client):
        r = admin_client.get(f"{API}/me")
        assert r.status_code == 200
        assert r.json()["role"] == "admin"


# ---------------------------------------------------------------------------
# Client CRUD + credential updates (Bug #1)
# ---------------------------------------------------------------------------
class TestClientCredentials:
    created_id = None

    def test_create_client(self, admin_client):
        payload = {
            "name": f"TEST_Client_{TAG}",
            "username": f"test_cli_{TAG}",
            "password": "clientpass1",
            "monthlyFee": 100.0,
        }
        r = admin_client.post(f"{API}/clients", json=payload)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["name"] == payload["name"]
        assert data["username"] == payload["username"]
        assert "password_hash" not in data
        TestClientCredentials.created_id = data["id"]

    def test_client_appears_in_list(self, admin_client):
        r = admin_client.get(f"{API}/clients")
        assert r.status_code == 200
        ids = [c["id"] for c in r.json()]
        assert TestClientCredentials.created_id in ids

    def test_client_can_login_initial(self):
        r = requests.post(f"{API}/login", json={"username": f"test_cli_{TAG}", "password": "clientpass1"}, timeout=15)
        assert r.status_code == 200
        assert r.json()["profile"]["role"] == "client"

    def test_update_client_username_and_password(self, admin_client):
        cid = TestClientCredentials.created_id
        new_username = f"test_cli_{TAG}_new"
        r = admin_client.put(
            f"{API}/clients/{cid}",
            json={"username": new_username, "password": "clientpass2"},
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["username"] == new_username

        # GET to verify persistence
        r2 = admin_client.get(f"{API}/clients/{cid}")
        assert r2.status_code == 200
        assert r2.json()["username"] == new_username

    def test_login_with_new_client_credentials(self):
        # Old creds must fail
        r_old = requests.post(f"{API}/login", json={"username": f"test_cli_{TAG}", "password": "clientpass1"}, timeout=15)
        assert r_old.status_code == 401

        # New creds must work
        r_new = requests.post(
            f"{API}/login",
            json={"username": f"test_cli_{TAG}_new", "password": "clientpass2"},
            timeout=15,
        )
        assert r_new.status_code == 200
        assert r_new.json()["profile"]["role"] == "client"


# ---------------------------------------------------------------------------
# Client portal data scoping (Bug #2)
# ---------------------------------------------------------------------------
class TestClientPortalData:
    def _client_session(self):
        r = requests.post(
            f"{API}/login",
            json={"username": f"test_cli_{TAG}_new", "password": "clientpass2"},
            timeout=15,
        )
        assert r.status_code == 200
        tok = r.json()["token"]
        s = requests.Session()
        s.headers.update({"Authorization": f"Bearer {tok}", "Content-Type": "application/json"})
        return s

    def test_admin_can_create_video_for_client(self, admin_client):
        cid = TestClientCredentials.created_id
        payload = {
            "client_id": cid,
            "name": f"TEST_Video_{TAG}",
            "amount": 50,
            "year": 2026,
            "month": 1,
        }
        r = admin_client.post(f"{API}/videos", json=payload)
        assert r.status_code == 200, r.text
        vid = r.json()
        assert vid["client_id"] == cid
        TestClientPortalData.video_id = vid["id"]

    def test_client_sees_own_videos(self):
        s = self._client_session()
        r = s.get(f"{API}/videos")
        assert r.status_code == 200
        vids = r.json()
        assert any(v["id"] == TestClientPortalData.video_id for v in vids)

    def test_client_sees_own_expenses_and_bills(self):
        s = self._client_session()
        r_e = s.get(f"{API}/expenses")
        r_b = s.get(f"{API}/bills")
        assert r_e.status_code == 200
        assert r_b.status_code == 200
        assert isinstance(r_e.json(), list)
        assert isinstance(r_b.json(), list)

    def test_client_can_approve_video(self):
        s = self._client_session()
        vid_id = TestClientPortalData.video_id
        r = s.put(f"{API}/videos/{vid_id}", json={"client_status": "Approved"})
        assert r.status_code == 200, r.text
        assert r.json()["client_status"] == "Approved"

        # Verify persistence
        r2 = s.get(f"{API}/videos")
        v = next((x for x in r2.json() if x["id"] == vid_id), None)
        assert v is not None
        assert v["client_status"] == "Approved"

    def test_client_can_set_posted_date_and_lock(self):
        s = self._client_session()
        vid_id = TestClientPortalData.video_id
        r = s.put(
            f"{API}/videos/{vid_id}",
            json={"posted_date": "2026-01-15", "client_locked": True},
        )
        assert r.status_code == 200
        # Reload to verify
        r2 = s.get(f"{API}/videos")
        v = next((x for x in r2.json() if x["id"] == vid_id), None)
        assert v["posted_date"] == "2026-01-15"
        assert v["client_locked"] is True


# ---------------------------------------------------------------------------
# Admin credential updates (Bug #3)
# ---------------------------------------------------------------------------
class TestAdminCredentials:
    def test_create_admin(self, admin_client):
        payload = {"full_name": "TEST Admin", "username": f"test_adm_{TAG}", "password": "admpass1"}
        r = admin_client.post(f"{API}/admins", json=payload)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["username"] == payload["username"]
        assert data["role"] == "admin"
        TestAdminCredentials.admin_id = data["id"]

    def test_new_admin_appears_in_list(self, admin_client):
        r = admin_client.get(f"{API}/admins")
        assert r.status_code == 200
        ids = [a["id"] for a in r.json()]
        assert TestAdminCredentials.admin_id in ids

    def test_new_admin_can_login(self):
        r = requests.post(f"{API}/login", json={"username": f"test_adm_{TAG}", "password": "admpass1"}, timeout=15)
        assert r.status_code == 200

    def test_update_admin_full_name_only(self, admin_client):
        aid = TestAdminCredentials.admin_id
        r = admin_client.put(f"{API}/admins/{aid}", json={"full_name": "TEST Admin Renamed"})
        assert r.status_code == 200
        assert r.json()["full_name"] == "TEST Admin Renamed"

    def test_update_admin_password_via_api(self, admin_client):
        aid = TestAdminCredentials.admin_id
        r = admin_client.put(f"{API}/admins/{aid}", json={"password": "admpass2"})
        assert r.status_code == 200

        # Old password must fail
        r_old = requests.post(
            f"{API}/login", json={"username": f"test_adm_{TAG}", "password": "admpass1"}, timeout=15
        )
        assert r_old.status_code == 401
        # New password works
        r_new = requests.post(
            f"{API}/login", json={"username": f"test_adm_{TAG}", "password": "admpass2"}, timeout=15
        )
        assert r_new.status_code == 200

    def test_delete_admin(self, admin_client):
        aid = TestAdminCredentials.admin_id
        r = admin_client.delete(f"{API}/admins/{aid}")
        assert r.status_code == 200
        # confirm removed
        r2 = admin_client.get(f"{API}/admins")
        ids = [a["id"] for a in r2.json()]
        assert aid not in ids


# ---------------------------------------------------------------------------
# Company settings
# ---------------------------------------------------------------------------
class TestCompanySettings:
    def test_update_company_settings_persist(self, admin_client):
        r = admin_client.put(
            f"{API}/settings/company",
            json={"name": f"TEST Studio {TAG}", "website": "https://example.test"},
        )
        assert r.status_code == 200
        data = r.json()
        assert data["name"] == f"TEST Studio {TAG}"
        assert data["website"] == "https://example.test"

        # GET to verify
        r2 = admin_client.get(f"{API}/settings/company")
        assert r2.status_code == 200
        assert r2.json()["name"] == f"TEST Studio {TAG}"


# ---------------------------------------------------------------------------
# Clear all (Bug #4)
# ---------------------------------------------------------------------------
class TestClearAll:
    def test_clear_all_requires_confirmation(self, admin_client):
        r = admin_client.post(f"{API}/maintenance/clear_all", json={"confirm": "no"})
        assert r.status_code == 400

    def test_clear_all_requires_admin(self):
        # Client token should not be allowed. Log in as our test client (still exists).
        r_login = requests.post(
            f"{API}/login",
            json={"username": f"test_cli_{TAG}_new", "password": "clientpass2"},
            timeout=15,
        )
        if r_login.status_code != 200:
            pytest.skip("Test client not available")
        tok = r_login.json()["token"]
        r = requests.post(
            f"{API}/maintenance/clear_all",
            json={"confirm": "CLEAR ALL DATA"},
            headers={"Authorization": f"Bearer {tok}"},
            timeout=15,
        )
        assert r.status_code == 403

    def test_clear_all_success_wipes_business_but_keeps_admin(self, admin_client):
        # Pre-check counts (admins should exist)
        adm_before = admin_client.get(f"{API}/admins").json()
        assert len(adm_before) >= 1

        r = admin_client.post(f"{API}/maintenance/clear_all", json={"confirm": "CLEAR ALL DATA"})
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["ok"] == "true"
        assert "cleared" in data

        # Clients/videos should be empty now
        assert admin_client.get(f"{API}/clients").json() == []
        assert admin_client.get(f"{API}/videos").json() == []
        assert admin_client.get(f"{API}/expenses").json() == []
        assert admin_client.get(f"{API}/bills").json() == []

        # Admin list untouched
        adm_after = admin_client.get(f"{API}/admins").json()
        assert len(adm_after) >= 1
        # Admin can still login
        r_login = requests.post(f"{API}/login", json={"username": "admin", "password": "admin123"}, timeout=15)
        assert r_login.status_code == 200
