"""Iteration 4: DELETE /api/categories/{name} + POST /api/videos sanity."""
import os
import urllib.parse
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://edit-vault-9.preview.emergentagent.com").rstrip("/")


@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(f"{BASE_URL}/api/login", json={"username": "admin", "password": "admin123"})
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="module")
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


@pytest.fixture(scope="module")
def test_client(admin_headers):
    payload = {"name": "Cat Bug Client", "username": "cat_bug_client_it4", "password": "pw12345"}
    r = requests.post(f"{BASE_URL}/api/clients", json=payload, headers=admin_headers)
    assert r.status_code in (200, 201), r.text
    client = r.json()
    yield client
    requests.delete(f"{BASE_URL}/api/clients/{client['id']}", headers=admin_headers)


def test_list_categories(admin_headers):
    r = requests.get(f"{BASE_URL}/api/categories", headers=admin_headers)
    assert r.status_code == 200
    assert isinstance(r.json(), list)
    assert len(r.json()) >= 1


def test_add_and_delete_category(admin_headers):
    name = "TEST_Cat_it4_del"
    # Add
    r = requests.post(f"{BASE_URL}/api/categories", json={"name": name}, headers=admin_headers)
    assert r.status_code == 200
    assert name in r.json()
    # Delete
    r = requests.delete(f"{BASE_URL}/api/categories/{name}", headers=admin_headers)
    assert r.status_code == 200, r.text
    assert name not in r.json()
    # GET confirms
    r = requests.get(f"{BASE_URL}/api/categories", headers=admin_headers)
    assert name not in r.json()


def test_delete_nonexistent_category_returns_404(admin_headers):
    r = requests.delete(f"{BASE_URL}/api/categories/DoesNotExist_it4_xyz", headers=admin_headers)
    assert r.status_code == 404


def test_delete_last_category_returns_400(admin_headers):
    # Snapshot current categories
    r = requests.get(f"{BASE_URL}/api/categories", headers=admin_headers)
    original = r.json()
    assert len(original) >= 1

    # Delete all but one
    to_delete = original[1:]
    for c in to_delete:
        rr = requests.delete(f"{BASE_URL}/api/categories/{urllib.parse.quote(c, safe='')}", headers=admin_headers)
        assert rr.status_code == 200, f"Failed to delete {c}: {rr.text}"

    # Try to delete the last one -> 400
    remaining = requests.get(f"{BASE_URL}/api/categories", headers=admin_headers).json()
    assert len(remaining) == 1
    last = remaining[0]
    rr = requests.delete(f"{BASE_URL}/api/categories/{urllib.parse.quote(last, safe='')}", headers=admin_headers)
    assert rr.status_code == 400, rr.text

    # Restore original list
    for c in to_delete:
        requests.post(f"{BASE_URL}/api/categories", json={"name": c}, headers=admin_headers)
    final = requests.get(f"{BASE_URL}/api/categories", headers=admin_headers).json()
    assert set(final) >= set(original)


def test_create_video_sanity(admin_headers, test_client):
    payload = {
        "client_id": test_client["id"],
        "name": "TEST_video_it4",
        "category": "General",
        "amount": 1234,
        "year": 2026,
        "month": 1,
    }
    # Try common category first, then fetch actual
    cats = requests.get(f"{BASE_URL}/api/categories", headers=admin_headers).json()
    payload["category"] = cats[0]
    r = requests.post(f"{BASE_URL}/api/videos", json=payload, headers=admin_headers)
    assert r.status_code in (200, 201), r.text
    video = r.json()
    assert video["name"] == "TEST_video_it4"
    assert video["amount"] == 1234
    vid = video["id"]

    # GET to verify persistence
    r = requests.get(f"{BASE_URL}/api/videos?client_id={test_client['id']}", headers=admin_headers)
    assert r.status_code == 200
    ids = [v["id"] for v in r.json()]
    assert vid in ids

    # Cleanup
    requests.delete(f"{BASE_URL}/api/videos/{vid}", headers=admin_headers)


def test_non_admin_cannot_delete_category(admin_headers, test_client):
    r = requests.post(f"{BASE_URL}/api/login", json={"username": "cat_bug_client_it4", "password": "pw12345"})
    assert r.status_code == 200, r.text
    client_token = r.json()["token"]
    headers = {"Authorization": f"Bearer {client_token}"}
    r = requests.delete(f"{BASE_URL}/api/categories/General", headers=headers)
    assert r.status_code in (401, 403)
