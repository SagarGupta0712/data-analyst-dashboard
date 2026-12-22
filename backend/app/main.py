# main.py — FastAPI application entry point
from fastapi import FastAPI, Query, HTTPException, UploadFile, File, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from typing import Dict, Any, Optional
import os
import random

from models import (
    DashboardResponse, AnalyticsViewResponse, CustomersViewResponse, OrdersViewResponse,
    CampaignsViewResponse, ABTestingViewResponse, ReportsViewResponse, PreferencesResponse, IntegrationsResponse,
    UserRegisterRequest, UserLoginRequest, ChangePasswordRequest, PreferencesUpdateRequest, ReportGenerateRequest,
    CampaignCreateRequest, ABTestCreateRequest, ABTestUpdateRequest
)
from services import AnalyticsService
from database import get_db_connection

app = FastAPI(title="DataVision Analytics API")

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

analytics = AnalyticsService()

@app.get("/api/health")
def health_check():
    """Simple ping route to check connection status."""
    return {"status": "healthy", "timestamp": os.getpid()}

# ==========================================
# AUTHENTICATION ROUTING
# ==========================================
@app.post("/api/auth/register")
def register_user(req: UserRegisterRequest):
    """Register a new user profile and initialize default settings."""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Check if user already exists
        cursor.execute("SELECT email FROM users WHERE email = ?", (req.email.lower().strip(),))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="This email is already registered.")
        
        api_key = f"dv_live_{random.getrandbits(80):020x}"
        cursor.execute(
            "INSERT INTO users (email, name, password, role, api_key) VALUES (?, ?, ?, ?, ?)",
            (req.email.lower().strip(), req.name, req.password, "Analyst", api_key)
        )
        cursor.execute(
            "INSERT INTO preferences (email, theme, emailNotifications, autoRefresh, priorityMetric, apiKey) VALUES (?, ?, ?, ?, ?, ?)",
            (req.email.lower().strip(), "dark", 1, 30, "Revenue", api_key)
        )
        conn.commit()
        return {"status": "registered", "email": req.email, "name": req.name}
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()

@app.post("/api/auth/login")
def login_user(req: UserLoginRequest):
    """Authenticate credentials and fetch profile metadata."""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT * FROM users WHERE email = ? AND password = ?", (req.email.lower().strip(), req.password))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=400, detail="Invalid email or password.")
        user = dict(row)
        return {
            "status": "authenticated",
            "email": user["email"],
            "name": user["name"],
            "role": user["role"],
            "apiKey": user["api_key"]
        }
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()

@app.post("/api/auth/change-password")
def change_password(req: ChangePasswordRequest):
    """Validate current password and write new password to database."""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT password FROM users WHERE email = ?", (req.email.lower().strip(),))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User profile not found.")
        if row["password"] != req.oldPassword:
            raise HTTPException(status_code=400, detail="Incorrect current password.")
        
        cursor.execute("UPDATE users SET password = ? WHERE email = ?", (req.newPassword, req.email.lower().strip()))
        conn.commit()
        return {"status": "success"}
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()


# ==========================================
# MAIN DASHBOARD / METRICS ROUTING
# ==========================================
@app.get("/api/dashboard", response_model=DashboardResponse)
def get_dashboard(
    channel: str = Query("All Channels", alias="channel"),
    date_range: str = Query("Last 30 Days", alias="date_range"),
    region: str = Query("All Regions", alias="region"),
    product_status: str = Query("All", alias="product_status")
):
    """Fetch structured dashboard statistics dynamically based on filters."""
    try:
        return analytics.get_dashboard_data(
            channel=channel,
            date_range=date_range,
            region=region,
            product_status=product_status
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/analytics", response_model=AnalyticsViewResponse)
def get_analytics(
    channel: str = Query("All Channels", alias="channel"),
    date_range: str = Query("Last 30 Days", alias="date_range"),
    region: str = Query("All Regions", alias="region")
):
    """Fetch analytics tab performance metrics."""
    try:
        return analytics.get_analytics_view_data(
            channel=channel,
            date_range=date_range,
            region=region
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/customers", response_model=CustomersViewResponse)
def get_customers(
    channel: str = Query("All Channels", alias="channel"),
    date_range: str = Query("Last 30 Days", alias="date_range"),
    region: str = Query("All Regions", alias="region")
):
    """Fetch customer profile breakdown and segments."""
    try:
        return analytics.get_customers_view_data(
            channel=channel,
            date_range=date_range,
            region=region
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/orders", response_model=OrdersViewResponse)
def get_orders(
    channel: str = Query("All Channels", alias="channel"),
    date_range: str = Query("Last 30 Days", alias="date_range"),
    region: str = Query("All Regions", alias="region")
):
    """Fetch transactional order history."""
    try:
        return analytics.get_orders_view_data(
            channel=channel,
            date_range=date_range,
            region=region
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ==========================================
# INSIGHTS TABS ROUTING
# ==========================================
@app.get("/api/campaigns", response_model=CampaignsViewResponse)
def get_campaigns(
    channel: str = Query("All Channels", alias="channel"),
    date_range: str = Query("Last 30 Days", alias="date_range"),
    region: str = Query("All Regions", alias="region")
):
    """Aggregate spend, conversions, and ROI metrics for marketing campaigns."""
    try:
        return analytics.get_campaigns_view_data(channel, date_range, region)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/abtesting", response_model=ABTestingViewResponse)
def get_ab_testing():
    """Retrieve statistical details of Checkout/Sidebar UI experiments."""
    try:
        return analytics.get_ab_testing_view_data()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/reports", response_model=ReportsViewResponse)
def get_reports():
    """Fetch list of generated reports metadata."""
    try:
        return analytics.get_reports_view_data()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/reports/generate", response_model=ReportsViewResponse)
def generate_report(req: ReportGenerateRequest):
    """Create new analytical report log in SQLite."""
    try:
        return analytics.generate_report(req.name, req.format)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/campaigns", response_model=CampaignsViewResponse)
def create_campaign(req: CampaignCreateRequest):
    """Launch a new marketing campaign."""
    try:
        return analytics.create_campaign(
            name=req.name,
            channel=req.channel,
            region=req.region,
            budget=req.budget,
            status=req.status
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/abtesting", response_model=ABTestingViewResponse)
def create_ab_test(req: ABTestCreateRequest):
    """Create a new user interface experiment."""
    try:
        return analytics.create_ab_test(name=req.name)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/abtesting/{test_id}/update", response_model=ABTestingViewResponse)
def update_ab_test(test_id: str, req: ABTestUpdateRequest):
    """Update conversions/visitors to dynamically recalculate statistical significance."""
    try:
        return analytics.update_ab_test_metrics(
            test_id=test_id,
            variantA_conversions=req.variantA_conversions,
            variantA_visitors=req.variantA_visitors,
            variantB_conversions=req.variantB_conversions,
            variantB_visitors=req.variantB_visitors
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/reports/{report_id}/download")
def download_report(report_id: str):
    """Retrieve generated report as a downloadable CSV file."""
    try:
        csv_content = analytics.download_report_file(report_id)
        if not csv_content:
            raise HTTPException(status_code=404, detail="Report file not found")
        return Response(
            content=csv_content,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=report_{report_id}.csv"}
        )
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=str(e))


# ==========================================
# SETTINGS TABS ROUTING
# ==========================================
@app.get("/api/preferences", response_model=PreferencesResponse)
def get_preferences(email: str = Query("analyst@gmail.com")):
    """Load settings configurations (theme, refresh rate, notifications) for current user."""
    try:
        return analytics.get_preferences_data(email)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/preferences", response_model=PreferencesResponse)
def update_preferences(req: PreferencesUpdateRequest):
    """Write modified settings options to preferences table."""
    try:
        return analytics.update_preferences(
            email=req.email,
            theme=req.theme,
            email_notifications=req.emailNotifications,
            auto_refresh=req.autoRefresh,
            priority_metric=req.priorityMetric,
            api_key=req.apiKey
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/integrations", response_model=IntegrationsResponse)
def get_integrations():
    """Fetch CRM, Slack, Google Analytics statuses."""
    try:
        return analytics.get_integrations_data()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/integrations/{integration_id}/toggle", response_model=IntegrationsResponse)
def toggle_integration(integration_id: str):
    """Change connection status of third-party platforms."""
    try:
        return analytics.toggle_integration(integration_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/integrations/salesforce/sync", response_model=IntegrationsResponse)
def sync_salesforce(email: str = Query("analyst@gmail.com")):
    """Simulate ingestion of CRM leads, updating campaign list, activity logs, and dashboards."""
    try:
        return analytics.sync_salesforce(email)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ==========================================
# CSV DATA UPLOAD ROUTING
# ==========================================
@app.post("/api/upload", response_model=DashboardResponse)
def upload_dashboard_data(
    file: UploadFile = File(...),
    channel: str = Query("All Channels", alias="channel"),
    date_range: str = Query("Last 30 Days", alias="date_range"),
    region: str = Query("All Regions", alias="region"),
    product_status: str = Query("All", alias="product_status")
):
    """Parse uploaded CSV data and return dashboard statistics dynamically."""
    valid_extensions = ('.csv', '.xlsx', '.json', '.parquet')
    if not any(file.filename.endswith(ext) for ext in valid_extensions):
        raise HTTPException(status_code=400, detail="Only CSV, Excel, JSON, and Parquet files are supported")
    try:
        contents = file.file.read()
        return analytics.parse_file_data(
            file_content=contents,
            filename=file.filename,
            channel=channel,
            date_range=date_range,
            region=region,
            product_status=product_status
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/upload/dashboard", response_model=DashboardResponse)
def upload_dashboard_csv(
    file: UploadFile = File(...),
    channel: str = Query("All Channels", alias="channel"),
    date_range: str = Query("Last 30 Days", alias="date_range"),
    region: str = Query("All Regions", alias="region"),
    product_status: str = Query("All", alias="product_status")
):
    """Parse uploaded CSV and return dashboard data."""
    return upload_dashboard_data(file, channel, date_range, region, product_status)

@app.post("/api/upload/analytics", response_model=AnalyticsViewResponse)
def upload_analytics_csv(
    file: UploadFile = File(...),
    channel: str = Query("All Channels", alias="channel"),
    date_range: str = Query("Last 30 Days", alias="date_range"),
    region: str = Query("All Regions", alias="region")
):
    """Parse uploaded CSV and return analytics data."""
    valid_extensions = ('.csv', '.xlsx', '.json', '.parquet')
    if not any(file.filename.endswith(ext) for ext in valid_extensions):
        raise HTTPException(status_code=400, detail="Only CSV, Excel, JSON, and Parquet files are supported")
    try:
        contents = file.file.read()
        analytics.parse_file_data(contents, file.filename, channel, date_range, region)
        return analytics.get_analytics_view_data(channel, date_range, region)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/upload/customers", response_model=CustomersViewResponse)
def upload_customers_csv(
    file: UploadFile = File(...),
    channel: str = Query("All Channels", alias="channel"),
    date_range: str = Query("Last 30 Days", alias="date_range"),
    region: str = Query("All Regions", alias="region")
):
    """Parse uploaded CSV and return customers data."""
    valid_extensions = ('.csv', '.xlsx', '.json', '.parquet')
    if not any(file.filename.endswith(ext) for ext in valid_extensions):
        raise HTTPException(status_code=400, detail="Only CSV, Excel, JSON, and Parquet files are supported")
    try:
        contents = file.file.read()
        analytics.parse_file_data(contents, file.filename, channel, date_range, region)
        return analytics.get_customers_view_data(channel, date_range, region)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/upload/orders", response_model=OrdersViewResponse)
def upload_orders_csv(
    file: UploadFile = File(...),
    channel: str = Query("All Channels", alias="channel"),
    date_range: str = Query("Last 30 Days", alias="date_range"),
    region: str = Query("All Regions", alias="region")
):
    """Parse uploaded CSV and return orders data."""
    valid_extensions = ('.csv', '.xlsx', '.json', '.parquet')
    if not any(file.filename.endswith(ext) for ext in valid_extensions):
        raise HTTPException(status_code=400, detail="Only CSV, Excel, JSON, and Parquet files are supported")
    try:
        contents = file.file.read()
        analytics.parse_file_data(contents, file.filename, channel, date_range, region)
        return analytics.get_orders_view_data(channel, date_range, region)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/upload/reset")
def reset_upload_data():
    """Clear uploaded CSV data from database, reverting calculations back to sample records."""
    try:
        analytics.reset_caching()
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ==========================================
# CODE VIEWER ROUTING
# ==========================================
@app.get("/api/code/{file_name}")
def get_source_code(file_name: str):
    """Retrieve raw Python file contents for the dashboard code drawer."""
    allowed_files = {
        "models": "models.py",
        "services": "services.py",
        "main": "main.py",
        "database": "database.py"
    }
    
    if file_name not in allowed_files:
        raise HTTPException(status_code=404, detail="File not found")
        
    filename = allowed_files[file_name]
    
    paths_to_try = [
        os.path.join(os.path.dirname(__file__), filename),
        os.path.join("backend", "app", filename),
        os.path.join("app", filename),
        filename
    ]
    
    for path in paths_to_try:
        if os.path.exists(path):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    return {"code": f.read()}
            except Exception as e:
                raise HTTPException(status_code=500, detail=f"Failed to read file: {str(e)}")
                
    return {"code": f"# {filename} could not be located on disk. Serving fallback mockup.\n# Check directory structure."}
