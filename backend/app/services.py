# services.py — Business logic and data aggregation
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
import random
import csv
import io
import sqlite3
import math
import pandas as pd

from models import (
    KPIMetric, SparklineData, Product,
    ActivityEvent, ChartDataset, ChangeDirection,
    DashboardResponse, AnalyticsViewResponse, CustomerProfile,
    CustomersViewResponse, OrderRecord, OrdersViewResponse,
    CampaignRecord, CampaignsViewResponse, ABTestRecord, ABTestingViewResponse,
    ReportMetadata, ReportsViewResponse, PreferencesResponse, IntegrationItem,
    IntegrationsResponse
)
from database import get_db_connection, init_db

class AnalyticsService:
    def __init__(self):
        init_db()
        self.months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
        # Monthly distribution multipliers for campaign trends
        self.campaign_multipliers = [0.05, 0.06, 0.08, 0.07, 0.09, 0.11, 0.12, 0.10, 0.09, 0.08, 0.07, 0.08]

    def _normal_cdf(self, z: float) -> float:
        # Abramowitz and Stegun formula 26.2.17
        # Absolute error less than 7.5e-8
        t = 1.0 / (1.0 + 0.2316419 * abs(z))
        d = 0.3989422804014327  # 1 / sqrt(2*pi)
        prob = d * math.exp(-0.5 * z * z) * t * (
            0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))
        )
        if z > 0:
            return 1.0 - prob
        return prob

    def calculate_z_test_significance(self, conv_a: int, vis_a: int, conv_b: int, vis_b: int) -> tuple:
        if vis_a <= 0 or vis_b <= 0:
            return 1.0, False
        pa = conv_a / vis_a
        pb = conv_b / vis_b
        pooled_p = (conv_a + conv_b) / (vis_a + vis_b)
        if pooled_p <= 0 or pooled_p >= 1:
            return 1.0, False
        se = math.sqrt(pooled_p * (1 - pooled_p) * (1 / vis_a + 1 / vis_b))
        if se == 0:
            return 1.0, False
        z_score = (pb - pa) / se
        p_val = 2 * (1.0 - self._normal_cdf(abs(z_score)))
        significant = p_val < 0.05
        return round(p_val, 4), significant

    def _get_active_records(self) -> List[Dict[str, Any]]:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Check if there are uploaded records
        cursor.execute("SELECT COUNT(*) FROM records WHERE is_uploaded = 1")
        has_uploaded = cursor.fetchone()[0] > 0
        
        if has_uploaded:
            cursor.execute("SELECT * FROM records WHERE is_uploaded = 1")
        else:
            cursor.execute("SELECT * FROM records WHERE is_uploaded = 0")
            
        rows = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        # Parse date strings dynamically to datetime objects
        for r in rows:
            d_str = str(r.get("date", "2025-01-01")).split()[0]
            dt = None
            for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%Y/%m/%d", "%d-%m-%Y"):
                try:
                    dt = datetime.strptime(d_str, fmt)
                    break
                except ValueError:
                    continue
            if not dt:
                dt = datetime(2025, 1, 1)
            r["date_obj"] = dt
            
        return rows

    def reset_caching(self):
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM records WHERE is_uploaded = 1")
        conn.commit()
        conn.close()

    def _filter_records(self, records: List[Dict[str, Any]], channel: str, date_range: str, region: str) -> List[Dict[str, Any]]:
        filtered = []
        parsed_records = []
        
        for r in records:
            dt = r.get("date_obj")
            if not dt:
                d_str = str(r.get("date", "2025-01-01")).split()[0]
                for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%Y/%m/%d", "%d-%m-%Y"):
                    try:
                        dt = datetime.strptime(d_str, fmt)
                        break
                    except ValueError:
                        continue
                if not dt:
                    dt = datetime(2025, 1, 1)
                r["date_obj"] = dt
            parsed_records.append((dt, r))
            
        if not parsed_records:
            return []
            
        max_date = max(item[0] for item in parsed_records)
        
        for dt, r in parsed_records:
            # 1. Date filter
            if date_range == "Last 7 Days":
                if dt < max_date - timedelta(days=7):
                    continue
            elif date_range == "Last 30 Days":
                if dt < max_date - timedelta(days=30):
                    continue
            elif date_range == "Last 90 Days":
                if dt < max_date - timedelta(days=90):
                    continue
            elif date_range == "This Year":
                if dt.year != max_date.year:
                    continue
            
            # 2. Region filter
            r_region = r.get("region", "North America")
            if region != "All Regions":
                if region.lower() not in r_region.lower():
                    continue
                    
            # 3. Channel filter
            r_channel = r.get("channel", "Direct")
            if channel != "All Channels":
                chan_lower = channel.lower()
                r_chan_lower = r_channel.lower()
                
                match = False
                if chan_lower in r_chan_lower:
                    match = True
                elif chan_lower == "paid search" and ("paid" in r_chan_lower or "ads" in r_chan_lower):
                    match = True
                elif chan_lower == "organic" and "organic" in r_chan_lower:
                    match = True
                elif chan_lower == "social" and "social" in r_chan_lower:
                    match = True
                elif chan_lower == "referral" and "referral" in r_chan_lower:
                    match = True
                elif chan_lower == "email" and "email" in r_chan_lower:
                    match = True
                
                if not match:
                    continue
                    
            filtered.append(r)
            
        return filtered

    def get_dashboard_data(self, channel: str = "All Channels", date_range: str = "Last 30 Days", region: str = "All Regions", product_status: str = "All") -> DashboardResponse:
        active = self._get_active_records()
        filtered = self._filter_records(active, channel, date_range, region)
        
        total_revenue = sum(r["revenue"] for r in filtered)
        total_sales = sum(r["sales"] for r in filtered)
        unique_users = len(set(r["customer_id"] for r in filtered))
        
        conv_base = round((total_sales / (total_sales * 25 + 1)) * 100, 1) if total_sales > 0 else 3.2
        if conv_base == 0.0:
            conv_base = 3.2
            
        aov_base = round(total_revenue / total_sales) if total_sales > 0 else 0
            
        kpis = [
            KPIMetric(label="Total Revenue", value=round(total_revenue), formatted=f"${round(total_revenue):,}", icon="💰", changePercent=12.5, changeDirection=ChangeDirection.UP),
            KPIMetric(label="Active Users", value=unique_users, formatted=f"{unique_users:,}", icon="👥", changePercent=8.3, changeDirection=ChangeDirection.UP),
            KPIMetric(label="Conversion Rate", value=conv_base, formatted=f"{conv_base}%", icon="🎯", changePercent=1.2, changeDirection=ChangeDirection.DOWN),
            KPIMetric(label="Avg. Order Value", value=aov_base, formatted=f"${aov_base}", icon="📦", changePercent=4.7, changeDirection=ChangeDirection.UP)
        ]

        monthly_revenue = {m: 0.0 for m in self.months}
        for r in filtered:
            m_name = r.get("month") or self.months[r["date_obj"].month - 1]
            if m_name in monthly_revenue:
                monthly_revenue[m_name] += r["revenue"]
            
        sparkline_points = [round(v / 10) for v in monthly_revenue.values()]
        
        sparklines = [
            SparklineData(
                label="Sessions Today",
                currentValue=f"{round(unique_users / 30):,}" if unique_users > 30 else f"{unique_users}",
                dataPoints=sparkline_points if len(sparkline_points) >= 12 else [120, 145, 132, 168, 155, 190, 175, 210, 198, 230, 220, 250],
                color="#4f7df9"
            ),
            SparklineData(
                label="Bounce Rate",
                currentValue="32.4%",
                dataPoints=[38, 35, 37, 33, 36, 32, 34, 31, 33, 30, 32, 29],
                color="#f87171"
            ),
            SparklineData(
                label="Avg. Duration",
                currentValue="4m 32s",
                dataPoints=[210, 225, 218, 240, 235, 260, 252, 275, 268, 290, 285, 300],
                color="#34d399"
            )
        ]

        monthly_profit = {m: 0.0 for m in self.months}
        monthly_expenses = {m: 0.0 for m in self.months}
        for r in filtered:
            m_name = r.get("month") or self.months[r["date_obj"].month - 1]
            if m_name in monthly_profit:
                monthly_profit[m_name] += r["profit"]
                monthly_expenses[m_name] += r["expenses"]

        charts = {
            "revenue": [round(monthly_revenue[m]) for m in self.months],
            "profit": [round(monthly_profit[m]) for m in self.months],
            "expenses": [round(monthly_expenses[m]) for m in self.months]
        }

        channel_rev = {}
        for r in filtered:
            chan = r.get("channel", "Direct")
            chan_label = chan
            for normal in ["Organic Search", "Direct", "Social Media", "Referral", "Email", "Paid Ads"]:
                if normal.lower() in chan.lower() or (normal == "Paid Ads" and "paid" in chan.lower()):
                    chan_label = normal
                    break
            channel_rev[chan_label] = channel_rev.get(chan_label, 0.0) + r["revenue"]

        tot_rev_source = sum(channel_rev.values()) or 1.0
        traffic_sources = ChartDataset(
            labels=list(channel_rev.keys())[:6],
            data=[round((v / tot_rev_source) * 100, 1) for v in channel_rev.values()][:6]
        )
        if not traffic_sources.labels:
            traffic_sources = ChartDataset(labels=["Direct"], data=[100.0])

        channel_sls = {}
        for r in filtered:
            chan = r.get("channel", "Direct")
            chan_label = "Direct"
            for normal in ["Organic", "Paid Search", "Social", "Email", "Referral", "Display"]:
                if normal.lower() in chan.lower() or (normal == "Paid Search" and "paid" in chan.lower()):
                    chan_label = normal
                    break
            channel_sls[chan_label] = channel_sls.get(chan_label, 0) + r["sales"]

        channel_conversions = ChartDataset(
            labels=list(channel_sls.keys())[:6],
            data=[float(v) for v in channel_sls.values()][:6]
        )
        if not channel_conversions.labels:
            channel_conversions = ChartDataset(labels=["Direct"], data=[float(total_sales)])

        region_revenue_dict = {}
        for r in filtered:
            reg = r.get("region", "North America")
            reg_label = reg
            for normal_reg in ["North America", "Europe", "Asia Pacific", "Latin America", "Middle East"]:
                if normal_reg.lower() in reg.lower():
                    reg_label = normal_reg
                    break
            region_revenue_dict[reg_label] = region_revenue_dict.get(reg_label, 0.0) + r["revenue"]

        region_revenue = ChartDataset(
            labels=list(region_revenue_dict.keys())[:5],
            data=[round(v) for v in region_revenue_dict.values()][:5]
        )
        if not region_revenue.labels:
            region_revenue = ChartDataset(labels=["North America"], data=[round(total_revenue)])

        prod_data = {}
        for r in filtered:
            pname = r.get("product", "Analytics Pro Suite")
            cat = r.get("category", "Software")
            icon = r.get("icon", "📊")
            if pname not in prod_data:
                prod_data[pname] = {"category": cat, "icon": icon, "revenue": 0.0, "sales": 0}
            prod_data[pname]["revenue"] += r["revenue"]
            prod_data[pname]["sales"] += r["sales"]

        products_list = []
        bg_colors = ["rgba(79,125,249,0.15)", "rgba(52,211,153,0.15)", "rgba(167,139,250,0.15)", "rgba(251,191,36,0.15)", "rgba(34,211,238,0.15)"]
        for idx, (pname, pval) in enumerate(prod_data.items()):
            perf = min(100, max(30, round((pval["revenue"] / (total_revenue + 1.0)) * 500)))
            status_text = "Active" if perf > 70 else "Beta" if perf > 50 else "Review"
            status = "success" if perf > 70 else "warning" if perf > 50 else "danger"
            
            products_list.append(Product(
                name=pname,
                category=pval["category"],
                icon=pval["icon"],
                bgColor=bg_colors[idx % len(bg_colors)],
                revenue=f"${round(pval['revenue']):,}",
                sales=pval["sales"],
                status=status,
                statusText=status_text,
                performance=perf
            ))
        
        products_list.sort(key=lambda p: p.sales, reverse=True)
        if product_status == "Active":
            products = [p for p in products_list if p.statusText in ["Active", "Beta"]]
        elif product_status == "Draft":
            products = [p for p in products_list if p.statusText in ["Review", "Draft"]]
        else:
            products = products_list[:5]

        activities = [
            ActivityEvent(color='#4f7df9', text=f"<strong>Calculated statistics</strong> for {len(filtered)} records dynamically.", time="Just now"),
            ActivityEvent(color='#34d399', text=f"<strong>Max revenue item:</strong> '{products_list[0].name if products_list else 'None'}' with {products_list[0].sales if products_list else 0} sales.", time="5 minutes ago"),
            ActivityEvent(color='#a78bfa', text=f"<strong>Top Region</strong>: {region_revenue.labels[0] if region_revenue.labels else 'None'} leads regional sales.", time="12 minutes ago")
        ]

        return DashboardResponse(
            kpis=kpis,
            sparklines=sparklines,
            products=products,
            activities=activities,
            charts=charts,
            trafficSources=traffic_sources,
            channelConversions=channel_conversions,
            regionRevenue=region_revenue
        )

    def get_analytics_view_data(self, channel: str = "All Channels", date_range: str = "Last 30 Days", region: str = "All Regions") -> AnalyticsViewResponse:
        active = self._get_active_records()
        filtered = self._filter_records(active, channel, date_range, region)
        
        total_revenue = sum(r["revenue"] for r in filtered)
        total_sales = sum(r["sales"] for r in filtered)
        unique_users = len(set(r["customer_id"] for r in filtered))
        aov = round(total_revenue / total_sales) if total_sales > 0 else 0
        conv_rate = round((total_sales / (total_sales * 25 + 1)) * 100, 1) if total_sales > 0 else 3.2
        
        kpis = [
            KPIMetric(label="Total Revenue", value=round(total_revenue), formatted=f"${round(total_revenue):,}", icon="💰", changePercent=12.5, changeDirection=ChangeDirection.UP),
            KPIMetric(label="Active Users", value=unique_users, formatted=f"{unique_users:,}", icon="👥", changePercent=8.3, changeDirection=ChangeDirection.UP),
            KPIMetric(label="Conversion Rate", value=conv_rate, formatted=f"{conv_rate}%", icon="🎯", changePercent=1.2, changeDirection=ChangeDirection.DOWN),
            KPIMetric(label="Avg. Order Value", value=aov, formatted=f"${aov}", icon="📦", changePercent=4.7, changeDirection=ChangeDirection.UP)
        ]
        
        monthly_revenue = {m: 0.0 for m in self.months}
        monthly_profit = {m: 0.0 for m in self.months}
        monthly_expenses = {m: 0.0 for m in self.months}
        
        for r in filtered:
            m_name = r.get("month") or self.months[r["date_obj"].month - 1]
            if m_name in monthly_revenue:
                monthly_revenue[m_name] += r["revenue"]
                monthly_profit[m_name] += r["profit"]
                monthly_expenses[m_name] += r["expenses"]
            
        revenue_trend = ChartDataset(labels=self.months, data=[round(monthly_revenue[m]) for m in self.months])
        profit_trend = ChartDataset(labels=self.months, data=[round(monthly_profit[m]) for m in self.months])
        expenses_trend = ChartDataset(labels=self.months, data=[round(monthly_expenses[m]) for m in self.months])
        
        margins = []
        for m in self.months:
            rev = monthly_revenue[m]
            prof = monthly_profit[m]
            margin = round((prof / rev) * 100, 1) if rev > 0 else 0.0
            margins.append(margin)
        profit_margins = ChartDataset(labels=self.months, data=margins)
        
        cat_rev = {}
        for r in filtered:
            cat = r.get("category", "Software")
            cat_rev[cat] = cat_rev.get(cat, 0.0) + r["revenue"]
            
        category_breakdown = ChartDataset(
            labels=list(cat_rev.keys()),
            data=[round(v) for v in cat_rev.values()]
        )
        
        return AnalyticsViewResponse(
            kpis=kpis,
            revenueTrend=revenue_trend,
            profitTrend=profit_trend,
            expensesTrend=expenses_trend,
            categoryBreakdown=category_breakdown,
            profitMargins=profit_margins
        )

    def get_customers_view_data(self, channel: str = "All Channels", date_range: str = "Last 30 Days", region: str = "All Regions") -> CustomersViewResponse:
        active = self._get_active_records()
        filtered = self._filter_records(active, channel, date_range, region)
        
        cust_map = {}
        for r in filtered:
            cid = r.get("customer_id")
            if not cid:
                continue
            if cid not in cust_map:
                cust_map[cid] = {
                    "id": cid,
                    "name": r.get("customer_name", f"Customer {cid}"),
                    "email": r.get("customer_email", "cust@example.com"),
                    "region": r.get("region", "North America"),
                    "orders": 0,
                    "spend": 0.0,
                    "dates": []
                }
            cust_map[cid]["orders"] += 1
            cust_map[cid]["spend"] += r["revenue"]
            cust_map[cid]["dates"].append(r["date_obj"])
            
        profiles = []
        segment_counts = {"Champions": 0, "Loyal": 0, "At Risk": 0, "Hibernating": 0, "New": 0}
        
        if filtered:
            all_dates = [r["date_obj"] for r in filtered if "date_obj" in r]
            max_date = max(all_dates) if all_dates else datetime(2025, 12, 31)
        else:
            max_date = datetime(2025, 12, 31)
            
        for cid, info in cust_map.items():
            last_dt = max(info["dates"]) if info["dates"] else datetime(2025, 1, 1)
            days_inactive = (max_date - last_dt).days
            
            if days_inactive > 120:
                segment = "Hibernating"
            elif days_inactive > 60:
                segment = "At Risk"
            elif info["spend"] >= 600 and info["orders"] >= 3:
                segment = "Champions"
            elif info["spend"] >= 250 and info["orders"] >= 2:
                segment = "Loyal"
            else:
                segment = "New"
                
            segment_counts[segment] = segment_counts.get(segment, 0) + 1
            
            profiles.append(CustomerProfile(
                id=cid,
                name=info["name"],
                email=info["email"],
                region=info["region"],
                totalOrders=info["orders"],
                totalSpend=round(info["spend"], 2),
                segment=segment,
                lastActive=last_dt.strftime("%Y-%m-%d")
            ))
            
        avg_ltv = sum(p.totalSpend for p in profiles) / len(profiles) if profiles else 0.0
        profiles.sort(key=lambda p: p.totalSpend, reverse=True)
        
        return CustomersViewResponse(
            customers=profiles,
            segmentCounts=segment_counts,
            averageLTV=round(avg_ltv, 2)
        )

    def get_orders_view_data(self, channel: str = "All Channels", date_range: str = "Last 30 Days", region: str = "All Regions") -> OrdersViewResponse:
        active = self._get_active_records()
        filtered = self._filter_records(active, channel, date_range, region)
        
        orders_dict = {}
        for idx, r in enumerate(filtered):
            date_str = r.get("date", "2025-01-01")
            cid = r.get("customer_id", "CUST-1001")
            h_val = abs(hash(f"{date_str}-{cid}")) % 100000
            oid = f"ORD-{100000 + h_val}"
            
            if oid not in orders_dict:
                status_hash = h_val % 100
                if status_hash < 85:
                    status = "success"
                    status_text = "Delivered"
                elif status_hash < 93:
                    status = "warning"
                    status_text = "Processing"
                else:
                    status = "danger"
                    status_text = "Cancelled"
                    
                orders_dict[oid] = {
                    "id": oid,
                    "date": date_str,
                    "customerName": r.get("customer_name", "Unknown"),
                    "region": r.get("region", "North America"),
                    "channel": r.get("channel", "Direct"),
                    "revenue": 0.0,
                    "itemsCount": 0,
                    "status": status,
                    "statusText": status_text
                }
            orders_dict[oid]["revenue"] += r["revenue"]
            orders_dict[oid]["itemsCount"] += r["sales"]
            
        orders_list = []
        status_counts = {"Delivered": 0, "Processing": 0, "Cancelled": 0}
        total_order_revenue = 0.0
        
        for oid, oinfo in orders_dict.items():
            status_counts[oinfo["statusText"]] = status_counts.get(oinfo["statusText"], 0) + 1
            total_order_revenue += oinfo["revenue"]
            
            orders_list.append(OrderRecord(
                id=oid,
                date=oinfo["date"],
                customerName=oinfo["customerName"],
                region=oinfo["region"],
                channel=oinfo["channel"],
                revenue=round(oinfo["revenue"], 2),
                itemsCount=oinfo["itemsCount"],
                status=oinfo["status"],
                statusText=oinfo["statusText"]
            ))
            
        orders_list.sort(key=lambda o: o.date, reverse=True)
        
        return OrdersViewResponse(
            orders=orders_list,
            statusCounts=status_counts,
            totalOrderRevenue=round(total_order_revenue, 2)
        )

    # ==========================================
    # INSIGHTS SERVICES
    # ==========================================
    def get_campaigns_view_data(self, channel: str = "All Channels", date_range: str = "Last 30 Days", region: str = "All Regions") -> CampaignsViewResponse:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM campaigns")
        rows = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        filtered_campaigns = []
        for r in rows:
            # Filter channel
            if channel != "All Channels":
                if channel.lower() not in r["channel"].lower():
                    continue
            # Filter region
            if region != "All Regions" and r["region"] != "All Regions":
                if region.lower() not in r["region"].lower():
                    continue
            filtered_campaigns.append(r)
            
        campaign_records = []
        total_spend = 0.0
        total_conversions = 0
        roi_sum = 0.0
        count_roi = 0
        
        # Calculate totals
        for c in filtered_campaigns:
            campaign_records.append(CampaignRecord(**c))
            total_spend += c["spend"]
            total_conversions += c["conversions"]
            if c["spend"] > 0:
                roi_sum += c["roi"]
                count_roi += 1
                
        avg_roi = round(roi_sum / count_roi, 1) if count_roi > 0 else 0.0
        
        # Trends distribution over months
        impressions_trend_data = [0.0] * 12
        clicks_trend_data = [0.0] * 12
        conversions_trend_data = [0.0] * 12
        
        for c in filtered_campaigns:
            for idx, mult in enumerate(self.campaign_multipliers):
                impressions_trend_data[idx] += c["impressions"] * mult
                clicks_trend_data[idx] += c["clicks"] * mult
                conversions_trend_data[idx] += c["conversions"] * mult
                
        impressions_trend = ChartDataset(labels=self.months, data=[round(val) for val in impressions_trend_data])
        clicks_trend = ChartDataset(labels=self.months, data=[round(val) for val in clicks_trend_data])
        conversions_trend = ChartDataset(labels=self.months, data=[round(val) for val in conversions_trend_data])
        
        return CampaignsViewResponse(
            campaigns=campaign_records,
            totalSpend=round(total_spend, 2),
            totalConversions=total_conversions,
            avgROI=avg_roi,
            impressionsTrend=impressions_trend,
            clicksTrend=clicks_trend,
            conversionsTrend=conversions_trend
        )

    def get_ab_testing_view_data(self) -> ABTestingViewResponse:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM ab_tests")
        rows = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        tests = []
        active_count = 0
        sig_count = 0
        for r in rows:
            conv_a = r["variantA_conversions"]
            vis_a = r["variantA_visitors"]
            conv_b = r["variantB_conversions"]
            vis_b = r["variantB_visitors"]
            p_val, sig = self.calculate_z_test_significance(conv_a, vis_a, conv_b, vis_b)
            
            record = ABTestRecord(
                id=r["id"],
                name=r["name"],
                status=r["status"],
                variantA_conversions=conv_a,
                variantA_visitors=vis_a,
                variantB_conversions=conv_b,
                variantB_visitors=vis_b,
                pValue=p_val,
                significant=sig,
                startDate=r["startDate"]
            )
            tests.append(record)
            if r["status"] == "Active":
                active_count += 1
            if sig:
                sig_count += 1
                
        sig_rate = round((sig_count / len(tests)) * 100, 1) if tests else 0.0
        
        return ABTestingViewResponse(
            tests=tests,
            activeTestsCount=active_count,
            significanceRate=sig_rate
        )

    def get_reports_view_data(self) -> ReportsViewResponse:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM reports")
        rows = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        reports = [ReportMetadata(**r) for r in rows]
        return ReportsViewResponse(reports=reports)

    def generate_report(self, name: str, format: str) -> ReportsViewResponse:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Generate new report
        rep_id = f"REP-{random.randint(103, 999)}"
        date_str = datetime.now().strftime("%Y-%m-%d")
        size_str = f"{random.uniform(0.8, 3.8):.1f} MB" if format == "pdf" else f"{random.randint(80, 600)} KB"
        
        cursor.execute(
            "INSERT INTO reports (id, name, format, date, status, size, downloadUrl) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (rep_id, name, format, date_str, "Ready", size_str, f"/api/reports/{rep_id}/download")
        )
        conn.commit()
        conn.close()
        return self.get_reports_view_data()

    def create_campaign(self, name: str, channel: str, region: str, budget: float, status: str) -> CampaignsViewResponse:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        impressions = 0
        clicks = 0
        conversions = 0
        roi = 0.0
        
        if status in ["Active", "Completed"]:
            impressions = int(budget * random.randint(15, 25))
            clicks = int(impressions * random.uniform(0.03, 0.07))
            conversions = int(clicks * random.uniform(0.06, 0.12))
            revenue = conversions * random.uniform(50, 125)
            if budget > 0:
                roi = round(((revenue - budget) / budget) * 100, 1)
            
        camp_id = f"CAMP-{random.randint(1007, 9999)}"
        
        cursor.execute(
            """INSERT INTO campaigns (id, name, channel, status, impressions, clicks, conversions, spend, roi, region)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (camp_id, name, channel, status, impressions, clicks, conversions, budget, roi, region)
        )
        conn.commit()
        conn.close()
        
        return self.get_campaigns_view_data()

    def create_ab_test(self, name: str) -> ABTestingViewResponse:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        test_id = f"AB-{random.randint(105, 999):03d}"
        start_date = datetime.now().strftime("%Y-%m-%d")
        
        cursor.execute(
            """INSERT INTO ab_tests (id, name, status, variantA_conversions, variantA_visitors, variantB_conversions, variantB_visitors, pValue, significant, startDate)
               VALUES (?, ?, ?, 0, 0, 0, 0, 1.0, 0, ?)""",
            (test_id, name, "Active", start_date)
        )
        conn.commit()
        conn.close()
        
        return self.get_ab_testing_view_data()

    def update_ab_test_metrics(self, test_id: str, variantA_conversions: int, variantA_visitors: int, variantB_conversions: int, variantB_visitors: int) -> ABTestingViewResponse:
        p_val, sig = self.calculate_z_test_significance(
            variantA_conversions, variantA_visitors, variantB_conversions, variantB_visitors
        )
        
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            """UPDATE ab_tests 
               SET variantA_conversions = ?, variantA_visitors = ?, variantB_conversions = ?, variantB_visitors = ?,
                   pValue = ?, significant = ?
               WHERE id = ?""",
            (variantA_conversions, variantA_visitors, variantB_conversions, variantB_visitors, p_val, 1 if sig else 0, test_id)
        )
        conn.commit()
        conn.close()
        
        return self.get_ab_testing_view_data()

    def download_report_file(self, report_id: str) -> Optional[str]:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM reports WHERE id = ?", (report_id,))
        report = cursor.fetchone()
        
        if not report:
            conn.close()
            return None
            
        cursor.execute("SELECT * FROM records LIMIT 500")
        records = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        output = io.StringIO()
        writer = csv.writer(output)
        
        writer.writerow(["Date", "Revenue", "Profit", "Expenses", "Channel", "Region", "Product", "Category", "Sales", "Customer ID", "Customer Name", "Customer Email"])
        
        for r in records:
            writer.writerow([
                r.get("date"),
                r.get("revenue"),
                r.get("profit"),
                r.get("expenses"),
                r.get("channel"),
                r.get("region"),
                r.get("product"),
                r.get("category"),
                r.get("sales"),
                r.get("customer_id"),
                r.get("customer_name"),
                r.get("customer_email")
            ])
            
        return output.getvalue()

    # ==========================================
    # SETTINGS SERVICES
    # ==========================================
    def get_preferences_data(self, email: str) -> PreferencesResponse:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM preferences WHERE email = ?", (email,))
        row = cursor.fetchone()
        
        if not row:
            # Create default preferences
            api_key = f"dv_live_{random.getrandbits(80):020x}"
            cursor.execute(
                "INSERT INTO preferences (email, theme, emailNotifications, autoRefresh, priorityMetric, apiKey) VALUES (?, ?, ?, ?, ?, ?)",
                (email, "dark", 1, 30, "Revenue", api_key)
            )
            conn.commit()
            cursor.execute("SELECT * FROM preferences WHERE email = ?", (email,))
            row = cursor.fetchone()
            
        conn.close()
        r = dict(row)
        return PreferencesResponse(
            theme=r["theme"],
            emailNotifications=bool(r["emailNotifications"]),
            autoRefresh=r["autoRefresh"],
            priorityMetric=r["priorityMetric"],
            apiKey=r["apiKey"]
        )

    def update_preferences(self, email: str, theme: str, email_notifications: bool, auto_refresh: int, priority_metric: str, api_key: str) -> PreferencesResponse:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Upsert preferences
        cursor.execute(
            """INSERT INTO preferences (email, theme, emailNotifications, autoRefresh, priorityMetric, apiKey)
               VALUES (?, ?, ?, ?, ?, ?)
               ON CONFLICT(email) DO UPDATE SET
               theme=excluded.theme,
               emailNotifications=excluded.emailNotifications,
               autoRefresh=excluded.autoRefresh,
               priorityMetric=excluded.priorityMetric,
               apiKey=excluded.apiKey""",
            (email, theme, 1 if email_notifications else 0, auto_refresh, priority_metric, api_key)
        )
        # Keep user API key aligned
        cursor.execute("UPDATE users SET api_key = ? WHERE email = ?", (api_key, email))
        conn.commit()
        conn.close()
        return self.get_preferences_data(email)

    def get_integrations_data(self) -> IntegrationsResponse:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM integrations")
        rows = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        integrations = [IntegrationItem(**r) for r in rows]
        return IntegrationsResponse(integrations=integrations)

    def toggle_integration(self, integration_id: str) -> IntegrationsResponse:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT status FROM integrations WHERE id = ?", (integration_id,))
        row = cursor.fetchone()
        
        if row:
            new_status = "disconnected" if row["status"] == "connected" else "connected"
            last_synced = "Just now" if new_status == "connected" else "Never"
            cursor.execute(
                "UPDATE integrations SET status = ?, lastSynced = ? WHERE id = ?",
                (new_status, last_synced, integration_id)
            )
            conn.commit()
        conn.close()
        return self.get_integrations_data()

    def sync_salesforce(self, email: str) -> IntegrationsResponse:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # 1. Update status
        cursor.execute(
            "UPDATE integrations SET status = 'connected', lastSynced = 'Just now' WHERE id = 'salesforce'"
        )
        
        # 2. Simulate Salesforce leads and accounts imports: append records
        # Check if current state has uploads
        cursor.execute("SELECT COUNT(*) FROM records WHERE is_uploaded = 1")
        has_uploaded = cursor.fetchone()[0] > 0
        is_uploaded_val = 1 if has_uploaded else 0
        
        # Append some high LTV Salesforce synthetic contacts
        salesforce_records = [
            ("2025-05-26", 1450.0, 580.0, 870.0, "Salesforce Sync", "North America", "AI Insights Engine", "AI/ML", "🤖", 4, "CUST-SF01", "CRM Acme Corp", "acme@salesforce.com"),
            ("2025-05-25", 850.0, 310.0, 540.0, "Salesforce Sync", "Europe", "Analytics Pro Suite", "Software", "📊", 2, "CUST-SF02", "CRM Globex Inc", "globex@salesforce.com")
        ]
        cursor.executemany(
            """INSERT INTO records (date, revenue, profit, expenses, channel, region, product, category, icon, sales, customer_id, customer_name, customer_email, is_uploaded)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            [(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[12], is_uploaded_val) for r in salesforce_records]
        )
        
        # 3. Create or update a CRM Campaign
        cursor.execute("SELECT COUNT(*) FROM campaigns WHERE id = 'CAMP-SF1'")
        campaign_exists = cursor.fetchone()[0] > 0
        if not campaign_exists:
            cursor.execute(
                """INSERT INTO campaigns (id, name, channel, status, impressions, clicks, conversions, spend, roi, region)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                ("CAMP-SF1", "Salesforce Autumn Leads", "Referral", "Active", 82000, 4800, 620, 2400.0, 158.3, "North America")
            )
        else:
            cursor.execute(
                "UPDATE campaigns SET spend = spend + 500, conversions = conversions + 20, roi = roi + 4.2 WHERE id = 'CAMP-SF1'"
            )
            
        conn.commit()
        conn.close()
        return self.get_integrations_data()

    # ==========================================
    # REFINING EXCEL/CSV CUSTOM UPLOAD
    # ==========================================
    def parse_file_data(self, file_content: bytes, filename: str, channel: str = "All Channels", date_range: str = "Last 30 Days", region: str = "All Regions", product_status: str = "All") -> DashboardResponse:
        f = io.BytesIO(file_content)
        
        try:
            if filename.endswith('.csv'):
                df = pd.read_csv(f)
            elif filename.endswith('.xlsx'):
                df = pd.read_excel(f)
            elif filename.endswith('.json'):
                df = pd.read_json(f)
            elif filename.endswith('.parquet'):
                df = pd.read_parquet(f)
            else:
                return self.get_dashboard_data(channel, date_range, region, product_status)
        except Exception:
            return self.get_dashboard_data(channel, date_range, region, product_status)

        if df.empty:
            return self.get_dashboard_data(channel, date_range, region, product_status)
            
        # Clean headers
        df.columns = [str(c).lower().strip().replace('"', '').replace("'", "") for c in df.columns]
        
        # Rename columns to standardized names based on heuristics
        rename_map = {}
        for h in df.columns:
            if any(x in h for x in ["revenue", "sales_amount", "turnover", "income", "amount", "rev", "gross_revenue", "sales_rev", "price", "gross"]):
                rename_map[h] = "revenue"
            elif any(x in h for x in ["profit", "net_profit", "earnings", "margin", "net_income", "earnings_net"]):
                rename_map[h] = "profit"
            elif any(x in h for x in ["expenses", "cost", "spend", "expense", "spending", "total_cost", "costs"]):
                rename_map[h] = "expenses"
            elif any(x in h for x in ["channel", "source", "medium", "traffic", "marketing_channel", "acquisition"]):
                rename_map[h] = "channel"
            elif any(x in h for x in ["region", "country", "location", "territory", "state", "city", "geographic"]):
                rename_map[h] = "region"
            elif any(x in h for x in ["customer_id", "cust_id", "user_id", "client_id", "uid"]):
                rename_map[h] = "customer_id"
            elif any(x in h for x in ["customer_name", "client_name", "customer", "buyer_name", "name_client"]):
                rename_map[h] = "customer_name"
            elif any(x in h for x in ["customer_email", "email", "client_email", "buyer_email"]):
                rename_map[h] = "customer_email"
            elif any(x in h for x in ["product", "item", "sku", "product_name", "product_line"]) or h == "name":
                rename_map[h] = "product"
            elif any(x in h for x in ["sales", "quantity", "units", "count", "qty", "number_of_items", "volume"]):
                rename_map[h] = "sales"
            elif any(x in h for x in ["date", "month", "timestamp", "year", "time", "date_time", "transaction_date", "created_at"]):
                rename_map[h] = "date"
                
        df = df.rename(columns=rename_map)

        categories = {
            "Analytics Pro Suite": "Software",
            "Cloud Storage Plus": "Infrastructure",
            "AI Insights Engine": "AI/ML",
            "Security Shield": "Security",
            "Data Pipeline Tool": "DevOps",
            "Model Trainer Beta": "AI/ML"
        }
        icons = {
            "Software": "📊",
            "Infrastructure": "☁️",
            "AI/ML": "🤖",
            "Security": "🛡️",
            "DevOps": "🔧",
            "General": "📦"
        }

        parsed_records = []
        skipped_rows = 0
        
        for idx, row in df.iterrows():
            try:
                # Handle Revenue
                rev = 0.0
                if "revenue" in df.columns and pd.notna(row["revenue"]):
                    val = str(row["revenue"]).replace('$', '').replace(',', '').replace(' ', '').strip()
                    try:
                        rev = float(val)
                    except ValueError:
                        pass
                
                # Handle Profit
                prof = rev * 0.32
                if "profit" in df.columns and pd.notna(row["profit"]):
                    val = str(row["profit"]).replace('$', '').replace(',', '').replace(' ', '').strip()
                    try:
                        prof = float(val)
                    except ValueError:
                        pass
                
                # Handle Expenses
                exp = rev - prof
                if "expenses" in df.columns and pd.notna(row["expenses"]):
                    val = str(row["expenses"]).replace('$', '').replace(',', '').replace(' ', '').strip()
                    try:
                        exp = float(val)
                    except ValueError:
                        pass
                        
                # Handle Channel
                chan = "Direct"
                if "channel" in df.columns and pd.notna(row["channel"]):
                    chan = str(row["channel"]).strip()
                    
                # Handle Region
                reg = "North America"
                if "region" in df.columns and pd.notna(row["region"]):
                    reg = str(row["region"]).strip()
                    
                # Handle Product
                prod = "Analytics Pro Suite"
                if "product" in df.columns and pd.notna(row["product"]):
                    prod = str(row["product"]).strip()
                    
                # Handle Sales
                sls = 1
                if "sales" in df.columns and pd.notna(row["sales"]):
                    val = str(row["sales"]).replace(',', '').strip()
                    try:
                        sls = int(float(val))
                    except ValueError:
                        pass
                        
                # Handle Customer
                cust_id = f"CUST-20{idx:03d}"
                if "customer_id" in df.columns and pd.notna(row["customer_id"]):
                    cust_id = str(row["customer_id"]).strip()
                    
                cust_name = f"Customer {cust_id}"
                if "customer_name" in df.columns and pd.notna(row["customer_name"]):
                    cust_name = str(row["customer_name"]).strip()
                    
                cust_email = f"{cust_name.lower().replace(' ', '.')}@example.com"
                if "customer_email" in df.columns and pd.notna(row["customer_email"]):
                    cust_email = str(row["customer_email"]).strip()
                    
                # Handle Date
                date_val = f"2025-01-{(idx % 28) + 1:02d}"
                if "date" in df.columns and pd.notna(row["date"]):
                    d_val = str(row["date"]).strip()
                    norm_dt = None
                    for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%Y/%m/%d", "%d-%m-%Y", "%Y-%m-%d %H:%M:%S"):
                        try:
                            norm_dt = datetime.strptime(d_val, fmt)
                            break
                        except ValueError:
                            continue
                    if norm_dt:
                        date_val = norm_dt.strftime("%Y-%m-%d")
                    else:
                        date_val = d_val

                category = categories.get(prod, "General")
                icon = icons.get(category, "📦")

                parsed_records.append({
                    "date": date_val,
                    "revenue": rev,
                    "profit": prof,
                    "expenses": exp,
                    "channel": chan,
                    "region": reg,
                    "product": prod,
                    "category": category,
                    "icon": icon,
                    "sales": sls,
                    "customer_id": cust_id,
                    "customer_name": cust_name,
                    "customer_email": cust_email
                })
            except Exception:
                skipped_rows += 1

        # Save to SQLite Database
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM records WHERE is_uploaded = 1")
        cursor.executemany(
            """INSERT INTO records (date, revenue, profit, expenses, channel, region, product, category, icon, sales, customer_id, customer_name, customer_email, is_uploaded)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)""",
            [(r["date"], r["revenue"], r["profit"], r["expenses"], r["channel"], r["region"], r["product"], r["category"], r["icon"], r["sales"], r["customer_id"], r["customer_name"], r["customer_email"]) for r in parsed_records]
        )
        conn.commit()
        conn.close()
        
        dashboard_data = self.get_dashboard_data(channel, date_range, region, product_status)
        dashboard_data.parseStats = {
            "total_rows": len(df),
            "parsed_rows": len(parsed_records),
            "skipped_rows": skipped_rows
        }
        return dashboard_data
