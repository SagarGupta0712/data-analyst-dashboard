# models.py — Data models for the analytics dashboard
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from enum import Enum

class ChangeDirection(str, Enum):
    UP = "up"
    DOWN = "down"

class KPIMetric(BaseModel):
    """Represents a key performance indicator card."""
    label: str
    value: float
    formatted: str
    icon: str
    changePercent: float
    changeDirection: ChangeDirection

class SparklineData(BaseModel):
    """Mini chart data for metric cards."""
    label: str
    currentValue: str
    dataPoints: List[int]
    color: str

class Product(BaseModel):
    """Product performance entry."""
    name: str
    category: str
    icon: str
    bgColor: str
    revenue: str
    sales: int
    status: str          # success | warning | danger
    statusText: str
    performance: int     # 0-100

class ActivityEvent(BaseModel):
    """Timeline activity entry."""
    color: str
    text: str
    time: str

class ChartDataset(BaseModel):
    """Stores chart labels and data series."""
    labels: List[str]
    data: List[float]

class DashboardResponse(BaseModel):
    """Complete dashboard response payload."""
    kpis: List[KPIMetric]
    sparklines: List[SparklineData]
    products: List[Product]
    activities: List[ActivityEvent]
    charts: Dict[str, List[float]]
    trafficSources: ChartDataset
    channelConversions: ChartDataset
    regionRevenue: ChartDataset
    parseStats: Optional[Dict[str, Any]] = None

class AnalyticsViewResponse(BaseModel):
    """Analytics tab specific response payload."""
    kpis: List[KPIMetric]
    revenueTrend: ChartDataset
    profitTrend: ChartDataset
    expensesTrend: ChartDataset
    categoryBreakdown: ChartDataset
    profitMargins: ChartDataset

class CustomerProfile(BaseModel):
    """Profile info for a specific customer."""
    id: str
    name: str
    email: str
    region: str
    totalOrders: int
    totalSpend: float
    segment: str
    lastActive: str

class CustomersViewResponse(BaseModel):
    """Customers tab specific response payload."""
    customers: List[CustomerProfile]
    segmentCounts: Dict[str, int]
    averageLTV: float

class OrderRecord(BaseModel):
    """A single order transaction entry."""
    id: str
    date: str
    customerName: str
    region: str
    channel: str
    revenue: float
    itemsCount: int
    status: str
    statusText: str

class OrdersViewResponse(BaseModel):
    """Orders tab specific response payload."""
    orders: List[OrderRecord]
    statusCounts: Dict[str, int]
    totalOrderRevenue: float


class CampaignRecord(BaseModel):
    """Represents a marketing campaign."""
    id: str
    name: str
    channel: str
    region: str
    status: str
    spend: float
    clicks: int
    impressions: int
    conversions: int
    roi: float

class CampaignsViewResponse(BaseModel):
    """Campaigns tab response payload."""
    campaigns: List[CampaignRecord]
    totalSpend: float
    totalConversions: int
    avgROI: float
    impressionsTrend: ChartDataset
    clicksTrend: ChartDataset
    conversionsTrend: ChartDataset

class ABTestRecord(BaseModel):
    """Represents an A/B test experiment."""
    id: str
    name: str
    status: str
    variantA_conversions: int
    variantA_visitors: int
    variantB_conversions: int
    variantB_visitors: int
    pValue: float
    significant: bool
    startDate: str

class ABTestingViewResponse(BaseModel):
    """A/B Testing tab response payload."""
    tests: List[ABTestRecord]
    activeTestsCount: int
    significanceRate: float

class ReportMetadata(BaseModel):
    """Represents a generated analytical report."""
    id: str
    name: str
    format: str
    date: str
    status: str
    size: str
    downloadUrl: str

class ReportsViewResponse(BaseModel):
    """Reports tab response payload."""
    reports: List[ReportMetadata]

class PreferencesResponse(BaseModel):
    """Analyst preferences configuration."""
    theme: str
    emailNotifications: bool
    autoRefresh: int
    priorityMetric: str
    apiKey: str

class IntegrationItem(BaseModel):
    """An external service integration."""
    id: str
    name: str
    status: str  # connected | disconnected
    icon: str
    category: str
    lastSynced: str

class IntegrationsResponse(BaseModel):
    """Integrations tab response payload."""
    integrations: List[IntegrationItem]


class UserRegisterRequest(BaseModel):
    name: str
    email: str
    password: str

class UserLoginRequest(BaseModel):
    email: str
    password: str

class ChangePasswordRequest(BaseModel):
    email: str
    oldPassword: str
    newPassword: str

class PreferencesUpdateRequest(BaseModel):
    email: str
    theme: str
    emailNotifications: bool
    autoRefresh: int
    priorityMetric: str
    apiKey: str

class ReportGenerateRequest(BaseModel):
    name: str
    format: str

class CampaignCreateRequest(BaseModel):
    name: str
    channel: str
    region: str
    budget: float
    status: str

class ABTestCreateRequest(BaseModel):
    name: str
    variantAName: str = "Variant A"
    variantBName: str = "Variant B"

class ABTestUpdateRequest(BaseModel):
    variantA_conversions: int
    variantA_visitors: int
    variantB_conversions: int
    variantB_visitors: int
