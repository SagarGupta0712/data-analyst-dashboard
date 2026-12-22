# verify_file_uploads.py
import urllib.request
import urllib.parse
import json
import os
import uuid
import pandas as pd

BASE_URL = "http://127.0.0.1:8000/api"

def encode_multipart_formdata(files):
    boundary = f"----WebKitFormBoundary{uuid.uuid4().hex}"
    body = bytearray()
    for field_name, (filename, content, mimetype) in files.items():
        body.extend(f"--{boundary}\r\n".encode())
        body.extend(f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"\r\n'.encode())
        body.extend(f"Content-Type: {mimetype}\r\n\r\n".encode())
        body.extend(content)
        body.extend(b"\r\n")
    body.extend(f"--{boundary}--\r\n".encode())
    content_type = f"multipart/form-data; boundary={boundary}"
    return content_type, bytes(body)

def test_file_upload(filename, content, mimetype):
    url = f"{BASE_URL}/upload?channel=All%20Channels&date_range=Last%2030%20Days&region=All%20Regions&product_status=All"
    print(f"Testing Upload {filename} ... ", end="")
    try:
        files = {
            'file': (filename, content, mimetype)
        }
        content_type, body = encode_multipart_formdata(files)
        req = urllib.request.Request(url, data=body, headers={
            'Content-Type': content_type,
            'Content-Length': str(len(body))
        })
        response = urllib.request.urlopen(req)
        resp_data = json.loads(response.read().decode())
        if response.status == 200 and "parseStats" in resp_data:
            stats = resp_data["parseStats"]
            print(f"SUCCESS! parsed_rows: {stats['parsed_rows']}, total_rows: {stats['total_rows']}, skipped_rows: {stats['skipped_rows']}")
            return True
        else:
            print(f"FAILED: status={response.status}, resp={resp_data}")
            return False
    except Exception as e:
        print(f"FAILED: {e}")
        return False

if __name__ == "__main__":
    print("=== CREATING TEST DATASETS ===")
    
    # Simple dataset with custom header variants to test fuzzy matching as well
    data = {
        'Date': ['2025-05-01', '2025-05-02', '2025-05-03'],
        'Revenue Amount': [1200.0, 850.50, 2300.0],
        'Net Profit': [400.0, 250.0, 800.0],
        'Cost': [800.0, 600.50, 1500.0],
        'Traffic Channel': ['Paid Ads', 'Email', 'Organic Search'],
        'Country Region': ['North America', 'Europe', 'Asia Pacific'],
        'Product Name': ['Cloud Storage Plus', 'AI Insights Engine', 'Analytics Pro Suite'],
        'Sales Qty': [3, 2, 5],
        'Client ID': ['CUST-TEST-1', 'CUST-TEST-2', 'CUST-TEST-3'],
        'Buyer Name': ['Alice Test', 'Bob Test', 'Charlie Test'],
        'Buyer Email': ['alice@test.com', 'bob@test.com', 'charlie@test.com']
    }
    
    df = pd.DataFrame(data)
    
    # 1. CSV
    csv_file = "test_upload.csv"
    df.to_csv(csv_file, index=False)
    with open(csv_file, "rb") as f:
        csv_bytes = f.read()
    os.remove(csv_file)
    
    # 2. Excel
    xlsx_file = "test_upload.xlsx"
    df.to_excel(xlsx_file, index=False)
    with open(xlsx_file, "rb") as f:
        xlsx_bytes = f.read()
    os.remove(xlsx_file)
    
    # 3. JSON
    json_file = "test_upload.json"
    df.to_json(json_file, orient="records")
    with open(json_file, "rb") as f:
        json_bytes = f.read()
    os.remove(json_file)
    
    # 4. Parquet
    parquet_file = "test_upload.parquet"
    df.to_parquet(parquet_file, index=False)
    with open(parquet_file, "rb") as f:
        parquet_bytes = f.read()
    os.remove(parquet_file)
    
    print("=== STARTING FILE UPLOAD VERIFICATION ===")
    
    success = True
    success &= test_file_upload("test_upload.csv", csv_bytes, "text/csv")
    success &= test_file_upload("test_upload.xlsx", xlsx_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    success &= test_file_upload("test_upload.json", json_bytes, "application/json")
    success &= test_file_upload("test_upload.parquet", parquet_bytes, "application/octet-stream")
    
    # Let's clean up state by calling the upload/reset endpoint
    try:
        reset_req = urllib.request.Request(f"{BASE_URL}/upload/reset", data=b"")
        urllib.request.urlopen(reset_req)
        print("Backend data upload state successfully reset.")
    except Exception as e:
        print(f"Failed to reset upload data: {e}")
        
    if success:
        print("=== ALL FORMATS PARSED SUCCESSFULLY! ===")
    else:
        print("=== SOME FORMAT UPLOADS FAILED! ===")
        exit(1)
