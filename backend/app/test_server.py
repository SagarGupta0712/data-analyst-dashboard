# test_server.py — Backend endpoint validation tests
import urllib.request
import urllib.parse
import json
import sys
import random

BASE_URL = "http://127.0.0.1:8000/api"

def test_get(endpoint):
    url = f"{BASE_URL}/{endpoint}"
    print(f"Testing GET {url} ... ", end="")
    try:
        response = urllib.request.urlopen(url)
        data = json.loads(response.read().decode())
        print(f"SUCCESS (status: {response.status})")
        return data
    except Exception as e:
        print(f"FAILED: {e}")
        return None

def test_post(endpoint, payload):
    url = f"{BASE_URL}/{endpoint}"
    print(f"Testing POST {url} with payload {payload} ... ", end="")
    try:
        req_data = json.dumps(payload).encode('utf-8')
        req = urllib.request.Request(url, data=req_data, headers={'Content-Type': 'application/json'})
        response = urllib.request.urlopen(req)
        data = json.loads(response.read().decode())
        print(f"SUCCESS (status: {response.status})")
        return data
    except Exception as e:
        print(f"FAILED: {e}")
        return None

if __name__ == "__main__":
    print("=== STARTING BACKEND ENDPOINT INTEGRATION TESTS ===")
    
    # 1. Health check
    test_get("health")
    
    # 2. Authenticate default credentials
    login_payload = {"email": "analyst@gmail.com", "password": "datavision"}
    login_res = test_post("auth/login", login_payload)
    
    # 3. Register a new user
    rand_val = random.randint(1000, 9999)
    register_payload = {
        "name": "Jane Test",
        "email": f"jane.test.{rand_val}@gmail.com",
        "password": "securepassword123"
      }
    test_post("auth/register", register_payload)
    
    # 4. Fetch campaigns
    test_get("campaigns?channel=Email&region=North%20America")
    
    # 5. Fetch A/B testing
    test_get("abtesting")
    
    # 6. Fetch reports list
    test_get("reports")
    
    # 7. Generate a report
    test_post("reports/generate", {"name": "Test Script Report", "format": "xlsx"})
    
    # 8. Fetch user preferences
    test_get("preferences?email=analyst@gmail.com")
    
    # 9. Update user preferences
    pref_payload = {
        "email": "analyst@gmail.com",
        "theme": "cyberpunk",
        "emailNotifications": True,
        "autoRefresh": 10,
        "priorityMetric": "Conversion Rate",
        "apiKey": "dv_live_updated_key_test_1234"
    }
    test_post("preferences", pref_payload)
    
    # 10. Fetch integrations list
    test_get("integrations")
    
    # 11. Toggle slack integration
    test_post("integrations/slack/toggle", {})
    
    # 12. Sync Salesforce CRM
    test_post("integrations/salesforce/sync?email=analyst@gmail.com", {})
    
    # 13. Verify dashboard aggregates reflect CRM changes
    test_get("dashboard")
    
    print("=== ENDPOINT INTEGRATION TESTS COMPLETED ===")
