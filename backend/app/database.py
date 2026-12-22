# database.py — SQLite helper functions
import sqlite3
import os
import random
from datetime import datetime, timedelta

DB_PATH = os.path.join(os.path.dirname(__file__), "datavision.db")

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Create Users table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            email TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            password TEXT NOT NULL,
            role TEXT DEFAULT 'Analyst',
            api_key TEXT
        )
    """)
    
    # Create Preferences table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS preferences (
            email TEXT PRIMARY KEY,
            theme TEXT DEFAULT 'dark',
            emailNotifications INTEGER DEFAULT 1,
            autoRefresh INTEGER DEFAULT 30,
            priorityMetric TEXT DEFAULT 'Revenue',
            apiKey TEXT
        )
    """)
    
    # Create Reports table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS reports (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            format TEXT NOT NULL,
            date TEXT NOT NULL,
            status TEXT NOT NULL,
            size TEXT NOT NULL,
            downloadUrl TEXT NOT NULL
        )
    """)
    
    # Create Integrations table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS integrations (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            status TEXT NOT NULL,
            icon TEXT NOT NULL,
            category TEXT NOT NULL,
            lastSynced TEXT NOT NULL
        )
    """)
    
    # Create Campaigns table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS campaigns (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            channel TEXT NOT NULL,
            status TEXT NOT NULL,
            impressions INTEGER DEFAULT 0,
            clicks INTEGER DEFAULT 0,
            conversions INTEGER DEFAULT 0,
            spend REAL DEFAULT 0.0,
            roi REAL DEFAULT 0.0,
            region TEXT NOT NULL
        )
    """)
    
    # Create A/B Tests table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS ab_tests (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            status TEXT NOT NULL,
            variantA_conversions INTEGER DEFAULT 0,
            variantA_visitors INTEGER DEFAULT 0,
            variantB_conversions INTEGER DEFAULT 0,
            variantB_visitors INTEGER DEFAULT 0,
            pValue REAL DEFAULT 1.0,
            significant INTEGER DEFAULT 0,
            startDate TEXT NOT NULL
        )
    """)
    
    # Create Records (transactional) table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            revenue REAL NOT NULL,
            profit REAL NOT NULL,
            expenses REAL NOT NULL,
            channel TEXT NOT NULL,
            region TEXT NOT NULL,
            product TEXT NOT NULL,
            category TEXT NOT NULL,
            icon TEXT NOT NULL,
            sales INTEGER NOT NULL,
            customer_id TEXT NOT NULL,
            customer_name TEXT NOT NULL,
            customer_email TEXT NOT NULL,
            is_uploaded INTEGER DEFAULT 0
        )
    """)
    
    conn.commit()
    
    # Seed default user if none exist
    cursor.execute("SELECT COUNT(*) FROM users")
    if cursor.fetchone()[0] == 0:
        cursor.execute(
            "INSERT INTO users (email, name, password, role, api_key) VALUES (?, ?, ?, ?, ?)",
            ("analyst@gmail.com", "Analyst", "datavision", "Senior Analyst", "dv_live_4a8b2c6e9d0f1a3b5c7d9e")
        )
        cursor.execute(
            "INSERT INTO preferences (email, theme, emailNotifications, autoRefresh, priorityMetric, apiKey) VALUES (?, ?, ?, ?, ?, ?)",
            ("analyst@gmail.com", "dark", 1, 30, "Revenue", "dv_live_4a8b2c6e9d0f1a3b5c7d9e")
        )
    
    # Seed default reports if none exist
    cursor.execute("SELECT COUNT(*) FROM reports")
    if cursor.fetchone()[0] == 0:
        cursor.executemany(
            "INSERT INTO reports (id, name, format, date, status, size, downloadUrl) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [
                ("REP-001", "Q1 Performance Review", "pdf", "2026-03-31", "Ready", "2.4 MB", "#"),
                ("REP-002", "April Sales Breakdown", "csv", "2026-04-30", "Ready", "412 KB", "#")
            ]
        )
        
    # Seed default integrations if none exist
    cursor.execute("SELECT COUNT(*) FROM integrations")
    if cursor.fetchone()[0] == 0:
        cursor.executemany(
            "INSERT INTO integrations (id, name, status, icon, category, lastSynced) VALUES (?, ?, ?, ?, ?, ?)",
            [
                ("salesforce", "Salesforce CRM", "connected", "☁️", "CRM Integration", "2 hours ago"),
                ("google_analytics", "Google Analytics 4", "connected", "📈", "Web Analytics", "10 minutes ago"),
                ("slack", "Slack Notifications", "connected", "💬", "Collaboration", "Just now"),
                ("hubspot", "HubSpot Marketing", "disconnected", "🎯", "Marketing Automation", "Never"),
                ("shopify", "Shopify Analytics", "disconnected", "🛒", "E-commerce", "Never")
            ]
        )
        
    # Seed default campaigns if none exist
    cursor.execute("SELECT COUNT(*) FROM campaigns")
    if cursor.fetchone()[0] == 0:
        rnd = random.Random(88)
        campaigns_data = [
            {"name": "Winter Clearance", "channel": "Email", "status": "Completed", "region": "North America"},
            {"name": "Spring Promo Drive", "channel": "Paid Ads", "status": "Completed", "region": "Europe"},
            {"name": "Organic Search Boost", "channel": "Organic Search", "status": "Active", "region": "All Regions"},
            {"name": "Social Video Launch", "channel": "Social Media", "status": "Active", "region": "Asia Pacific"},
            {"name": "Refer-a-Friend V2", "channel": "Referral", "status": "Active", "region": "North America"},
            {"name": "Q3 Target Campaign", "channel": "Direct", "status": "Draft", "region": "Europe"},
            {"name": "Holiday Early Bird", "channel": "Paid Ads", "status": "Draft", "region": "Latin America"},
        ]
        for idx, camp in enumerate(campaigns_data):
            is_active = camp["status"] == "Active"
            is_completed = camp["status"] == "Completed"
            
            impressions = rnd.randint(15000, 120000) if (is_active or is_completed) else 0
            clicks = int(impressions * rnd.uniform(0.02, 0.08)) if impressions > 0 else 0
            conversions = int(clicks * rnd.uniform(0.05, 0.15)) if clicks > 0 else 0
            spend = rnd.uniform(500, 8000) if (is_active or is_completed) else 0.0
            if camp["channel"] == "Organic Search":
                spend = rnd.uniform(50, 300)
            revenue = conversions * rnd.uniform(40, 150) if conversions > 0 else 0.0
            roi = ((revenue - spend) / spend * 100) if spend > 0 else 0.0
            if camp["status"] == "Draft":
                roi = 0.0
            cursor.execute(
                "INSERT INTO campaigns (id, name, channel, status, impressions, clicks, conversions, spend, roi, region) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (f"CAMP-{1000+idx}", camp["name"], camp["channel"], camp["status"], impressions, clicks, conversions, round(spend, 2), round(roi, 1), camp["region"])
            )
            
    # Seed default ab_tests if none exist
    cursor.execute("SELECT COUNT(*) FROM ab_tests")
    if cursor.fetchone()[0] == 0:
        cursor.executemany(
            "INSERT INTO ab_tests (id, name, status, variantA_conversions, variantA_visitors, variantB_conversions, variantB_visitors, pValue, significant, startDate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                ("AB-001", "Redesign Checkout Flow", "Completed", 342, 9210, 418, 9304, 0.0042, 1, "2026-02-15"),
                ("AB-002", "Sidebar Navigation Position", "Completed", 192, 5600, 198, 5580, 0.612, 0, "2026-03-01"),
                ("AB-003", "Pricing Card Layout", "Active", 84, 2400, 112, 2450, 0.038, 1, "2026-05-10"),
                ("AB-004", "Dark Mode Toggle Visibility", "Active", 14, 450, 16, 448, 0.724, 0, "2026-05-20")
            ]
        )

    # Seed transactional records if none exist
    cursor.execute("SELECT COUNT(*) FROM records")
    if cursor.fetchone()[0] == 0:
        seed_records = generate_seed_records()
        cursor.executemany(
            """INSERT INTO records (date, revenue, profit, expenses, channel, region, product, category, icon, sales, customer_id, customer_name, customer_email, is_uploaded)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)""",
            [(r["date"], r["revenue"], r["profit"], r["expenses"], r["channel"], r["region"], r["product"], r["category"], r["icon"], r["sales"], r["customer_id"], r["customer_name"], r["customer_email"]) for r in seed_records]
        )
        
    conn.commit()
    conn.close()

def generate_seed_records():
    months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
    rnd = random.Random(42)
    records = []
    channels = ["Organic Search", "Direct", "Social Media", "Referral", "Email", "Paid Ads"]
    regions = ["North America", "Europe", "Asia Pacific", "Latin America", "Middle East"]
    products = [
        {"name": "Analytics Pro Suite", "category": "Software", "icon": "📊", "price": 100.0},
        {"name": "Cloud Storage Plus", "category": "Infrastructure", "icon": "☁️", "price": 50.0},
        {"name": "AI Insights Engine", "category": "AI/ML", "icon": "🤖", "price": 200.0},
        {"name": "Security Shield", "category": "Security", "icon": "🛡️", "price": 150.0},
        {"name": "Data Pipeline Tool", "category": "DevOps", "icon": "🔧", "price": 80.0},
        {"name": "Model Trainer Beta", "category": "AI/ML", "icon": "🧠", "price": 300.0}
    ]
    names = ["Alice Smith", "Bob Jones", "Charlie Brown", "Diana Prince", "Evan Wright", 
             "Fiona Gallagher", "George Clark", "Hannah Abbott", "Ian Malcolm", "Julia Roberts",
             "Kevin Bacon", "Laura Croft", "Michael Scott", "Nina Simone", "Oscar Wilde"]
    
    customers = []
    for i, name in enumerate(names):
        email = name.lower().replace(" ", ".") + "@example.com"
        customers.append({
            "id": f"CUST-10{i:02d}",
            "name": name,
            "email": email,
            "region": rnd.choice(regions)
        })

    for month_idx, month in enumerate(months):
        num_tx = 40 + month_idx * 6 + rnd.randint(-8, 8)
        for _ in range(num_tx):
            cust = rnd.choice(customers)
            prod = rnd.choice(products)
            sales = rnd.randint(1, 3)
            
            revenue = prod["price"] * sales * rnd.uniform(0.95, 1.05)
            if cust["region"] == "North America":
                revenue *= 1.25
            
            profit = revenue * rnd.uniform(0.28, 0.38)
            expenses = revenue - profit
            channel = rnd.choice(channels)
            
            day = rnd.randint(1, 28)
            date_str = f"2025-{month_idx+1:02d}-{day:02d}"
            
            records.append({
                "date": date_str,
                "revenue": round(revenue, 2),
                "profit": round(profit, 2),
                "expenses": round(expenses, 2),
                "channel": channel,
                "region": cust["region"],
                "product": prod["name"],
                "category": prod["category"],
                "icon": prod["icon"],
                "sales": sales,
                "customer_id": cust["id"],
                "customer_name": cust["name"],
                "customer_email": cust["email"]
            })
    return records
