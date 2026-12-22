# verify_new_endpoints.py
import urllib.request
import urllib.parse
import json
import sys

BASE_URL = "http://127.0.0.1:8000/api"

def test_post(endpoint, payload):
    url = f"{BASE_URL}/{endpoint}"
    print(f"Testing POST {url} ... ", end="")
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

def test_get_raw(endpoint):
    url = f"{BASE_URL}/{endpoint}"
    print(f"Testing GET RAW {url} ... ", end="")
    try:
        response = urllib.request.urlopen(url)
        content = response.read().decode()
        print(f"SUCCESS (status: {response.status}, length: {len(content)})")
        return content
    except Exception as e:
        print(f"FAILED: {e}")
        return None

if __name__ == "__main__":
    print("=== STARTING NEW FEATURE VERIFICATION ===")
    
    # 1. Launch a new Campaign
    camp_payload = {
        "name": "Verify Feature Campaign",
        "channel": "Email",
        "region": "North America",
        "budget": 5000.0,
        "status": "Active"
    }
    camp_res = test_post("campaigns", camp_payload)
    if camp_res and "campaigns" in camp_res:
        new_camps = [c for c in camp_res["campaigns"] if c["name"] == "Verify Feature Campaign"]
        if new_camps:
            print("  -> Campaign successfully created! Details:", new_camps[0])
        else:
            print("  -> Failed to find new campaign in response!")
            sys.exit(1)
    else:
        print("  -> Campaign POST request failed!")
        sys.exit(1)

    # 2. Create a new A/B Test
    ab_payload = {
        "name": "Verify CTA Button Color Test"
    }
    ab_res = test_post("abtesting", ab_payload)
    new_test_id = None
    if ab_res and "tests" in ab_res:
        new_tests = [t for t in ab_res["tests"] if t["name"] == "Verify CTA Button Color Test"]
        if new_tests:
            print("  -> A/B Test successfully created! Details:", new_tests[0])
            new_test_id = new_tests[0]["id"]
        else:
            print("  -> Failed to find new A/B Test in response!")
            sys.exit(1)
    else:
        print("  -> A/B Test POST request failed!")
        sys.exit(1)

    # 3. Update metrics and verify dynamic Z-Test significance calculation
    # Let's set Conversions/Visitors:
    # A (Control): 100 conversions / 1000 visitors (10% CR)
    # B (Challenger): 150 conversions / 1000 visitors (15% CR)
    # This should be highly significant!
    update_payload = {
        "variantA_conversions": 100,
        "variantA_visitors": 1000,
        "variantB_conversions": 150,
        "variantB_visitors": 1000
    }
    update_res = test_post(f"abtesting/{new_test_id}/update", update_payload)
    if update_res and "tests" in update_res:
        updated_test = [t for t in update_res["tests"] if t["id"] == new_test_id]
        if updated_test:
            test = updated_test[0]
            print(f"  -> A/B Test updated! CR A: 10%, CR B: 15%")
            print(f"  -> Calculated pValue: {test['pValue']}, Significant: {test['significant']}")
            if test['significant'] and test['pValue'] < 0.05:
                print("  -> Dynamic significance calculation works perfectly!")
            else:
                print("  -> Statistical calculation error or not significant!")
                sys.exit(1)
        else:
            print("  -> Failed to find updated A/B Test in response!")
            sys.exit(1)
    else:
        print("  -> A/B Test update POST failed!")
        sys.exit(1)

    # 4. Download Report CSV
    # Let's check report list to get a valid report ID
    import urllib.request
    try:
        rep_list_resp = urllib.request.urlopen(f"{BASE_URL}/reports")
        rep_list = json.loads(rep_list_resp.read().decode())
        if rep_list and "reports" in rep_list and len(rep_list["reports"]) > 0:
            rep_id = rep_list["reports"][0]["id"]
            csv_content = test_get_raw(f"reports/{rep_id}/download")
            if csv_content and "Date,Revenue,Profit" in csv_content:
                print("  -> Report CSV download works perfectly and contains correct header data!")
            else:
                print("  -> Downloaded report CSV is empty or incorrectly formatted!")
                sys.exit(1)
        else:
            print("  -> No reports found in database to test download!")
            sys.exit(1)
    except Exception as e:
        print(f"  -> Report download testing failed: {e}")
        sys.exit(1)

    print("=== NEW FEATURE VERIFICATION SUCCESS ===")
