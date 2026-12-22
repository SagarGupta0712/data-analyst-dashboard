import { useState, useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import Sidebar from './components/Sidebar';
import './App.css';

// ==========================================
// CLIENT-SIDE UNIFIED OFFLINE ENGINE
// Simulates the Python backend service logic in JavaScript when FastAPI is disconnected.
// ==========================================

const generateLocalMockRecords = () => {
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const channels = ["Organic Search", "Direct", "Social Media", "Referral", "Email", "Paid Ads"];
  const regions = ["North America", "Europe", "Asia Pacific", "Latin America", "Middle East"];
  const products = [
    { name: "Analytics Pro Suite", category: "Software", icon: "📊", price: 100.0 },
    { name: "Cloud Storage Plus", category: "Infrastructure", icon: "☁️", price: 50.0 },
    { name: "AI Insights Engine", category: "AI/ML", icon: "🤖", price: 200.0 },
    { name: "Security Shield", category: "Security", icon: "🛡️", price: 150.0 },
    { name: "Data Pipeline Tool", category: "DevOps", icon: "🔧", price: 80.0 },
    { name: "Model Trainer Beta", category: "AI/ML", icon: "🧠", price: 300.0 }
  ];
  const names = ["Alice Smith", "Bob Jones", "Charlie Brown", "Diana Prince", "Evan Wright", 
                 "Fiona Gallagher", "George Clark", "Hannah Abbott", "Ian Malcolm", "Julia Roberts",
                 "Kevin Bacon", "Laura Croft", "Michael Scott", "Nina Simone", "Oscar Wilde"];
  
  const customers = names.map((name, i) => ({
    id: `CUST-10${String(i).padStart(2, '0')}`,
    name,
    email: name.toLowerCase().replace(/ /g, ".") + "@example.com",
    region: regions[i % regions.length]
  }));

  // Seeded random number generator
  let seed = 42;
  const rand = () => {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  };
  const randChoice = (arr) => arr[Math.floor(rand() * arr.length)];
  const randRange = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
  const randUniform = (min, max) => rand() * (max - min) + min;

  const records = [];
  months.forEach((month, month_idx) => {
    const num_tx = 40 + month_idx * 6 + randRange(-8, 8);
    for (let j = 0; j < num_tx; j++) {
      const cust = randChoice(customers);
      const prod = randChoice(products);
      const sales = randRange(1, 3);
      
      let revenue = prod.price * sales * randUniform(0.95, 1.05);
      if (cust.region === "North America") {
        revenue *= 1.25;
      }
      
      const profit = revenue * randUniform(0.28, 0.38);
      const expenses = revenue - profit;
      const channel = randChoice(channels);
      const day = randRange(1, 28);
      const date_str = `2025-${String(month_idx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const date_obj = new Date(2025, month_idx, day);
      
      records.push({
        date: date_str,
        date_obj,
        month,
        revenue: Number(revenue.toFixed(2)),
        profit: Number(profit.toFixed(2)),
        expenses: Number(expenses.toFixed(2)),
        channel,
        region: cust.region,
        product: prod.name,
        category: prod.category,
        icon: prod.icon,
        sales,
        customer_id: cust.id,
        customer_name: cust.name,
        customer_email: cust.email
      });
    }
  });
  return records;
};

const parseDate = (dStr) => {
  if (!dStr) return new Date(2025, 0, 1);
  const cleanStr = String(dStr).split(' ')[0];
  let d = new Date(cleanStr);
  if (!isNaN(d.getTime())) return d;
  
  const parts = cleanStr.split(/[-/]/);
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    } else if (parts[2].length === 4) {
      return new Date(parseInt(parts[2]), parseInt(parts[0]) - 1, parseInt(parts[1]));
    }
  }
  return new Date(2025, 0, 1);
};

const localFilterRecords = (records, channel, dateRange, region) => {
  const parsedRecords = records.map(r => {
    if (!r.date_obj) {
      r.date_obj = parseDate(r.date);
    }
    return r;
  });

  if (parsedRecords.length === 0) return [];

  let maxDate = new Date(Math.max(...parsedRecords.map(r => r.date_obj.getTime())));

  return parsedRecords.filter(r => {
    const dt = r.date_obj;
    if (dateRange === "Last 7 Days") {
      const diff = (maxDate.getTime() - dt.getTime()) / (1000 * 60 * 60 * 24);
      if (diff > 7) return false;
    } else if (dateRange === "Last 30 Days") {
      const diff = (maxDate.getTime() - dt.getTime()) / (1000 * 60 * 60 * 24);
      if (diff > 30) return false;
    } else if (dateRange === "Last 90 Days") {
      const diff = (maxDate.getTime() - dt.getTime()) / (1000 * 60 * 60 * 24);
      if (diff > 90) return false;
    } else if (dateRange === "This Year") {
      if (dt.getFullYear() !== maxDate.getFullYear()) return false;
    }

    if (region !== "All Regions") {
      if (!r.region.toLowerCase().includes(region.toLowerCase())) return false;
    }

    if (channel !== "All Channels") {
      const chan_lower = channel.toLowerCase();
      const r_chan_lower = r.channel.toLowerCase();
      let match = false;
      if (r_chan_lower.includes(chan_lower)) match = true;
      else if (chan_lower === "paid search" && (r_chan_lower.includes("paid") || r_chan_lower.includes("ads"))) match = true;
      else if (chan_lower === "organic" && r_chan_lower.includes("organic")) match = true;
      else if (chan_lower === "social" && r_chan_lower.includes("social")) match = true;
      else if (chan_lower === "referral" && r_chan_lower.includes("referral")) match = true;
      else if (chan_lower === "email" && r_chan_lower.includes("email")) match = true;
      
      if (!match) return false;
    }

    return true;
  });
};

const localGetDashboardData = (filtered, productStatus) => {
  const totalRevenue = filtered.reduce((sum, r) => sum + r.revenue, 0);
  const totalSales = filtered.reduce((sum, r) => sum + r.sales, 0);
  const uniqueUsers = new Set(filtered.map(r => r.customer_id)).size;
  
  let convBase = totalSales > 0 ? Number(((totalSales / (totalSales * 25 + 1)) * 100).toFixed(1)) : 3.2;
  if (convBase === 0.0) convBase = 3.2;
  const aovBase = totalSales > 0 ? Math.round(totalRevenue / totalSales) : 0;

  const kpis = [
    { label: "Total Revenue", value: Math.round(totalRevenue), formatted: `$${Math.round(totalRevenue).toLocaleString()}`, icon: "💰", changePercent: 12.5, changeDirection: "up" },
    { label: "Active Users", value: uniqueUsers, formatted: `${uniqueUsers.toLocaleString()}`, icon: "👥", changePercent: 8.3, changeDirection: "up" },
    { label: "Conversion Rate", value: convBase, formatted: `${convBase}%`, icon: "🎯", changePercent: 1.2, changeDirection: "down" },
    { label: "Avg. Order Value", value: aovBase, formatted: `$${aovBase}`, icon: "📦", changePercent: 4.7, changeDirection: "up" }
  ];

  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const monthlyRevenue = {};
  months.forEach(m => monthlyRevenue[m] = 0.0);
  filtered.forEach(r => {
    const m_name = r.month || months[r.date_obj.getMonth()];
    if (monthlyRevenue[m_name] !== undefined) {
      monthlyRevenue[m_name] += r.revenue;
    }
  });

  const sparklinePoints = months.map(m => Math.round(monthlyRevenue[m] / 10));

  const sparklines = [
    {
      label: "Sessions Today",
      currentValue: uniqueUsers > 30 ? Math.round(uniqueUsers / 30).toLocaleString() : String(uniqueUsers),
      dataPoints: sparklinePoints,
      color: "#4f7df9"
    },
    {
      label: "Bounce Rate",
      currentValue: "32.4%",
      dataPoints: [38, 35, 37, 33, 36, 32, 34, 31, 33, 30, 32, 29],
      color: "#f87171"
    },
    {
      label: "Avg. Duration",
      currentValue: "4m 32s",
      dataPoints: [210, 225, 218, 240, 235, 260, 252, 275, 268, 290, 285, 300],
      color: "#34d399"
    }
  ];

  const monthlyProfit = {};
  const monthlyExpenses = {};
  months.forEach(m => {
    monthlyProfit[m] = 0.0;
    monthlyExpenses[m] = 0.0;
  });
  filtered.forEach(r => {
    const m_name = r.month || months[r.date_obj.getMonth()];
    if (monthlyProfit[m_name] !== undefined) {
      monthlyProfit[m_name] += r.profit;
      monthlyExpenses[m_name] += r.expenses;
    }
  });

  const charts = {
    revenue: months.map(m => Math.round(monthlyRevenue[m])),
    profit: months.map(m => Math.round(monthlyProfit[m])),
    expenses: months.map(m => Math.round(monthlyExpenses[m]))
  };

  const channelRev = {};
  filtered.forEach(r => {
    const chan = r.channel;
    let chanLabel = chan;
    const normals = ["Organic Search", "Direct", "Social Media", "Referral", "Email", "Paid Ads"];
    for (const normal of normals) {
      if (chan.toLowerCase().includes(normal.toLowerCase()) || (normal === "Paid Ads" && chan.toLowerCase().includes("paid"))) {
        chanLabel = normal;
        break;
      }
    }
    channelRev[chanLabel] = (channelRev[chanLabel] || 0.0) + r.revenue;
  });

  const totRevSource = Object.values(channelRev).reduce((a, b) => a + b, 0) || 1.0;
  const trafficSourcesLabels = Object.keys(channelRev).slice(0, 6);
  const trafficSourcesData = Object.values(channelRev).slice(0, 6).map(v => Number(((v / totRevSource) * 100).toFixed(1)));
  const trafficSources = {
    labels: trafficSourcesLabels.length > 0 ? trafficSourcesLabels : ["Direct"],
    data: trafficSourcesData.length > 0 ? trafficSourcesData : [100.0]
  };

  const channelSls = {};
  filtered.forEach(r => {
    const chan = r.channel;
    let chanLabel = "Direct";
    const normals = ["Organic", "Paid Search", "Social", "Email", "Referral", "Display"];
    for (const normal of normals) {
      if (chan.toLowerCase().includes(normal.toLowerCase()) || (normal === "Paid Search" && chan.toLowerCase().includes("paid"))) {
        chanLabel = normal;
        break;
      }
    }
    channelSls[chanLabel] = (channelSls[chanLabel] || 0) + r.sales;
  });

  const channelConversionsLabels = Object.keys(channelSls).slice(0, 6);
  const channelConversionsData = Object.values(channelSls).slice(0, 6).map(v => Number(v));
  const channelConversions = {
    labels: channelConversionsLabels.length > 0 ? channelConversionsLabels : ["Direct"],
    data: channelConversionsData.length > 0 ? channelConversionsData : [Number(totalSales)]
  };

  const regionRev = {};
  filtered.forEach(r => {
    const reg = r.region;
    let regLabel = reg;
    const normals = ["North America", "Europe", "Asia Pacific", "Latin America", "Middle East"];
    for (const normal of normals) {
      if (reg.toLowerCase().includes(normal.toLowerCase())) {
        regLabel = normal;
        break;
      }
    }
    regionRev[regLabel] = (regionRev[regLabel] || 0.0) + r.revenue;
  });

  const regionRevenueLabels = Object.keys(regionRev).slice(0, 5);
  const regionRevenueData = Object.values(regionRev).slice(0, 5).map(v => Math.round(v));
  const regionRevenue = {
    labels: regionRevenueLabels.length > 0 ? regionRevenueLabels : ["North America"],
    data: regionRevenueData.length > 0 ? regionRevenueData : [Math.round(totalRevenue)]
  };

  const prodData = {};
  filtered.forEach(r => {
    const pname = r.product;
    if (!prodData[pname]) {
      prodData[pname] = { category: r.category, icon: r.icon, revenue: 0.0, sales: 0 };
    }
    prodData[pname].revenue += r.revenue;
    prodData[pname].sales += r.sales;
  });

  const productsList = [];
  const bg_colors = ["rgba(79,125,249,0.15)", "rgba(52,211,153,0.15)", "rgba(167,139,250,0.15)", "rgba(251,191,36,0.15)", "rgba(34,211,238,0.15)"];
  Object.entries(prodData).forEach(([pname, pval], idx) => {
    const perf = Math.min(100, Math.max(30, Math.round((pval.revenue / (totalRevenue + 1.0)) * 500)));
    const statusText = perf > 70 ? "Active" : perf > 50 ? "Beta" : "Review";
    const status = perf > 70 ? "success" : perf > 50 ? "warning" : "danger";
    productsList.push({
      name: pname,
      category: pval.category,
      icon: pval.icon,
      bgColor: bg_colors[idx % bg_colors.length],
      revenue: `$${Math.round(pval.revenue).toLocaleString()}`,
      sales: pval.sales,
      status,
      statusText,
      performance: perf
    });
  });

  productsList.sort((a, b) => b.sales - a.sales);
  const filteredProducts = productStatus === "Active"
    ? productsList.filter(p => ["Active", "Beta"].includes(p.statusText))
    : productStatus === "Draft"
      ? productsList.filter(p => ["Review", "Draft"].includes(p.statusText))
      : productsList.slice(0, 5);

  const activities = [
    { color: '#4f7df9', text: `<strong>Calculated statistics</strong> for ${filtered.length} records dynamically.`, time: "Just now" },
    { color: '#34d399', text: `<strong>Max revenue item:</strong> '${productsList[0] ? productsList[0].name : 'None'}' with ${productsList[0] ? productsList[0].sales : 0} sales.`, time: "5 minutes ago" },
    { color: '#a78bfa', text: `<strong>Top Region</strong>: ${regionRevenue.labels[0] || 'None'} leads regional sales.`, time: "12 minutes ago" }
  ];

  return {
    kpis,
    sparklines,
    products: filteredProducts,
    activities,
    charts,
    trafficSources,
    channelConversions,
    regionRevenue
  };
};

const localGetAnalyticsViewData = (filtered) => {
  const totalRevenue = filtered.reduce((sum, r) => sum + r.revenue, 0);
  const totalSales = filtered.reduce((sum, r) => sum + r.sales, 0);
  const uniqueUsers = new Set(filtered.map(r => r.customer_id)).size;
  const aov = totalSales > 0 ? Math.round(totalRevenue / totalSales) : 0;
  const convRate = totalSales > 0 ? Number(((totalSales / (totalSales * 25 + 1)) * 100).toFixed(1)) : 3.2;

  const kpis = [
    { label: "Total Revenue", value: Math.round(totalRevenue), formatted: `$${Math.round(totalRevenue).toLocaleString()}`, icon: "💰", changePercent: 12.5, changeDirection: "up" },
    { label: "Active Users", value: uniqueUsers, formatted: `${uniqueUsers.toLocaleString()}`, icon: "👥", changePercent: 8.3, changeDirection: "up" },
    { label: "Conversion Rate", value: convRate, formatted: `${convRate}%`, icon: "🎯", changePercent: 1.2, changeDirection: "down" },
    { label: "Avg. Order Value", value: aov, formatted: `$${aov}`, icon: "📦", changePercent: 4.7, changeDirection: "up" }
  ];

  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const monthlyRevenue = {};
  const monthlyProfit = {};
  const monthlyExpenses = {};
  months.forEach(m => {
    monthlyRevenue[m] = 0.0;
    monthlyProfit[m] = 0.0;
    monthlyExpenses[m] = 0.0;
  });

  filtered.forEach(r => {
    const m_name = r.month || months[r.date_obj.getMonth()];
    if (monthlyRevenue[m_name] !== undefined) {
      monthlyRevenue[m_name] += r.revenue;
      monthlyProfit[m_name] += r.profit;
      monthlyExpenses[m_name] += r.expenses;
    }
  });

  const revenueTrend = { labels: months, data: months.map(m => Math.round(monthlyRevenue[m])) };
  const profitTrend = { labels: months, data: months.map(m => Math.round(monthlyProfit[m])) };
  const expensesTrend = { labels: months, data: months.map(m => Math.round(monthlyExpenses[m])) };

  const margins = months.map(m => {
    const rev = monthlyRevenue[m];
    const prof = monthlyProfit[m];
    return rev > 0 ? Number(((prof / rev) * 100).toFixed(1)) : 0.0;
  });
  const profitMargins = { labels: months, data: margins };

  const catRev = {};
  filtered.forEach(r => {
    const cat = r.category || "Software";
    catRev[cat] = (catRev[cat] || 0.0) + r.revenue;
  });
  const categoryBreakdown = {
    labels: Object.keys(catRev),
    data: Object.values(catRev).map(v => Math.round(v))
  };

  return {
    kpis,
    revenueTrend,
    profitTrend,
    expensesTrend,
    categoryBreakdown,
    profitMargins
  };
};

const localGetCustomersViewData = (filtered) => {
  const custMap = {};
  filtered.forEach(r => {
    const cid = r.customer_id;
    if (!cid) return;
    if (!custMap[cid]) {
      custMap[cid] = {
        id: cid,
        name: r.customer_name || `Customer ${cid}`,
        email: r.customer_email || "cust@example.com",
        region: r.region || "North America",
        orders: 0,
        spend: 0.0,
        dates: []
      };
    }
    custMap[cid].orders += 1;
    custMap[cid].spend += r.revenue;
    custMap[cid].dates.push(r.date_obj);
  });

  let maxDate = new Date(2025, 11, 31);
  if (filtered.length > 0) {
    const dates = filtered.map(r => r.date_obj.getTime());
    maxDate = new Date(Math.max(...dates));
  }

  const profiles = [];
  const segmentCounts = { "Champions": 0, "Loyal": 0, "New": 0, "At Risk": 0, "Hibernating": 0 };

  Object.entries(custMap).forEach(([cid, info]) => {
    const lastDt = new Date(Math.max(...info.dates.map(d => d.getTime())));
    const daysInactive = Math.floor((maxDate.getTime() - lastDt.getTime()) / (1000 * 60 * 60 * 24));
    
    const segment = daysInactive > 120
      ? "Hibernating"
      : daysInactive > 60
        ? "At Risk"
        : info.spend >= 600 && info.orders >= 3
          ? "Champions"
          : info.spend >= 250 && info.orders >= 2
            ? "Loyal"
            : "New";

    segmentCounts[segment] = (segmentCounts[segment] || 0) + 1;

    const yyyy = lastDt.getFullYear();
    const mm = String(lastDt.getMonth() + 1).padStart(2, '0');
    const dd = String(lastDt.getDate()).padStart(2, '0');
    const lastActiveStr = `${yyyy}-${mm}-${dd}`;

    profiles.push({
      id: cid,
      name: info.name,
      email: info.email,
      region: info.region,
      totalOrders: info.orders,
      totalSpend: Number(info.spend.toFixed(2)),
      segment: segment,
      lastActive: lastActiveStr
    });
  });

  const avgLtv = profiles.length > 0 ? profiles.reduce((sum, p) => sum + p.totalSpend, 0) / profiles.length : 0.0;
  profiles.sort((a, b) => b.totalSpend - a.totalSpend);

  return {
    customers: profiles,
    segmentCounts,
    averageLTV: Number(avgLtv.toFixed(2))
  };
};

const localGetOrdersViewData = (filtered) => {
  const ordersDict = {};
  const simpleHash = (str) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash);
  };

  filtered.forEach(r => {
    const dateStr = r.date || "2025-01-01";
    const cid = r.customer_id || "CUST-1001";
    const hVal = simpleHash(`${dateStr}-${cid}`) % 100000;
    const oid = `ORD-${100000 + hVal}`;

    if (!ordersDict[oid]) {
      const statusHash = hVal % 100;
      const status = statusHash < 85 ? "success" : statusHash < 93 ? "warning" : "danger";
      const statusText = statusHash < 85 ? "Delivered" : statusHash < 93 ? "Processing" : "Cancelled";

      ordersDict[oid] = {
        id: oid,
        date: dateStr,
        customerName: r.customer_name || "Unknown",
        region: r.region || "North America",
        channel: r.channel || "Direct",
        revenue: 0.0,
        itemsCount: 0,
        status,
        statusText
      };
    }

    ordersDict[oid].revenue += r.revenue;
    ordersDict[oid].itemsCount += r.sales;
  });

  const ordersList = [];
  const statusCounts = { "Delivered": 0, "Processing": 0, "Cancelled": 0 };
  let totalOrderRevenue = 0.0;

  Object.values(ordersDict).forEach(o => {
    statusCounts[o.statusText] = (statusCounts[o.statusText] || 0) + 1;
    totalOrderRevenue += o.revenue;
    
    ordersList.push({
      id: o.id,
      date: o.date,
      customerName: o.customerName,
      region: o.region,
      channel: o.channel,
      revenue: Number(o.revenue.toFixed(2)),
      itemsCount: o.itemsCount,
      status: o.status,
      statusText: o.statusText
    });
  });

  ordersList.sort((a, b) => b.date.localeCompare(a.date));

  return {
    orders: ordersList,
    statusCounts,
    totalOrderRevenue: Number(totalOrderRevenue.toFixed(2))
  };
};

const localGetCampaignsData = (filtered, channel, region) => {
  const multipliers = [0.05, 0.06, 0.08, 0.07, 0.09, 0.11, 0.12, 0.10, 0.09, 0.08, 0.07, 0.08];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  
  const baseCampaigns = [
    { id: "CAMP-1000", name: "Winter Clearance", channel: "Email", status: "Completed", impressions: 84000, clicks: 4200, conversions: 520, spend: 3200.0, roi: 162.5, region: "North America" },
    { id: "CAMP-1001", name: "Spring Promo Drive", channel: "Paid Ads", status: "Completed", impressions: 112000, clicks: 8900, conversions: 980, spend: 7500.0, roi: 120.4, region: "Europe" },
    { id: "CAMP-1002", name: "Organic Search Boost", channel: "Organic Search", status: "Active", impressions: 45000, clicks: 2800, conversions: 310, spend: 150.0, roi: 820.0, region: "North America" },
    { id: "CAMP-1003", name: "Social Video Launch", channel: "Social Media", status: "Active", impressions: 95000, clicks: 6100, conversions: 780, spend: 4500.0, roi: 145.2, region: "Asia Pacific" },
    { id: "CAMP-1004", name: "Refer-a-Friend V2", channel: "Referral", status: "Active", impressions: 22000, clicks: 1400, conversions: 220, spend: 800.0, roi: 210.0, region: "North America" },
    { id: "CAMP-1005", name: "Q3 Target Campaign", channel: "Direct", status: "Draft", impressions: 0, clicks: 0, conversions: 0, spend: 0.0, roi: 0.0, region: "Europe" },
    { id: "CAMP-1006", name: "Holiday Early Bird", channel: "Paid Ads", status: "Draft", impressions: 0, clicks: 0, conversions: 0, spend: 0.0, roi: 0.0, region: "Latin America" }
  ];

  const campaigns = baseCampaigns.filter(c => {
    if (channel !== 'All Channels') {
      if (!c.channel.toLowerCase().includes(channel.toLowerCase())) return false;
    }
    if (region !== 'All Regions') {
      if (c.region !== 'All Regions' && !c.region.toLowerCase().includes(region.toLowerCase())) return false;
    }
    return true;
  });

  const totalSpend = campaigns.reduce((sum, c) => sum + c.spend, 0);
  const totalConversions = campaigns.reduce((sum, c) => sum + c.conversions, 0);
  const activeCampaigns = campaigns.filter(c => c.spend > 0);
  const avgROI = activeCampaigns.length > 0 ? Number((activeCampaigns.reduce((sum, c) => sum + c.roi, 0) / activeCampaigns.length).toFixed(1)) : 0.0;

  const totalImpressions = campaigns.reduce((sum, c) => sum + c.impressions, 0);
  const totalClicks = campaigns.reduce((sum, c) => sum + c.clicks, 0);

  const impressionsTrendData = months.map((_, idx) => Math.round(totalImpressions * multipliers[idx]));
  const clicksTrendData = months.map((_, idx) => Math.round(totalClicks * multipliers[idx]));
  const conversionsTrendData = months.map((_, idx) => Math.round(totalConversions * multipliers[idx]));

  return {
    campaigns,
    totalSpend,
    totalConversions,
    avgROI,
    impressionsTrend: { labels: months, data: impressionsTrendData },
    clicksTrend: { labels: months, data: clicksTrendData },
    conversionsTrend: { labels: months, data: conversionsTrendData }
  };
};

const localGetABTestingData = () => {
  return {
    tests: [
      { id: "AB-001", name: "Redesign Checkout Flow", status: "Completed", variantA_conversions: 342, variantA_visitors: 9210, variantB_conversions: 418, variantB_visitors: 9304, pValue: 0.0042, significant: true, startDate: "2026-02-15" },
      { id: "AB-002", name: "Sidebar Navigation Position", status: "Completed", variantA_conversions: 192, variantA_visitors: 5600, variantB_conversions: 198, variantB_visitors: 5580, pValue: 0.612, significant: false, startDate: "2026-03-01" },
      { id: "AB-003", name: "Pricing Card Layout", status: "Active", variantA_conversions: 84, variantA_visitors: 2400, variantB_conversions: 112, variantB_visitors: 2450, pValue: 0.038, significant: true, startDate: "2026-05-10" },
      { id: "AB-004", name: "Dark Mode Toggle Visibility", status: "Active", variantA_conversions: 14, variantA_visitors: 450, variantB_conversions: 16, variantB_visitors: 448, pValue: 0.724, significant: false, startDate: "2026-05-20" }
    ],
    activeTestsCount: 2,
    significanceRate: 50.0
  };
};

const localGetReportsData = () => {
  const key = "datavision_local_reports";
  if (!localStorage.getItem(key)) {
    const defaultReports = [
      { id: "REP-001", name: "Q1 Performance Review", format: "pdf", date: "2026-03-31", status: "Ready", size: "2.4 MB", downloadUrl: "#" },
      { id: "REP-002", name: "April Sales Breakdown", format: "csv", date: "2026-04-30", status: "Ready", size: "412 KB", downloadUrl: "#" }
    ];
    localStorage.setItem(key, JSON.stringify(defaultReports));
  }
  return {
    reports: JSON.parse(localStorage.getItem(key))
  };
};

const localGenerateReport = (name, format) => {
  const key = "datavision_local_reports";
  const reports = JSON.parse(localStorage.getItem(key) || "[]");
  const newReport = {
    id: `REP-${Math.floor(Math.random() * 900) + 103}`,
    name,
    format,
    date: new Date().toISOString().split('T')[0],
    status: "Ready",
    size: format === 'pdf' ? `${(Math.random() * 3 + 0.5).toFixed(1)} MB` : `${Math.floor(Math.random() * 500) + 50} KB`,
    downloadUrl: "#"
  };
  reports.unshift(newReport);
  localStorage.setItem(key, JSON.stringify(reports));
  return { reports };
};

const localGetPreferencesData = (email) => {
  const key = `datavision_pref_${email.replace(/@/g, '_').replace(/\./g, '_')}`;
  if (!localStorage.getItem(key)) {
    const defaultPref = {
      theme: "dark",
      emailNotifications: true,
      autoRefresh: 30,
      priorityMetric: "Revenue",
      apiKey: "dv_live_local_" + Math.random().toString(36).substring(2)
    };
    localStorage.setItem(key, JSON.stringify(defaultPref));
  }
  return JSON.parse(localStorage.getItem(key));
};

const localSavePreferences = (email, pref) => {
  const key = `datavision_pref_${email.replace(/@/g, '_').replace(/\./g, '_')}`;
  localStorage.setItem(key, JSON.stringify(pref));
  return pref;
};

const localGetIntegrationsData = () => {
  const key = "datavision_local_integrations";
  if (!localStorage.getItem(key)) {
    const defaultIntegrations = [
      { id: "salesforce", name: "Salesforce CRM", status: "connected", icon: "☁️", category: "CRM Integration", lastSynced: "2 hours ago" },
      { id: "google_analytics", name: "Google Analytics 4", status: "connected", icon: "📈", category: "Web Analytics", lastSynced: "10 minutes ago" },
      { id: "slack", name: "Slack Notifications", status: "connected", icon: "💬", category: "Collaboration", lastSynced: "Just now" },
      { id: "hubspot", name: "HubSpot Marketing", status: "disconnected", icon: "🎯", category: "Marketing Automation", lastSynced: "Never" },
      { id: "shopify", name: "Shopify Analytics", status: "disconnected", icon: "🛒", category: "E-commerce", lastSynced: "Never" }
    ];
    localStorage.setItem(key, JSON.stringify(defaultIntegrations));
  }
  return {
    integrations: JSON.parse(localStorage.getItem(key))
  };
};

const localToggleIntegration = (integrationId) => {
  const key = "datavision_local_integrations";
  const list = JSON.parse(localStorage.getItem(key) || "[]");
  const updated = list.map(item => {
    if (item.id === integrationId) {
      const isConnected = item.status === 'connected';
      return {
        ...item,
        status: isConnected ? 'disconnected' : 'connected',
        lastSynced: isConnected ? 'Never' : 'Just now'
      };
    }
    return item;
  });
  localStorage.setItem(key, JSON.stringify(updated));
  return { integrations: updated };
};

const localSyncSalesforce = () => {
  const key = "datavision_local_integrations";
  const list = JSON.parse(localStorage.getItem(key) || "[]");
  const updated = list.map(item => {
    if (item.id === 'salesforce') {
      return {
        ...item,
        status: 'connected',
        lastSynced: 'Just now'
      };
    }
    return item;
  });
  localStorage.setItem(key, JSON.stringify(updated));
  return { integrations: updated };
};

const parseCSVRecords = (text) => {
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (lines.length === 0) return [];
  
  const headers = lines[0].split(',').map(h => h.toLowerCase().replace(/"/g, '').trim());
  const colMap = {};
  headers.forEach((h, idx) => {
    if (h.includes("revenue") || h.includes("sales_amount") || h.includes("turnover") || h.includes("income") || h.includes("amount")) colMap["revenue"] = idx;
    else if (h.includes("profit") || h.includes("net_profit") || h.includes("earnings") || h.includes("margin")) colMap["profit"] = idx;
    else if (h.includes("expenses") || h.includes("cost") || h.includes("spend") || h.includes("expense") || h.includes("spending")) colMap["expenses"] = idx;
    else if (h.includes("channel") || h.includes("source") || h.includes("medium") || h.includes("traffic")) colMap["channel"] = idx;
    else if (h.includes("region") || h.includes("country") || h.includes("location") || h.includes("territory")) colMap["region"] = idx;
    else if (h.includes("product") || h.includes("item") || h.includes("sku") || h.includes("name")) colMap["product"] = idx;
    else if (h.includes("sales") || h.includes("quantity") || h.includes("units") || h.includes("count") || h.includes("qty")) colMap["sales"] = idx;
    else if (h.includes("date") || h.includes("month") || h.includes("timestamp") || h.includes("year") || h.includes("time")) colMap["date"] = idx;
    else if (h.includes("customer_id") || h.includes("cust_id") || h.includes("user_id")) colMap["customer_id"] = idx;
    else if (h.includes("customer_name") || h.includes("client_name") || h.includes("customer")) colMap["customer_name"] = idx;
    else if (h.includes("customer_email") || h.includes("email")) colMap["customer_email"] = idx;
  });

  const categories = {
    "Analytics Pro Suite": "Software",
    "Cloud Storage Plus": "Infrastructure",
    "AI Insights Engine": "AI/ML",
    "Security Shield": "Security",
    "Data Pipeline Tool": "DevOps",
    "Model Trainer Beta": "AI/ML"
  };

  const icons = {
    "Software": "📊",
    "Infrastructure": "☁️",
    "AI/ML": "🤖",
    "Security": "🛡️",
    "DevOps": "🔧",
    "General": "📦"
  };

  const records = [];
  for (let i = 1; i < lines.length; i++) {
    // Robust parser that handles quoted strings with embedded commas
    let cells = [];
    let curCell = '';
    let inQuotes = false;
    const line = lines[i];
    for (let j = 0; j < line.length; j++) {
      const char = line[j];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        cells.push(curCell.trim());
        curCell = '';
      } else {
        curCell += char;
      }
    }
    cells.push(curCell.trim());

    if (cells.length > 0 && cells[0]) {
      let rev = 0.0;
      if (colMap["revenue"] !== undefined && colMap["revenue"] < cells.length) {
        rev = parseFloat(cells[colMap["revenue"]].replace(/[$,]/g, '')) || 0.0;
      } else {
        for (const cell of cells) {
          const val = parseFloat(cell.replace(/[$,]/g, ''));
          if (!isNaN(val) && val > 10) {
            rev = val;
            break;
          }
        }
      }

      let prof = rev * 0.32;
      if (colMap["profit"] !== undefined && colMap["profit"] < cells.length) {
        prof = parseFloat(cells[colMap["profit"]].replace(/[$,]/g, '')) || 0.0;
      }

      let exp = rev - prof;
      if (colMap["expenses"] !== undefined && colMap["expenses"] < cells.length) {
        exp = parseFloat(cells[colMap["expenses"]].replace(/[$,]/g, '')) || 0.0;
      }

      let chan = "Direct";
      if (colMap["channel"] !== undefined && colMap["channel"] < cells.length) {
        chan = cells[colMap["channel"]];
      }

      let reg = "North America";
      if (colMap["region"] !== undefined && colMap["region"] < cells.length) {
        reg = cells[colMap["region"]];
      }

      let prod = "Analytics Pro Suite";
      if (colMap["product"] !== undefined && colMap["product"] < cells.length) {
        prod = cells[colMap["product"]];
      }

      let sls = 1;
      if (colMap["sales"] !== undefined && colMap["sales"] < cells.length) {
        sls = parseInt(cells[colMap["sales"]].replace(/,/g, '')) || 1;
      }

      let cust_id = `CUST-20${String(i).padStart(3, '0')}`;
      if (colMap["customer_id"] !== undefined && colMap["customer_id"] < cells.length) {
        cust_id = cells[colMap["customer_id"]];
      }
      
      let cust_name = `Customer ${cust_id}`;
      if (colMap["customer_name"] !== undefined && colMap["customer_name"] < cells.length) {
        cust_name = cells[colMap["customer_name"]];
      }
      
      let cust_email = `${cust_name.toLowerCase().replace(/ /g, '.')}@example.com`;
      if (colMap["customer_email"] !== undefined && colMap["customer_email"] < cells.length) {
        cust_email = cells[colMap["customer_email"]];
      }

      const date_val = (colMap["date"] !== undefined && colMap["date"] < cells.length)
        ? cells[colMap["date"]]
        : `2025-01-${String((i % 28) + 1).padStart(2, '0')}`;

      const category = categories[prod] || "General";
      const icon = icons[category] || "📦";

      records.push({
        date: date_val,
        revenue: rev,
        profit: prof,
        expenses: exp,
        channel: chan,
        region: reg,
        product: prod,
        category: category,
        icon: icon,
        sales: sls,
        customer_id: cust_id,
        customer_name: cust_name,
        customer_email: cust_email
      });
    }
  }
  return records;
};

// Animated number counter component
function AnimatedCounter({ value, prefix = '', suffix = '', duration = 1200 }) {
  const [displayValue, setDisplayValue] = useState(0);
  const [prevValue, setPrevValue] = useState(value);

  if (value !== prevValue) {
    setPrevValue(value);
    setDisplayValue(0);
  }

  useEffect(() => {
    const endValue = Number(value) || 0;
    if (endValue === 0) {
      return;
    }
    
    const startTime = performance.now();
    let frameId;

    const update = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      
      const current = eased * endValue;
      setDisplayValue(current);

      if (progress < 1) {
        frameId = requestAnimationFrame(update);
      }
    };

    frameId = requestAnimationFrame(update);

    return () => cancelAnimationFrame(frameId);
  }, [value, duration]);

  const formatted = (() => {
    const isDecimal = value % 1 !== 0;
    const rounded = isDecimal ? displayValue.toFixed(1) : Math.floor(displayValue);
    return prefix + Number(rounded).toLocaleString(undefined, {
      minimumFractionDigits: isDecimal ? 1 : 0,
      maximumFractionDigits: isDecimal ? 1 : 0,
    }) + suffix;
  })();

  return <span>{formatted}</span>;
}

// Basic regex syntax highlighter for Python source code
const highlightPython = (code) => {
  if (!code) return '';
  let html = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const placeholders = [];

  // Extract comments
  html = html.replace(/(#[^\n]*)/g, (match) => {
    const id = `___COMMENT_PLACEHOLDER_${placeholders.length}___`;
    placeholders.push({ id, content: `<span class="cm">${match}</span>` });
    return id;
  });

  // Extract triple quoted strings
  html = html.replace(/("""[\s\S]*?"""|'''[\s\S]*?''')/g, (match) => {
    const id = `___STRING_PLACEHOLDER_${placeholders.length}___`;
    placeholders.push({ id, content: `<span class="cm">${match}</span>` });
    return id;
  });

  // Extract single/double quoted strings
  html = html.replace(/("([^"\\]|\\.)*"|'([^'\\]|\\.)*')/g, (match) => {
    const id = `___STRING_PLACEHOLDER_${placeholders.length}___`;
    placeholders.push({ id, content: `<span class="st">${match}</span>` });
    return id;
  });

  // Highlight decorators
  html = html.replace(/(@[a-zA-Z0-9_.]+)/g, '<span class="dec">$1</span>');

  // Highlight keywords
  const keywords = [
    'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await',
    'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
    'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
    'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return',
    'try', 'while', 'with', 'yield'
  ];
  const kwRegex = new RegExp(`\\b(${keywords.join('|')})\\b`, 'g');
  html = html.replace(kwRegex, '<span class="kw">$1</span>');

  // Highlight class names and function calls
  html = html.replace(/\bclass\s+([a-zA-Z0-9_]+)/g, 'class <span class="cls">$1</span>');
  html = html.replace(/\bdef\s+([a-zA-Z0-9_]+)/g, 'def <span class="fn">$1</span>');

  // Highlight numeric values
  html = html.replace(/\b(\d+(\.\d+)?)\b/g, '<span class="num">$1</span>');

  // Restore comments and strings
  for (let i = placeholders.length - 1; i >= 0; i--) {
    html = html.replace(placeholders[i].id, placeholders[i].content);
  }

  return html;
};

const BACKEND_URL = 'http://127.0.0.1:8000';

function App() {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [userDisplayName, setUserDisplayName] = useState('Analyst');
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [signUpName, setSignUpName] = useState('');
  const [signUpConfirmPassword, setSignUpConfirmPassword] = useState('');
  const [loginSuccessMsg, setLoginSuccessMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [activeNav, setActiveNav] = useState('dashboard');
  const [backendConnected, setBackendConnected] = useState(false);
  const [channel, setChannel] = useState('All Channels');
  const [dateRange, setDateRange] = useState('This Year');
  const [region, setRegion] = useState('All Regions');
  const [productStatus, setProductStatus] = useState('All');

  // Customers/Orders Search Filters
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerSegmentFilter, setCustomerSegmentFilter] = useState('All');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');

  // File Upload State
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedFileContent, setUploadedFileContent] = useState('');
  const [fileUploadedToServer, setFileUploadedToServer] = useState(false);
  const [useSampleData, setUseSampleData] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [recordsCount, setRecordsCount] = useState(0);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Reset data/loading if sample data and uploaded file are both absent
  if (!useSampleData && !uploadedFile && (data !== null || loading)) {
    setData(null);
    setLoading(false);
  }
  
  // Code Viewer State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeDrawerTab, setActiveDrawerTab] = useState('models');
  const [codeFiles, setCodeFiles] = useState({ models: '', services: '', main: '', database: '' });

  // Refs for Charts
  const revenueCanvasRef = useRef(null);
  const trafficCanvasRef = useRef(null);
  const channelCanvasRef = useRef(null);
  const regionCanvasRef = useRef(null);
  const sparklineCanvasRefs = useRef([]);

  const analyticsTrendsCanvasRef = useRef(null);
  const analyticsMarginsCanvasRef = useRef(null);
  const analyticsCategoryCanvasRef = useRef(null);
  const productsChartCanvasRef = useRef(null);

  // New Insights Charts Refs
  const campaignsRoiCanvasRef = useRef(null);
  const campaignsTrendCanvasRef = useRef(null);
  const abTestComparisonCanvasRef = useRef(null);

  const revenueChartInstance = useRef(null);
  const trafficChartInstance = useRef(null);
  const channelChartInstance = useRef(null);
  const regionChartInstance = useRef(null);
  const sparklineChartInstances = useRef([]);

  const analyticsTrendsChartInstance = useRef(null);
  const analyticsMarginsChartInstance = useRef(null);
  const analyticsCategoryChartInstance = useRef(null);
  const productsChartInstance = useRef(null);

  // New Insights Charts Instances
  const campaignsRoiChartInstance = useRef(null);
  const campaignsTrendChartInstance = useRef(null);
  const abTestComparisonChartInstance = useRef(null);

  const [revenueChartType, setRevenueChartType] = useState('line');

  // New states for expanded features
  const [selectedTestId, setSelectedTestId] = useState('AB-001');
  const [generatingReport, setGeneratingReport] = useState(false);
  const [syncingSalesforce, setSyncingSalesforce] = useState(false);
  
  const [reportName, setReportName] = useState('Sales Performance Q2');
  const [reportFormat, setReportFormat] = useState('pdf');
  
  const [toast, setToast] = useState({ message: '', type: '' });
  
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState({ text: '', type: '' });

  // Campaign creator states
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false);
  const [newCampaignName, setNewCampaignName] = useState('');
  const [newCampaignChannel, setNewCampaignChannel] = useState('Email');
  const [newCampaignRegion, setNewCampaignRegion] = useState('North America');
  const [newCampaignBudget, setNewCampaignBudget] = useState(1000);
  const [newCampaignStatus, setNewCampaignStatus] = useState('Active');
  const [creatingCampaign, setCreatingCampaign] = useState(false);

  // A/B testing states
  const [isABTestModalOpen, setIsABTestModalOpen] = useState(false);
  const [newTestName, setNewTestName] = useState('');
  const [creatingTest, setCreatingTest] = useState(false);
  
  const [isABUpdateModalOpen, setIsABUpdateModalOpen] = useState(false);
  const [updateTestVisitorsA, setUpdateTestVisitorsA] = useState(0);
  const [updateTestConversionsA, setUpdateTestConversionsA] = useState(0);
  const [updateTestVisitorsB, setUpdateTestVisitorsB] = useState(0);
  const [updateTestConversionsB, setUpdateTestConversionsB] = useState(0);
  const [updatingTest, setUpdatingTest] = useState(false);

  // Auto-refresh triggers
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: '', type: '' }), 4000);
  };

  // Initialize LocalStorage users list
  useEffect(() => {
    const defaultUsers = [{ name: 'Analyst', email: 'analyst@gmail.com', password: 'datavision' }];
    if (!localStorage.getItem('datavision_users')) {
      localStorage.setItem('datavision_users', JSON.stringify(defaultUsers));
    }
  }, []);

  // Check Backend Connection Status
  useEffect(() => {
    const checkConnection = async () => {
      try {
        const response = await fetch(`${BACKEND_URL}/api/health`);
        if (response.ok) {
          setBackendConnected(true);
        } else {
          setBackendConnected(false);
        }
      } catch {
        setBackendConnected(false);
      }
    };
    checkConnection();
    const interval = setInterval(checkConnection, 5000);
    return () => clearInterval(interval);
  }, []);

  // Update Global Document Theme Variable
  useEffect(() => {
    if (data && data.theme) {
      document.documentElement.setAttribute('data-theme', data.theme);
    }
  }, [data]);

  // Fetch Tab-Specific Data (API or Fallback)
  useEffect(() => {
    if (!useSampleData && !uploadedFile) {
      return;
    }

    const fetchData = async () => {
      setLoading(true);

      let fetchTarget = activeNav;
      if (activeNav === 'products') {
        fetchTarget = 'dashboard'; 
      } 
      
      const allTabs = ['dashboard', 'analytics', 'customers', 'orders', 'campaigns', 'abtesting', 'reports', 'preferences', 'integrations'];
      if (!allTabs.includes(fetchTarget)) {
        setLoading(false);
        return;
      }

      // 1. File Upload Mode (Only for transactional data tabs)
      const uploadTabs = ['dashboard', 'analytics', 'customers', 'orders'];
      if (uploadedFile && uploadTabs.includes(fetchTarget)) {
        if (backendConnected) {
          if (!fileUploadedToServer) {
            try {
              const formData = new FormData();
              formData.append('file', uploadedFile);
              const res = await fetch(
                `${BACKEND_URL}/api/upload/${fetchTarget}?channel=${encodeURIComponent(channel)}&date_range=${encodeURIComponent(dateRange)}&region=${encodeURIComponent(region)}&product_status=${encodeURIComponent(productStatus)}`,
                {
                  method: 'POST',
                  body: formData
                }
              );
              if (res.ok) {
                const json = await res.json();
                setData(json);
                setFileUploadedToServer(true);
                if (json.parseStats) {
                  const { total_rows, parsed_rows, skipped_rows } = json.parseStats;
                  showToast(`Data Upload Successful! Total rows: ${total_rows}, Parsed: ${parsed_rows}, Skipped: ${skipped_rows}`);
                } else {
                  showToast("Data uploaded and parsed successfully!");
                }
                setLoading(false);
                return;
              }
            } catch (e) {
              console.error(`Failed uploading CSV file to backend for ${fetchTarget}, falling back to local client-side parser`, e);
            }
          } else {
            // Already uploaded to server, just fetch the tab-specific data using GET
            try {
              const url = `${BACKEND_URL}/api/${fetchTarget}?channel=${encodeURIComponent(channel)}&date_range=${encodeURIComponent(dateRange)}&region=${encodeURIComponent(region)}&product_status=${encodeURIComponent(productStatus)}`;
              const res = await fetch(url);
              if (res.ok) {
                const json = await res.json();
                setData(json);
                setLoading(false);
                return;
              }
            } catch (e) {
              console.error(`Failed fetching ${fetchTarget} from backend, falling back to local client-side parser`, e);
            }
          }
        }

        // Local parser fallback
        if (uploadedFileContent) {
          if (uploadedFile && !uploadedFile.name.endsWith('.csv') && !uploadedFile.name.endsWith('.json')) {
             showToast(`Offline parsing is not supported for ${uploadedFile.name}. Please connect to backend.`, 'error');
             setLoading(false);
             return;
          }
          const records = parseCSVRecords(uploadedFileContent);
          const filtered = localFilterRecords(records, channel, dateRange, region);
          
          let result;
          if (fetchTarget === 'dashboard') result = localGetDashboardData(filtered, productStatus);
          else if (fetchTarget === 'analytics') result = localGetAnalyticsViewData(filtered);
          else if (fetchTarget === 'customers') result = localGetCustomersViewData(filtered);
          else if (fetchTarget === 'orders') result = localGetOrdersViewData(filtered);

          setData(result);
          showToast(`CSV file parsed locally. Loaded ${records.length} records.`);
        }
        setLoading(false);
        return;
      }

      // 2. Fetch via GET (for all tabs in sample mode, or settings/insights tabs in upload mode)
      if (backendConnected) {
        try {
          let url = `${BACKEND_URL}/api/${fetchTarget}`;
          if (fetchTarget === 'preferences') {
            url += `?email=${encodeURIComponent(username)}`;
          } else {
            url += `?channel=${encodeURIComponent(channel)}&date_range=${encodeURIComponent(dateRange)}&region=${encodeURIComponent(region)}&product_status=${encodeURIComponent(productStatus)}`;
          }
          const res = await fetch(url);
          if (res.ok) {
            const json = await res.json();
            setData(json);
            setLoading(false);
            return;
          }
        } catch (e) {
          console.error(`Failed fetching ${fetchTarget} data from backend API, falling back to local mock data`, e);
        }
      }

      // Offline sample data or upload fallback for non-transaction tabs
      let filteredRecords;
      if (uploadedFile && uploadedFileContent) {
        const records = parseCSVRecords(uploadedFileContent);
        filteredRecords = localFilterRecords(records, channel, dateRange, region);
      } else {
        const allMockRecords = generateLocalMockRecords();
        filteredRecords = localFilterRecords(allMockRecords, channel, dateRange, region);
      }

      let result;
      if (fetchTarget === 'dashboard') result = localGetDashboardData(filteredRecords, productStatus);
      else if (fetchTarget === 'analytics') result = localGetAnalyticsViewData(filteredRecords);
      else if (fetchTarget === 'customers') result = localGetCustomersViewData(filteredRecords);
      else if (fetchTarget === 'orders') result = localGetOrdersViewData(filteredRecords);
      else if (fetchTarget === 'campaigns') result = localGetCampaignsData(filteredRecords, channel, region);
      else if (fetchTarget === 'abtesting') result = localGetABTestingData();
      else if (fetchTarget === 'reports') result = localGetReportsData();
      else if (fetchTarget === 'preferences') result = localGetPreferencesData(username);
      else if (fetchTarget === 'integrations') result = localGetIntegrationsData();

      setData(result);
      setLoading(false);
    };

    fetchData();
  }, [activeNav, channel, dateRange, region, productStatus, backendConnected, useSampleData, uploadedFile, uploadedFileContent, username, refreshTrigger]);

  // Auto-refresh interval handler
  useEffect(() => {
    if (!data || !data.autoRefresh || Number(data.autoRefresh) <= 0) return;
    const sec = Number(data.autoRefresh);
    const interval = setInterval(() => {
      setRefreshTrigger(prev => prev + 1);
    }, sec * 1000);
    return () => clearInterval(interval);
  }, [data]);

  // Fetch Python Source Code Drawer files
  useEffect(() => {
    if (!isDrawerOpen) return;
    if (codeFiles[activeDrawerTab]) return;

    const fetchCode = async () => {
      if (backendConnected) {
        try {
          const res = await fetch(`${BACKEND_URL}/api/code/${activeDrawerTab}`);
          if (res.ok) {
            const txt = await res.text();
            setCodeFiles(prev => ({ ...prev, [activeDrawerTab]: txt }));
            return;
          }
        } catch (e) {
          console.error(`Failed fetching drawer source file ${activeDrawerTab}`, e);
        }
      }

      // Hardcoded fallback representation of backend code
      let fallbackText = '';
      if (activeDrawerTab === 'models') {
        fallbackText = `# models.py - Mock representation (Backend Disconnected)\nfrom pydantic import BaseModel\nfrom typing import List, Dict\n\nclass DashboardResponse(BaseModel):\n    kpis: List[Dict]\n    sparklines: List[Dict]\n    products: List[Dict]\n    activities: List[Dict]`;
      } else if (activeDrawerTab === 'services') {
        fallbackText = `# services.py - Mock representation (Backend Disconnected)\nclass AnalyticsService:\n    def get_dashboard_data(self, channel, date_range, region, product_status):\n        # Return mocked dashboard metrics scaled properly\n        pass\n\n    def parse_csv_data(self, file_content, channel, date_range, region, product_status):\n        # Parse CSV strings and aggregate metrics dynamically\n        pass`;
      } else if (activeDrawerTab === 'database') {
        fallbackText = `# database.py - Mock representation (Backend Disconnected)\nimport sqlite3\n\ndef get_db_connection():\n    return sqlite3.connect("datavision.db")\n\ndef init_db():\n    # Setup tables for auth and configurations\n    pass`;
      } else {
        fallbackText = `# main.py - Mock representation (Backend Disconnected)\nfrom fastapi import FastAPI\napp = FastAPI()\n\n@app.get("/api/dashboard")\ndef get_dashboard():\n    return {"status": "mocked"}\n\n@app.post("/api/upload")\ndef upload_dashboard_data():\n    return {"status": "parsed"}`;
      }
      setCodeFiles(prev => ({ ...prev, [activeDrawerTab]: fallbackText }));
    };

    fetchCode();
  }, [isDrawerOpen, activeDrawerTab, backendConnected, codeFiles]);

  // Chart Rendering
  useEffect(() => {
    if (!data) return;

    // Destroy all previous chart instances
    revenueChartInstance.current?.destroy();
    trafficChartInstance.current?.destroy();
    channelChartInstance.current?.destroy();
    regionChartInstance.current?.destroy();
    analyticsTrendsChartInstance.current?.destroy();
    analyticsMarginsChartInstance.current?.destroy();
    analyticsCategoryChartInstance.current?.destroy();
    productsChartInstance.current?.destroy();
    campaignsRoiChartInstance.current?.destroy();
    campaignsTrendChartInstance.current?.destroy();
    abTestComparisonChartInstance.current?.destroy();
    sparklineChartInstances.current.forEach(inst => inst?.destroy());
    sparklineChartInstances.current = [];

    Chart.defaults.color = '#8b8fa3';
    Chart.defaults.borderColor = 'rgba(42,46,63,0.3)';
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.font.size = 11;
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    Chart.defaults.plugins.legend.labels.pointStyleWidth = 8;
    Chart.defaults.plugins.legend.labels.padding = 20;

    const tooltipConfig = {
      backgroundColor: '#1e2132',
      titleColor: '#f0f1f5',
      bodyColor: '#8b8fa3',
      borderColor: '#2a2e3f',
      borderWidth: 1,
      padding: 12,
      cornerRadius: 10,
      titleFont: { weight: '600', size: 13 },
      bodyFont: { size: 12 },
      displayColors: true,
      boxPadding: 4,
    };

    // ==========================================
    // 1. DASHBOARD VIEW CHARTS
    // ==========================================
    if (activeNav === 'dashboard') {
      if (!data || !data.charts || !data.trafficSources || !data.channelConversions || !data.regionRevenue) return;
      // Revenue & Profit Trend
      if (revenueCanvasRef.current) {
        const ctx = revenueCanvasRef.current.getContext('2d');
        const gradR = ctx.createLinearGradient(0, 0, 0, 280);
        gradR.addColorStop(0, 'rgba(79,125,249,0.25)');
        gradR.addColorStop(1, 'rgba(79,125,249,0)');

        const gradP = ctx.createLinearGradient(0, 0, 0, 280);
        gradP.addColorStop(0, 'rgba(52,211,153,0.2)');
        gradP.addColorStop(1, 'rgba(52,211,153,0)');

        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        const datasets = revenueChartType === 'line' ? [
          { label: 'Revenue', data: data.charts.revenue, borderColor: '#4f7df9', backgroundColor: gradR, borderWidth: 2.5, fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 6, pointHoverBackgroundColor: '#4f7df9', pointHoverBorderColor: '#fff', pointHoverBorderWidth: 2 },
          { label: 'Profit', data: data.charts.profit, borderColor: '#34d399', backgroundColor: gradP, borderWidth: 2.5, fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 6, pointHoverBackgroundColor: '#34d399', pointHoverBorderColor: '#fff', pointHoverBorderWidth: 2 },
          { label: 'Expenses', data: data.charts.expenses || [], borderColor: '#a78bfa', backgroundColor: 'transparent', borderWidth: 2, borderDash: [6,4], fill: false, tension: 0.4, pointRadius: 0, pointHoverRadius: 5, pointHoverBackgroundColor: '#a78bfa' },
        ] : [
          { label: 'Revenue', data: data.charts.revenue, backgroundColor: 'rgba(79,125,249,0.7)', borderColor: '#4f7df9', borderWidth: 1, borderRadius: 6 },
          { label: 'Profit', data: data.charts.profit, backgroundColor: 'rgba(52,211,153,0.7)', borderColor: '#34d399', borderWidth: 1, borderRadius: 6 },
        ];

        revenueChartInstance.current = new Chart(ctx, {
          type: revenueChartType,
          data: { labels: months, datasets },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { position: 'top', align: 'end' },
              tooltip: {
                ...tooltipConfig,
                callbacks: { label: c => `${c.dataset.label}: $${c.parsed.y.toLocaleString()}` }
              },
            },
            scales: {
              x: { grid: { display: false }, ticks: { font: { size: 11 } } },
              y: { grid: { color: 'rgba(42,46,63,0.2)' }, ticks: { callback: v => '$' + (v/1000) + 'K', font: { size: 11 } } },
            },
          }
        });
      }

      // Traffic Sources (Doughnut)
      if (trafficCanvasRef.current) {
        const ctx = trafficCanvasRef.current.getContext('2d');
        trafficChartInstance.current = new Chart(ctx, {
          type: 'doughnut',
          data: {
            labels: data.trafficSources.labels,
            datasets: [{
              data: data.trafficSources.data,
              backgroundColor: ['#4f7df9','#34d399','#a78bfa','#fbbf24','#22d3ee','#f87171'],
              borderColor: '#1e2132',
              borderWidth: 3,
              hoverOffset: 8,
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '68%',
            plugins: {
              legend: { position: 'bottom', labels: { padding: 16, font: { size: 11 } } },
              tooltip: {
                ...tooltipConfig,
                callbacks: { label: c => ` ${c.label}: ${c.parsed}%` }
              },
            }
          }
        });
      }

      // Conversions by Channel (Bar)
      if (channelCanvasRef.current) {
        const ctx = channelCanvasRef.current.getContext('2d');
        channelChartInstance.current = new Chart(ctx, {
          type: 'bar',
          data: {
            labels: data.channelConversions.labels,
            datasets: [{
              label: 'Conversions',
              data: data.channelConversions.data,
              backgroundColor: ['rgba(79,125,249,0.8)','rgba(52,211,153,0.8)','rgba(167,139,250,0.8)','rgba(251,191,36,0.8)','rgba(34,211,238,0.8)','rgba(248,113,113,0.8)'],
              borderRadius: 8,
              borderSkipped: false,
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: tooltipConfig
            },
            scales: {
              x: { grid: { display: false } },
              y: { grid: { color: 'rgba(42,46,63,0.2)' }, ticks: { font: { size: 11 } } },
            },
          }
        });
      }

      // Region Revenue (Horizontal Bar)
      if (regionCanvasRef.current) {
        const ctx = regionCanvasRef.current.getContext('2d');
        regionChartInstance.current = new Chart(ctx, {
          type: 'bar',
          data: {
            labels: data.regionRevenue.labels,
            datasets: [{
              label: 'Revenue',
              data: data.regionRevenue.data,
              backgroundColor: ['rgba(79,125,249,0.8)','rgba(107,147,255,0.7)','rgba(135,167,255,0.6)','rgba(163,187,255,0.5)','rgba(191,207,255,0.4)'],
              borderRadius: 6,
              borderSkipped: false,
            }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                ...tooltipConfig,
                callbacks: { label: c => ` Revenue: $${(c.parsed.x/1000).toFixed(0)}K` }
              },
            },
            scales: {
              x: { grid: { color: 'rgba(42,46,63,0.2)' }, ticks: { callback: v => '$'+(v/1000)+'K', font: { size: 11 } } },
              y: { grid: { display: false }, ticks: { font: { size: 11 } } },
            },
          }
        });
      }

      // Sparklines
      data.sparklines.forEach((s, idx) => {
        const canvasEl = sparklineCanvasRefs.current[idx];
        if (canvasEl) {
          const ctx = canvasEl.getContext('2d');
          const instance = new Chart(ctx, {
            type: 'line',
            data: {
              labels: s.dataPoints.map((_, j) => j),
              datasets: [{
                data: s.dataPoints,
                fill: true,
                borderColor: s.color,
                backgroundColor: s.color + '20',
                borderWidth: 2,
                pointRadius: 0,
                tension: 0.4,
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false }, tooltip: { enabled: false } },
              scales: { x: { display: false }, y: { display: false } },
            }
          });
          sparklineChartInstances.current.push(instance);
        }
      });
    }

    // ==========================================
    // 2. ANALYTICS VIEW CHARTS
    // ==========================================
    if (activeNav === 'analytics') {
      if (!data || !data.categoryBreakdown || !data.revenueTrend || !data.profitMargins) return;
      if (analyticsCategoryCanvasRef.current) {
        const ctx = analyticsCategoryCanvasRef.current.getContext('2d');
        analyticsCategoryChartInstance.current = new Chart(ctx, {
          type: 'doughnut',
          data: {
            labels: data.categoryBreakdown.labels,
            datasets: [{
              data: data.categoryBreakdown.data,
              backgroundColor: ['#4f7df9', '#34d399', '#a78bfa', '#fbbf24', '#22d3ee', '#f87171'],
              borderColor: '#1e2132',
              borderWidth: 3,
              hoverOffset: 6
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: {
              legend: { position: 'bottom', labels: { padding: 14, font: { size: 11 } } },
              tooltip: {
                ...tooltipConfig,
                callbacks: { label: c => ` Revenue: $${c.parsed.toLocaleString()}` }
              }
            }
          }
        });
      }

      if (analyticsTrendsCanvasRef.current) {
        const ctx = analyticsTrendsCanvasRef.current.getContext('2d');
        const gradR = ctx.createLinearGradient(0, 0, 0, 280);
        gradR.addColorStop(0, 'rgba(79,125,249,0.2)');
        gradR.addColorStop(1, 'rgba(79,125,249,0)');

        const gradP = ctx.createLinearGradient(0, 0, 0, 280);
        gradP.addColorStop(0, 'rgba(52,211,153,0.15)');
        gradP.addColorStop(1, 'rgba(52,211,153,0)');

        analyticsTrendsChartInstance.current = new Chart(ctx, {
          type: 'line',
          data: {
            labels: data.revenueTrend.labels,
            datasets: [
              { label: 'Revenue', data: data.revenueTrend.data, borderColor: '#4f7df9', backgroundColor: gradR, borderWidth: 2.5, fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 6 },
              { label: 'Profit', data: data.profitTrend.data, borderColor: '#34d399', backgroundColor: gradP, borderWidth: 2.5, fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 6 },
              { label: 'Expenses', data: data.expensesTrend.data, borderColor: '#a78bfa', backgroundColor: 'transparent', borderWidth: 2, borderDash: [5,5], fill: false, tension: 0.4, pointRadius: 0, pointHoverRadius: 5 }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { position: 'top', align: 'end' },
              tooltip: {
                ...tooltipConfig,
                callbacks: { label: c => `${c.dataset.label}: $${c.parsed.y.toLocaleString()}` }
              }
            },
            scales: {
              x: { grid: { display: false } },
              y: { grid: { color: 'rgba(42,46,63,0.2)' }, ticks: { callback: v => '$' + (v/1000) + 'K' } }
            }
          }
        });
      }

      if (analyticsMarginsCanvasRef.current) {
        const ctx = analyticsMarginsCanvasRef.current.getContext('2d');
        const gradM = ctx.createLinearGradient(0, 0, 0, 240);
        gradM.addColorStop(0, 'rgba(167,139,250,0.2)');
        gradM.addColorStop(1, 'rgba(167,139,250,0)');

        analyticsMarginsChartInstance.current = new Chart(ctx, {
          type: 'line',
          data: {
            labels: data.profitMargins.labels,
            datasets: [{
              label: 'Profit Margin %',
              data: data.profitMargins.data,
              borderColor: '#a78bfa',
              backgroundColor: gradM,
              borderWidth: 2.5,
              fill: true,
              tension: 0.35,
              pointRadius: 0,
              pointHoverRadius: 5,
              pointHoverBackgroundColor: '#a78bfa'
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                ...tooltipConfig,
                callbacks: { label: c => ` Margin: ${c.parsed.y}%` }
              }
            },
            scales: {
              x: { grid: { display: false } },
              y: { grid: { color: 'rgba(42,46,63,0.2)' }, ticks: { callback: v => v + '%' } }
            }
          }
        });
      }
    }

    // ==========================================
    // 3. PRODUCTS VIEW CHARTS
    // ==========================================
    if (activeNav === 'products' && productsChartCanvasRef.current) {
      if (!data || !data.products) return;
      const ctx = productsChartCanvasRef.current.getContext('2d');
      productsChartInstance.current = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: data.products.map(p => p.name),
          datasets: [
            {
              label: 'Sales Qty',
              data: data.products.map(p => p.sales),
              backgroundColor: 'rgba(79, 125, 249, 0.75)',
              borderColor: '#4f7df9',
              borderWidth: 1,
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: tooltipConfig
          },
          scales: {
            x: { grid: { display: false } },
            y: { grid: { color: 'rgba(42,46,63,0.2)' } }
          }
        }
      });
    }

    // ==========================================
    // 4. CAMPAIGNS VIEW CHARTS
    // ==========================================
    if (activeNav === 'campaigns') {
      if (!data || !data.campaigns || !data.impressionsTrend) return;
      if (campaignsRoiCanvasRef.current) {
        const ctx = campaignsRoiCanvasRef.current.getContext('2d');
        campaignsRoiChartInstance.current = new Chart(ctx, {
          type: 'bar',
          data: {
            labels: data.campaigns.map(c => c.name),
            datasets: [{
              label: 'ROI %',
              data: data.campaigns.map(c => c.roi),
              backgroundColor: ['rgba(79, 125, 249, 0.8)', 'rgba(167, 139, 250, 0.8)', 'rgba(52, 211, 153, 0.8)', 'rgba(251, 191, 36, 0.8)', 'rgba(34, 211, 238, 0.8)'],
              borderRadius: 6,
              borderSkipped: false
            }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: tooltipConfig
            },
            scales: {
              x: { grid: { color: 'rgba(42,46,63,0.2)' }, ticks: { callback: v => v + '%' } },
              y: { grid: { display: false } }
            }
          }
        });
      }

      if (campaignsTrendCanvasRef.current) {
        const ctx = campaignsTrendCanvasRef.current.getContext('2d');
        const gradImp = ctx.createLinearGradient(0, 0, 0, 240);
        gradImp.addColorStop(0, 'rgba(167, 139, 250, 0.2)');
        gradImp.addColorStop(1, 'rgba(167, 139, 250, 0)');

        campaignsTrendChartInstance.current = new Chart(ctx, {
          type: 'line',
          data: {
            labels: data.impressionsTrend.labels,
            datasets: [
              {
                label: 'Impressions',
                data: data.impressionsTrend.data,
                borderColor: '#a78bfa',
                backgroundColor: gradImp,
                borderWidth: 2,
                fill: true,
                tension: 0.35,
                pointRadius: 0
              },
              {
                label: 'Clicks',
                data: data.clicksTrend.data,
                borderColor: '#4f7df9',
                backgroundColor: 'transparent',
                borderWidth: 2.5,
                fill: false,
                tension: 0.35,
                pointRadius: 0
              },
              {
                label: 'Conversions',
                data: data.conversionsTrend.data,
                borderColor: '#34d399',
                backgroundColor: 'transparent',
                borderWidth: 2.5,
                fill: false,
                tension: 0.35,
                pointRadius: 0
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { position: 'top', align: 'end' },
              tooltip: tooltipConfig
            },
            scales: {
              x: { grid: { display: false } },
              y: { grid: { color: 'rgba(42,46,63,0.2)' } }
            }
          }
        });
      }
    }

    // ==========================================
    // 5. A/B TESTING VIEW CHARTS
    // ==========================================
    if (activeNav === 'abtesting') {
      if (!data || !data.tests) return;
      const selectedTest = data.tests.find(t => t.id === selectedTestId);
      if (selectedTest && abTestComparisonCanvasRef.current) {
        const rateA = Number(((selectedTest.variantA_conversions / (selectedTest.variantA_visitors || 1)) * 100).toFixed(2));
        const rateB = Number(((selectedTest.variantB_conversions / (selectedTest.variantB_visitors || 1)) * 100).toFixed(2));
        
        const ctx = abTestComparisonCanvasRef.current.getContext('2d');
        abTestComparisonChartInstance.current = new Chart(ctx, {
          type: 'bar',
          data: {
            labels: ['Variant A (Control)', 'Variant B (Challenger)'],
            datasets: [{
              label: 'Conversion Rate %',
              data: [rateA, rateB],
              backgroundColor: ['rgba(79, 125, 249, 0.8)', 'rgba(52, 211, 153, 0.8)'],
              borderRadius: 8,
              borderSkipped: false
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: tooltipConfig
            },
            scales: {
              x: { grid: { display: false } },
              y: { grid: { color: 'rgba(42,46,63,0.2)' }, ticks: { callback: v => v + '%' } }
            }
          }
        });
      }
    }

    return () => {
      revenueChartInstance.current?.destroy();
      trafficChartInstance.current?.destroy();
      channelChartInstance.current?.destroy();
      regionChartInstance.current?.destroy();
      analyticsTrendsChartInstance.current?.destroy();
      analyticsMarginsChartInstance.current?.destroy();
      analyticsCategoryChartInstance.current?.destroy();
      productsChartInstance.current?.destroy();
      campaignsRoiChartInstance.current?.destroy();
      campaignsTrendChartInstance.current?.destroy();
      abTestComparisonChartInstance.current?.destroy();
      sparklineChartInstances.current.forEach(inst => inst?.destroy());
    };
  }, [data, revenueChartType, activeNav, selectedTestId]);

  const handleFileChange = (file) => {
    if (!file) return;
    setUploadedFile(file);
    if (file.name.endsWith('.csv') || file.name.endsWith('.json')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target.result;
        setUploadedFileContent(text);
        if (file.name.endsWith('.csv')) {
          const lines = text.split(/\r?\n/).filter(line => line.trim());
          setRecordsCount(lines.length > 0 ? lines.length - 1 : 0);
        } else {
          setRecordsCount(100); // Preview estimate
        }
      };
      reader.readAsText(file);
    } else {
      setUploadedFileContent('Binary file selected (preview not available).');
      setRecordsCount('Unknown'); 
    }
  };

  const handleSampleDataActivate = () => {
    setUseSampleData(true);
    setRecordsCount(2840);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUsername('');
    setPassword('');
    setLoginError('');
    setLoginSuccessMsg('');
    setUserDisplayName('Analyst');
    setUploadedFile(null);
    setUploadedFileContent('');
    setFileUploadedToServer(false);
    setUseSampleData(false);
    setData(null);
    setShowPassword(false);
    document.documentElement.setAttribute('data-theme', 'dark');
  };

  const exportToCSV = () => {
    if (!data || !data.products) return;
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Product,Revenue,Sales,Status,Performance\n";
    data.products.forEach(p => {
      csvContent += `"${p.name}","${p.revenue}",${p.sales},"${p.statusText}",${p.performance}%\n`;
    });
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `DataVision_Export_${uploadedFile ? uploadedFile.name : 'Sample'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const channelOptions = ['All Channels', 'Organic', 'Paid Search', 'Social', 'Referral', 'Email'];
  const dateRangeOptions = ['Last 30 Days', 'Last 7 Days', 'Last 90 Days', 'This Year'];
  const regionOptions = ['All Regions', 'North America', 'Europe', 'Asia Pacific'];

  const showDashboard = useSampleData || uploadedFile;

  // Render Login Card Page if not Authenticated
  if (!isAuthenticated) {
    return (
      <div className="login-container">
        <div className="login-glow-top"></div>
        <div className="login-glow-bottom"></div>
        <div className="login-card">
          <div className="login-header">
            <div className="login-logo">D</div>
            <h2 className="login-title">DataVision Analytics</h2>
            <p className="login-subtitle">
              {isSignUpMode ? 'Create your analyst profile' : 'Sign in to access your data dashboard'}
            </p>
          </div>
          
          {loginSuccessMsg && <div className="login-success">{loginSuccessMsg}</div>}
          {loginError && <div className="login-error">{loginError}</div>}
          
          {isSignUpMode ? (
            <form className="login-form" onSubmit={async (e) => {
              e.preventDefault();
              const nameVal = signUpName.trim();
              const emailVal = username.trim().toLowerCase();
              const passVal = password.trim();
              const confirmVal = signUpConfirmPassword.trim();
              
              if (!nameVal) {
                setLoginError('Please enter your name.');
                return;
              }
              
              const isGmail = /^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(emailVal);
              if (!isGmail) {
                setLoginError('Please enter a valid Gmail address (ending in @gmail.com).');
                return;
              }
              
              if (passVal.length < 6) {
                setLoginError('Password must be at least 6 characters long.');
                return;
              }
              
              if (passVal !== confirmVal) {
                setLoginError('Passwords do not match.');
                return;
              }
              
              if (backendConnected) {
                try {
                  const res = await fetch(`${BACKEND_URL}/api/auth/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: nameVal, email: emailVal, password: passVal })
                  });
                  if (res.ok) {
                    setLoginSuccessMsg('Account registered successfully! Please login below.');
                    setLoginError('');
                    setIsSignUpMode(false);
                    setSignUpName('');
                    setSignUpConfirmPassword('');
                    setPassword('');
                  } else {
                    const err = await res.json();
                    setLoginError(err.detail || 'Registration failed.');
                  }
                } catch {
                  setLoginError('Failed communicating with registration server.');
                }
              } else {
                // localStorage fallback
                const existingUsers = JSON.parse(localStorage.getItem('datavision_users') || '[]');
                const userExists = existingUsers.some(u => u.email === emailVal);
                if (userExists) {
                  setLoginError('This Gmail address is already registered.');
                  return;
                }
                
                const newUsersList = [...existingUsers, { name: nameVal, email: emailVal, password: passVal }];
                localStorage.setItem('datavision_users', JSON.stringify(newUsersList));
                
                setLoginSuccessMsg('Account registered successfully (Offline)! Please login below.');
                setLoginError('');
                setIsSignUpMode(false);
                setSignUpName('');
                setSignUpConfirmPassword('');
                setPassword('');
              }
            }}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Jane Doe" 
                  value={signUpName}
                  onChange={(e) => setSignUpName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Gmail Address</label>
                <input 
                  type="email" 
                  className="form-input" 
                  placeholder="analyst@gmail.com" 
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <div className="password-input-wrapper">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    className="form-input" 
                    placeholder="At least 6 characters" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button 
                    type="button" 
                    className="password-toggle-btn"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? "👁️" : "👁️‍🗨️"}
                  </button>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Confirm Password</label>
                <div className="password-input-wrapper">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    className="form-input" 
                    placeholder="Re-enter password" 
                    value={signUpConfirmPassword}
                    onChange={(e) => setSignUpConfirmPassword(e.target.value)}
                    required
                  />
                  <button 
                    type="button" 
                    className="password-toggle-btn"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? "👁️" : "👁️‍🗨️"}
                  </button>
                </div>
              </div>

              <button type="submit" className="login-btn">Register Account</button>
              
              <div className="login-switch-mode">
                Already have an account? 
                <span onClick={() => {
                  setIsSignUpMode(false);
                  setLoginError('');
                  setLoginSuccessMsg('');
                  setShowPassword(false);
                }}>Sign In</span>
              </div>
            </form>
          ) : (
            <>
              <form className="login-form" onSubmit={async (e) => {
                e.preventDefault();
                const emailVal = username.trim().toLowerCase();
                const passVal = password.trim();
                
                if (backendConnected) {
                  try {
                    const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ email: emailVal, password: passVal })
                    });
                    if (res.ok) {
                      const user = await res.json();
                      setUserDisplayName(user.name);
                      setIsAuthenticated(true);
                      setLoginError('');
                      setLoginSuccessMsg('');
                    } else {
                      const err = await res.json();
                      setLoginError(err.detail || 'Invalid email or password.');
                    }
                  } catch {
                    setLoginError('Failed communicating with login server.');
                  }
                } else {
                  // localStorage fallback
                  const existingUsers = JSON.parse(localStorage.getItem('datavision_users') || '[]');
                  const matchedUser = existingUsers.find(u => u.email === emailVal && u.password === passVal);
                  
                  if (matchedUser) {
                    setUserDisplayName(matchedUser.name);
                    setIsAuthenticated(true);
                    setLoginError('');
                    setLoginSuccessMsg('');
                  } else {
                    setLoginError('Invalid Gmail address or password. Verify credentials.');
                  }
                }
              }}>
                <div className="form-group">
                  <label className="form-label">Gmail Address</label>
                  <input 
                    type="email" 
                    className="form-input" 
                    placeholder="Enter Gmail address (e.g., analyst@gmail.com)" 
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Password</label>
                  <div className="password-input-wrapper">
                    <input 
                      type={showPassword ? "text" : "password"} 
                      className="form-input" 
                      placeholder="Enter password" 
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button 
                      type="button" 
                      className="password-toggle-btn"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? "👁️" : "👁️‍🗨️"}
                    </button>
                  </div>
                </div>

                <button type="submit" className="login-btn">Sign In</button>
                
                <div className="login-switch-mode">
                  Don't have an account? 
                  <span onClick={() => {
                    setIsSignUpMode(true);
                    setLoginError('');
                    setLoginSuccessMsg('');
                    setShowPassword(false);
                  }}>Sign Up</span>
                </div>
              </form>

              <div className="login-demo-creds">
                💡 <strong>Analyst credentials:</strong><br />
                Gmail: <code>analyst@gmail.com</code><br />
                Password: <code>datavision</code>
                <button 
                  type="button" 
                  className="login-btn quick-login-btn" 
                  onClick={() => {
                    setUsername('analyst@gmail.com');
                    setPassword('datavision');
                    
                    // Pre-register user in LocalStorage if it was somehow cleared
                    const existingUsers = JSON.parse(localStorage.getItem('datavision_users') || '[]');
                    if (!existingUsers.some(u => u.email === 'analyst@gmail.com')) {
                      localStorage.setItem('datavision_users', JSON.stringify([
                        ...existingUsers,
                        { name: 'Analyst', email: 'analyst@gmail.com', password: 'datavision' }
                      ]));
                    }
                    
                    setUserDisplayName('Analyst');
                    setIsAuthenticated(true);
                    setLoginError('');
                    setLoginSuccessMsg('');
                  }}
                >
                  Quick Login
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  const renderDashboardView = () => {
    if (!data || !data.charts || !data.kpis) {
      return (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <div style={{ marginTop: 16 }}>Loading Dashboard...</div>
        </div>
      );
    }
    return (
      <>
        {/* KPI Grid */}
        <div className="kpi-grid" id="kpiGrid">
          {data.kpis.map((kpi, idx) => (
            <div className="kpi-card animate-in" key={kpi.label}>
              <div className="kpi-header">
                <div className="kpi-label">{kpi.label}</div>
                <div className="kpi-icon">{kpi.icon}</div>
              </div>
              <div className="kpi-value" id={`kpi-${idx}`}>
                <AnimatedCounter 
                  value={kpi.value} 
                  prefix={kpi.formatted.startsWith('$') ? '$' : ''}
                  suffix={kpi.formatted.endsWith('%') ? '%' : ''}
                />
              </div>
              <span className={`kpi-change ${kpi.changeDirection}`}>
                {kpi.changeDirection === 'up' ? '▲' : '▼'} {kpi.changePercent}%
              </span>
              <span className="kpi-sub">vs last period</span>
            </div>
          ))}
        </div>

        {/* Sparklines row */}
        <div className="sparkline-row" id="sparklineRow">
          {data.sparklines.map((s, idx) => (
            <div className="spark-card animate-in" key={s.label}>
              <div className="spark-info">
                <div className="spark-label">{s.label}</div>
                <div className="spark-value">{s.currentValue}</div>
              </div>
              <div className="spark-chart-container">
                <canvas 
                  ref={el => sparklineCanvasRefs.current[idx] = el}
                ></canvas>
              </div>
            </div>
          ))}
        </div>

        {/* Charts Grid */}
        <div className="chart-grid" id="chartGrid">
          <div className="chart-card animate-in">
            <div className="chart-header">
              <div>
                <div className="chart-title">Revenue & Profit Trends</div>
                <div className="chart-subtitle">Monthly performance over the past year</div>
              </div>
              <div className="chart-actions">
                <button 
                  className={`chart-tab ${revenueChartType === 'line' ? 'active' : ''}`}
                  onClick={() => setRevenueChartType('line')}
                >
                  Line
                </button>
                <button 
                  className={`chart-tab ${revenueChartType === 'bar' ? 'active' : ''}`}
                  onClick={() => setRevenueChartType('bar')}
                >
                  Bar
                </button>
              </div>
            </div>
            <div className="chart-container line-chart">
              <canvas ref={revenueCanvasRef}></canvas>
            </div>
          </div>

          <div className="chart-card animate-in">
            <div className="chart-header">
              <div>
                <div className="chart-title">Traffic Sources</div>
                <div className="chart-subtitle">Channel distribution</div>
              </div>
            </div>
            <div className="chart-container doughnut-chart">
              <canvas ref={trafficCanvasRef}></canvas>
            </div>
          </div>
        </div>

        {/* Equal Grid Charts */}
        <div className="chart-grid-equal" id="chartGridEqual">
          <div className="chart-card animate-in">
            <div className="chart-header">
              <div>
                <div className="chart-title">Conversions by Channel</div>
                <div className="chart-subtitle">Last 30 days performance</div>
              </div>
            </div>
            <div className="chart-container bar-chart">
              <canvas ref={channelCanvasRef}></canvas>
            </div>
          </div>

          <div className="chart-card animate-in">
            <div className="chart-header">
              <div>
                <div className="chart-title">Revenue by Region</div>
                <div className="chart-subtitle">Geographic breakdown</div>
              </div>
            </div>
            <div className="chart-container horizontal-bar">
              <canvas ref={regionCanvasRef}></canvas>
            </div>
          </div>
        </div>

        {/* Bottom products table and activities grid */}
        <div className="bottom-grid" id="bottomGrid">
          <div className="table-card animate-in">
            <div className="chart-header">
              <div>
                <div className="chart-title">Top Products</div>
                <div className="chart-subtitle">Best performing items this month</div>
              </div>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Revenue</th>
                  <th>Sales</th>
                  <th>Status</th>
                  <th>Performance</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map(p => (
                  <tr key={p.name}>
                    <td>
                      <div className="table-product">
                        <div className="product-icon" style={{ background: p.bgColor }}>{p.icon}</div>
                        <div>
                          <div className="product-name">{p.name}</div>
                          <div className="product-cat">{p.category}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{p.revenue}</td>
                    <td>{p.sales.toLocaleString()}</td>
                    <td>
                      <span className={`status-badge ${p.status || 'success'}`}>
                        {p.statusText}
                      </span>
                    </td>
                    <td>
                      <div className="progress-cell">
                        <div className="progress-bar-bg">
                          <div 
                            className="progress-bar-fill" 
                            style={{ 
                              width: `${p.performance}%`, 
                              background: p.performance > 80 ? '#34d399' : p.performance > 60 ? '#fbbf24' : '#f87171' 
                            }}
                          ></div>
                        </div>
                        <span 
                          className="progress-val" 
                          style={{ color: p.performance > 80 ? '#34d399' : p.performance > 60 ? '#fbbf24' : '#f87171' }}
                        >
                          {p.performance}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="activity-card animate-in">
            <div className="chart-header">
              <div>
                <div className="chart-title">Recent Activity</div>
                <div className="chart-subtitle">Latest updates</div>
              </div>
            </div>
            <div className="activity-list">
              {data.activities.map((a, idx) => (
                <div className="activity-item" key={idx}>
                  <div className="activity-dot-wrapper">
                    <div className="activity-dot" style={{ background: a.color }}></div>
                    {idx < data.activities.length - 1 && <div className="activity-line"></div>}
                  </div>
                  <div>
                    <div className="activity-text" dangerouslySetInnerHTML={{ __html: a.text }}></div>
                    <div className="activity-time">{a.time}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </>
    );
  };

  const renderAnalyticsView = () => {
    if (!data || !data.categoryBreakdown || !data.kpis) {
      return (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <div style={{ marginTop: 16 }}>Loading Analytics...</div>
        </div>
      );
    }
    return (
      <>
        {/* KPI Grid */}
        <div className="kpi-grid">
          {data.kpis.map((kpi) => (
            <div className="kpi-card animate-in" key={kpi.label}>
              <div className="kpi-header">
                <div className="kpi-label">{kpi.label}</div>
                <div className="kpi-icon">{kpi.icon}</div>
              </div>
              <div className="kpi-value">
                <AnimatedCounter 
                  value={kpi.value} 
                  prefix={kpi.formatted.startsWith('$') ? '$' : ''}
                  suffix={kpi.formatted.endsWith('%') ? '%' : ''}
                />
              </div>
              <span className={`kpi-change ${kpi.changeDirection}`}>
                {kpi.changeDirection === 'up' ? '▲' : '▼'} {kpi.changePercent}%
              </span>
              <span className="kpi-sub">vs last period</span>
            </div>
          ))}
        </div>

        {/* Charts Grid */}
        <div className="chart-grid">
          <div className="chart-card animate-in">
            <div className="chart-header">
              <div>
                <div className="chart-title">Financial Trends</div>
                <div className="chart-subtitle">Revenue, profit, and expenses aggregated monthly</div>
              </div>
            </div>
            <div className="chart-container line-chart">
              <canvas ref={analyticsTrendsCanvasRef}></canvas>
            </div>
          </div>

          <div className="chart-card animate-in">
            <div className="chart-header">
              <div>
                <div className="chart-title">Product Category Revenue Share</div>
                <div className="chart-subtitle">Breakdown of revenue across product categories</div>
              </div>
            </div>
            <div className="chart-container doughnut-chart">
              <canvas ref={analyticsCategoryCanvasRef}></canvas>
            </div>
          </div>
        </div>

        {/* Profit Margin Trends */}
        <div className="chart-card animate-in chart-card-margin">
          <div className="chart-header">
            <div>
              <div className="chart-title">Net Profit Margin (%) Trend</div>
              <div className="chart-subtitle">Profit margin efficiency percentage over months</div>
            </div>
          </div>
          <div className="chart-container line-chart">
            <canvas ref={analyticsMarginsCanvasRef}></canvas>
          </div>
        </div>
      </>
    );
  };

  const renderCustomersView = () => {
    if (!data || !data.customers || !data.segmentCounts) {
      return (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <div style={{ marginTop: 16 }}>Loading Customers...</div>
        </div>
      );
    }
    const filteredCustomers = (data.customers || []).filter(c => {
      const matchesSearch = c.name.toLowerCase().includes(customerSearch.toLowerCase()) || 
                            c.email.toLowerCase().includes(customerSearch.toLowerCase()) || 
                            c.id.toLowerCase().includes(customerSearch.toLowerCase());
      const matchesSegment = customerSegmentFilter === 'All' || c.segment === customerSegmentFilter;
      return matchesSearch && matchesSegment;
    });

    const segmentColors = {
      Champions: '#34d399',
      Loyal: '#4f7df9',
      New: '#22d3ee',
      "At Risk": '#fbbf24',
      Hibernating: '#f87171'
    };

    return (
      <>
        {/* KPI Grid */}
        <div className="kpi-grid">
          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Average Customer LTV</div>
              <div className="kpi-icon">💰</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.averageLTV} prefix="$" />
            </div>
            <span className="kpi-change up">▲ 9.2%</span>
            <span className="kpi-sub">vs last month</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Champions Segment</div>
              <div className="kpi-icon">🏆</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.segmentCounts.Champions || 0} />
            </div>
            <span className="kpi-change up">▲ 4.5%</span>
            <span className="kpi-sub">vs last period</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">At Risk Customers</div>
              <div className="kpi-icon">⚠️</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.segmentCounts["At Risk"] || 0} />
            </div>
            <span className="kpi-change down">▼ 2.1%</span>
            <span className="kpi-sub">retention score</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Total Analyzed Profiles</div>
              <div className="kpi-icon">👥</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={(data.customers || []).length} />
            </div>
            <span className="kpi-change up">▲ 8.3%</span>
            <span className="kpi-sub">active in system</span>
          </div>
        </div>

        {/* Customer Segments distribution & profiles list */}
        <div className="chart-grid customer-layout-grid">
          {/* Segment Distribution Progress Card */}
          <div className="chart-card animate-in h-fit">
            <div className="chart-header">
              <div>
                <div className="chart-title">Customer Segmentation</div>
                <div className="chart-subtitle">Breakdown of customer types</div>
              </div>
            </div>
            <div className="segment-dist-list">
              {Object.entries(data.segmentCounts).map(([seg, count]) => {
                const total = (data.customers || []).length || 1;
                const percentage = Math.round((count / total) * 100);
                const color = segmentColors[seg] || 'var(--accent-blue)';
                return (
                  <div key={seg}>
                    <div className="segment-row-header">
                      <span className="segment-row-name">{seg}</span>
                      <span className="segment-row-stats">{count} ({percentage}%)</span>
                    </div>
                    <div className="segment-bar-bg">
                      <div className="segment-bar-fill" style={{ background: color, width: `${percentage}%` }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Customers Interactive Table */}
          <div className="table-card animate-in grid-col-1">
            <div className="chart-header chart-header-wrap">
              <div>
                <div className="chart-title">Customer Database Profiles</div>
                <div className="chart-subtitle">LTV ranking and last active dates</div>
              </div>
              <div className="filter-inputs-group">
                <input
                  type="text"
                  placeholder="Search name, email, ID..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="table-filter-input"
                />
                <select
                  value={customerSegmentFilter}
                  onChange={(e) => setCustomerSegmentFilter(e.target.value)}
                  className="table-filter-select"
                >
                  <option value="All">All Segments</option>
                  <option value="Champions">Champions</option>
                  <option value="Loyal">Loyal</option>
                  <option value="New">New</option>
                  <option value="At Risk">At Risk</option>
                  <option value="Hibernating">Hibernating</option>
                </select>
              </div>
            </div>

            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Region</th>
                    <th>Orders</th>
                    <th>Total Spend</th>
                    <th>Segment</th>
                    <th>Last Active</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="table-empty-cell">
                        No customer profiles match the filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map(c => (
                      <tr key={c.id}>
                        <td>
                          <div>
                            <div className="customer-name-bold">{c.name}</div>
                            <div className="customer-subtext">{c.email} • {c.id}</div>
                          </div>
                        </td>
                        <td>{c.region}</td>
                        <td>{c.totalOrders}</td>
                        <td className="td-amount">${c.totalSpend.toLocaleString()}</td>
                        <td>
                          <span 
                            className={`status-badge badge-segment-${c.segment.toLowerCase().replace(' ', '-')}`}
                          >
                            {c.segment}
                          </span>
                        </td>
                        <td>{c.lastActive}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </>
    );
  };

  const renderOrdersView = () => {
    if (!data || !data.orders || !data.statusCounts) {
      return (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <div style={{ marginTop: 16 }}>Loading Orders...</div>
        </div>
      );
    }
    const filteredOrders = (data.orders || []).filter(o => {
      const matchesSearch = o.id.toLowerCase().includes(orderSearch.toLowerCase()) || 
                            o.customerName.toLowerCase().includes(orderSearch.toLowerCase()) || 
                            o.channel.toLowerCase().includes(orderSearch.toLowerCase());
      const matchesStatus = orderStatusFilter === 'All' || o.statusText === orderStatusFilter;
      return matchesSearch && matchesStatus;
    });

    return (
      <>
        {/* KPI Grid */}
        <div className="kpi-grid">
          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Total Transactions Value</div>
              <div className="kpi-icon">💰</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.totalOrderRevenue} prefix="$" />
            </div>
            <span className="kpi-change up">▲ 11.4%</span>
            <span className="kpi-sub">cumulative value</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Delivered Orders</div>
              <div className="kpi-icon">🚚</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.statusCounts.Delivered || 0} />
            </div>
            <span className="kpi-change up kpi-change-secure">100% Secure</span>
            <span className="kpi-sub">shipped successfully</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Orders Processing</div>
              <div className="kpi-icon">⏳</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.statusCounts.Processing || 0} />
            </div>
            <span className="kpi-change warning">In Progress</span>
            <span className="kpi-sub">queue loading</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Total Order Invoices</div>
              <div className="kpi-icon">🛒</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={(data.orders || []).length} />
            </div>
            <span className="kpi-change up">▲ 14%</span>
            <span className="kpi-sub">overall transactions</span>
          </div>
        </div>

        {/* Orders Table list */}
        <div className="table-card animate-in grid-col-span-full table-card-full">
          <div className="chart-header chart-header-wrap">
            <div>
              <div className="chart-title">Transaction & Order Log</div>
              <div className="chart-subtitle">Live status of processed customer carts</div>
            </div>
            <div className="filter-inputs-group">
              <input
                type="text"
                placeholder="Search ID, Customer, Channel..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                className="table-filter-input"
              />
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="table-filter-select"
              >
                <option value="All">All Statuses</option>
                <option value="Delivered">Delivered</option>
                <option value="Processing">Processing</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Date</th>
                  <th>Customer Name</th>
                  <th>Region</th>
                  <th>Channel</th>
                  <th>Units</th>
                  <th>Revenue</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="table-empty-cell">
                      No transaction records match the criteria.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map(o => (
                    <tr key={o.id}>
                      <td style={{ fontWeight: 600, color: 'var(--accent-blue-light)' }}>{o.id}</td>
                      <td>{o.date}</td>
                      <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{o.customerName}</td>
                      <td>{o.region}</td>
                      <td>{o.channel}</td>
                      <td>{o.itemsCount}</td>
                      <td className="td-amount">${o.revenue.toLocaleString()}</td>
                      <td>
                        <span className={`status-badge ${o.status || 'success'}`}>
                          {o.statusText}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  };

  const renderProductsView = () => {
    if (!data || !data.products) {
      return (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <div style={{ marginTop: 16 }}>Loading Products...</div>
        </div>
      );
    }
    const sortedProducts = [...data.products].sort((a, b) => {
      const aRev = parseFloat(a.revenue.replace(/[$,]/g, '')) || 0;
      const bRev = parseFloat(b.revenue.replace(/[$,]/g, '')) || 0;
      return bRev - aRev;
    });

    const totalProducts = data.products.length;
    const bestSeller = data.products.reduce((max, p) => p.sales > max.sales ? p : max, data.products[0]);
    const topRevenue = sortedProducts[0];
    const avgPerformance = Math.round(data.products.reduce((sum, p) => sum + p.performance, 0) / totalProducts);

    return (
      <>
        {/* KPI Grid */}
        <div className="kpi-grid">
          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Active SKUs</div>
              <div className="kpi-icon">📦</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={totalProducts} />
            </div>
            <span className="kpi-change up">▲ Healthy</span>
            <span className="kpi-sub">catalog inventory</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Best Seller (Qty)</div>
              <div className="kpi-icon">🔥</div>
            </div>
            <div className="kpi-text-value">
              {bestSeller ? bestSeller.name : 'N/A'}
            </div>
            <span className="kpi-change up">{bestSeller ? bestSeller.sales.toLocaleString() : 0} units</span>
            <span className="kpi-sub">total units sold</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Leader (Revenue)</div>
              <div className="kpi-icon">🏆</div>
            </div>
            <div className="kpi-text-value">
              {topRevenue ? topRevenue.name : 'N/A'}
            </div>
            <span className="kpi-change up">{topRevenue ? topRevenue.revenue : '$0'}</span>
            <span className="kpi-sub">revenue share lead</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Average Performance</div>
              <div className="kpi-icon">⚡</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={avgPerformance} suffix="%" />
            </div>
            <span className="kpi-change up">▲ Strong</span>
            <span className="kpi-sub">satisfaction score</span>
          </div>
        </div>

        {/* Detailed Product Card Grid & Chart */}
        <div className="chart-grid product-layout-grid">
          {/* Card Grid */}
          <div className="product-card-grid">
            {data.products.map(p => {
              const performanceColor = p.performance > 80 ? 'var(--accent-green)' : p.performance > 60 ? 'var(--accent-yellow)' : 'var(--accent-red)';
              return (
                <div 
                  key={p.name} 
                  className="chart-card animate-in product-grid-card"
                >
                  <div className="product-card-header">
                    <div className="product-card-icon" style={{ background: p.bgColor }}>
                      {p.icon}
                    </div>
                    <div>
                      <h4 className="product-card-title">{p.name}</h4>
                      <p className="product-card-category">{p.category}</p>
                    </div>
                    <span 
                      className={`status-badge ${p.status || 'success'} product-card-status`}
                    >
                      {p.statusText}
                    </span>
                  </div>

                  <div className="product-card-details">
                    <div>
                      <div className="product-detail-label">Revenue</div>
                      <span className="product-detail-value">{p.revenue}</span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="product-detail-label">Sales Count</div>
                      <span className="product-detail-value" style={{ fontWeight: 600 }}>{p.sales.toLocaleString()}</span>
                    </div>
                  </div>

                  <div>
                    <div className="product-progress-header">
                      <span style={{ color: 'var(--text-secondary)' }}>Satisfaction Score</span>
                      <span className="product-progress-value" style={{ color: performanceColor }}>{p.performance}%</span>
                    </div>
                    <div className="product-progress-bar-bg">
                      <div className="product-progress-bar-fill" style={{ background: performanceColor, width: `${p.performance}%` }}></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Product Qty Chart */}
          <div className="chart-card animate-in product-chart-card">
            <div className="chart-header">
              <div>
                <div className="chart-title">Sales Volume Comparison</div>
                <div className="chart-subtitle">Units sold per active product line</div>
              </div>
            </div>
            <div className="chart-container product-chart-container">
              <canvas ref={productsChartCanvasRef}></canvas>
            </div>
          </div>
        </div>
      </>
    );
  };

  // ==========================================
  // INSIGHTS VIEW RENDERING
  // ==========================================
  const renderCampaignsView = () => {
    if (!data || !data.campaigns || !data.impressionsTrend) {
      return (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <div style={{ marginTop: 16 }}>Loading Campaigns...</div>
        </div>
      );
    }
    return (
      <>
        {/* KPI Grid */}
        <div className="kpi-grid">
          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Total Spend</div>
              <div className="kpi-icon">💰</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.totalSpend} prefix="$" />
            </div>
            <span className="kpi-change up">▲ 14.2%</span>
            <span className="kpi-sub">vs last period</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Total Conversions</div>
              <div className="kpi-icon">🎯</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.totalConversions} />
            </div>
            <span className="kpi-change up">▲ 8.3%</span>
            <span className="kpi-sub">vs last period</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Average Campaign ROI</div>
              <div className="kpi-icon">⚡</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.avgROI} suffix="%" />
            </div>
            <span className="kpi-change up">▲ Strong</span>
            <span className="kpi-sub">overall yield</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Impressions</div>
              <div className="kpi-icon">👁️</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.campaigns.reduce((sum, c) => sum + c.impressions, 0)} />
            </div>
            <span className="kpi-change up">▲ 12.1%</span>
            <span className="kpi-sub">ad views</span>
          </div>
        </div>

        {/* Charts Row */}
        <div className="chart-grid">
          <div className="chart-card animate-in">
            <div className="chart-header">
              <div>
                <div className="chart-title">Campaign ROI comparison</div>
                <div className="chart-subtitle">Yield rates (%) across active & completed marketing pushes</div>
              </div>
            </div>
            <div className="chart-container line-chart">
              <canvas ref={campaignsRoiCanvasRef}></canvas>
            </div>
          </div>

          <div className="chart-card animate-in">
            <div className="chart-header">
              <div>
                <div className="chart-title">Performance Trend</div>
                <div className="chart-subtitle">Impressions, clicks, and conversions trend lines</div>
              </div>
            </div>
            <div className="chart-container line-chart">
              <canvas ref={campaignsTrendCanvasRef}></canvas>
            </div>
          </div>
        </div>

        {/* Campaigns Table */}
        <div className="table-card animate-in grid-col-span-full table-card-full">
          <div className="chart-header">
            <div>
              <div className="chart-title">Marketing Campaigns Log</div>
              <div className="chart-subtitle">Live analytics for search, social, and email campaign lines</div>
            </div>
            <button className="btn-primary" style={{ margin: 0, padding: '8px 16px', fontSize: '13px' }} onClick={() => setIsCampaignModalOpen(true)}>
              🚀 Launch Campaign
            </button>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Campaign ID</th>
                  <th>Name</th>
                  <th>Channel</th>
                  <th>Region</th>
                  <th>Impressions</th>
                  <th>Clicks</th>
                  <th>Conversions</th>
                  <th>Spend</th>
                  <th>ROI</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.campaigns.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="table-empty-cell">No campaigns match filters.</td>
                  </tr>
                ) : (
                  data.campaigns.map(c => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 600, color: 'var(--accent-blue-light)' }}>{c.id}</td>
                      <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{c.name}</td>
                      <td>{c.channel}</td>
                      <td>{c.region}</td>
                      <td>{c.impressions.toLocaleString()}</td>
                      <td>{c.clicks.toLocaleString()}</td>
                      <td>{c.conversions.toLocaleString()}</td>
                      <td className="td-amount">${c.spend.toLocaleString()}</td>
                      <td style={{ color: c.roi > 150 ? 'var(--accent-green)' : 'var(--text-primary)', fontWeight: 600 }}>{c.roi}%</td>
                      <td>
                        <span className={`status-badge ${c.status === 'Active' ? 'success' : c.status === 'Completed' ? 'warning' : 'danger'}`}>
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  };

  const renderABTestingView = () => {
    if (!data || !data.tests) {
      return (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <div style={{ marginTop: 16 }}>Loading A/B Testing...</div>
        </div>
      );
    }
    const selectedTest = data.tests.find(t => t.id === selectedTestId) || data.tests[0];
    
    // Calculate conversions rates
    const rateA = selectedTest ? ((selectedTest.variantA_conversions / (selectedTest.variantA_visitors || 1)) * 100).toFixed(2) : '0.00';
    const rateB = selectedTest ? ((selectedTest.variantB_conversions / (selectedTest.variantB_visitors || 1)) * 100).toFixed(2) : '0.00';
    const improvement = selectedTest ? (((parseFloat(rateB) - parseFloat(rateA)) / (parseFloat(rateA) || 1)) * 100).toFixed(1) : '0.0';

    return (
      <>
        {/* KPI Grid */}
        <div className="kpi-grid">
          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Active Experiments</div>
              <div className="kpi-icon">🔬</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.activeTestsCount} />
            </div>
            <span className="kpi-change up">▲ Running</span>
            <span className="kpi-sub">live user segments</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Significance Rate</div>
              <div className="kpi-icon">🎯</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.significanceRate} suffix="%" />
            </div>
            <span className="kpi-change up">▲ 95% Confidence</span>
            <span className="kpi-sub">p-value threshold</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Total Visitors Analyzed</div>
              <div className="kpi-icon">👥</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.tests.reduce((sum, t) => sum + t.variantA_visitors + t.variantB_visitors, 0)} />
            </div>
            <span className="kpi-change up">▲ 14%</span>
            <span className="kpi-sub">traffic distribution</span>
          </div>

          <div className="kpi-card animate-in">
            <div className="kpi-header">
              <div className="kpi-label">Completed Tests</div>
              <div className="kpi-icon">📋</div>
            </div>
            <div className="kpi-value">
              <AnimatedCounter value={data.tests.filter(t => t.status === 'Completed').length} />
            </div>
            <span className="kpi-change up">Ready</span>
            <span className="kpi-sub">in archive database</span>
          </div>
        </div>

        {/* Experiment split view */}
        <div className="chart-grid customer-layout-grid">
          {/* Left panel: List of experiments */}
          <div className="chart-card animate-in h-fit" style={{ minHeight: 'auto' }}>
            <div className="chart-header">
              <div>
                <div className="chart-title">Experiments Directory</div>
                <div className="chart-subtitle">Select an experiment to view results</div>
              </div>
              <button className="export-btn" style={{ margin: 0, padding: '6px 12px', fontSize: '12px' }} onClick={() => setIsABTestModalOpen(true)}>
                🧪 New Test
              </button>
            </div>
            <div className="segment-dist-list">
              {data.tests.map(t => {
                const isSelected = t.id === selectedTestId;
                return (
                  <div 
                    key={t.id} 
                    className={`nav-item ${isSelected ? 'active' : ''}`}
                    style={{ margin: 0, padding: '12px 14px', borderRadius: '10px' }}
                    onClick={() => setSelectedTestId(t.id)}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '13px', color: isSelected ? 'var(--accent-blue-light)' : 'var(--text-primary)' }}>{t.name}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                        ID: {t.id} • Started: {t.startDate}
                      </div>
                    </div>
                    <span 
                      className={`status-badge ${t.status === 'Active' ? 'success' : 'warning'}`} 
                      style={{ fontSize: '9px', padding: '2px 6px', marginLeft: 'auto' }}
                    >
                      {t.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right panel: Details cards & visual chart */}
          {selectedTest && (
            <div className="table-card animate-in grid-col-1" style={{ minHeight: '380px' }}>
              <div className="chart-header chart-header-wrap">
                <div>
                  <div className="chart-title" style={{ fontSize: '16px' }}>{selectedTest.name}</div>
                  <div className="chart-subtitle">Split details and statistical significance analysis</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <button className="export-btn" style={{ margin: 0, padding: '6px 12px', fontSize: '12px' }} onClick={() => {
                    setUpdateTestConversionsA(selectedTest.variantA_conversions);
                    setUpdateTestVisitorsA(selectedTest.variantA_visitors);
                    setUpdateTestConversionsB(selectedTest.variantB_conversions);
                    setUpdateTestVisitorsB(selectedTest.variantB_visitors);
                    setIsABUpdateModalOpen(true);
                  }}>
                    ⚙️ Update Stats
                  </button>
                  {selectedTest.significant ? (
                    <span className="status-badge success" style={{ padding: '6px 12px', fontSize: '11px' }}>
                      🎉 Statistically Significant (p = {selectedTest.pValue})
                    </span>
                  ) : (
                    <span className="status-badge danger" style={{ padding: '6px 12px', fontSize: '11px' }}>
                      ⚠️ Not Statistically Significant (p = {selectedTest.pValue})
                    </span>
                  )}
                </div>
              </div>

              {/* Control vs Challenger Split Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                <div style={{ background: 'var(--bg-hover)', borderRadius: '10px', padding: '16px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Variant A (Control)</div>
                  <div style={{ fontSize: '26px', fontWeight: 800, margin: '8px 0', color: 'var(--accent-blue-light)' }}>{rateA}%</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <strong>{selectedTest.variantA_conversions.toLocaleString()}</strong> conversions out of <strong>{selectedTest.variantA_visitors.toLocaleString()}</strong> visitors
                  </div>
                </div>
                <div style={{ background: 'var(--bg-hover)', borderRadius: '10px', padding: '16px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Variant B (Challenger)</div>
                  <div style={{ fontSize: '26px', fontWeight: 800, margin: '8px 0', color: 'var(--accent-green)' }}>{rateB}%</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <strong>{selectedTest.variantB_conversions.toLocaleString()}</strong> conversions out of <strong>{selectedTest.variantB_visitors.toLocaleString()}</strong> visitors
                  </div>
                </div>
              </div>

              {/* Statistical details */}
              <div style={{ background: 'rgba(18, 16, 32, 0.4)', borderRadius: '10px', border: '1px solid var(--border)', padding: '16px', marginBottom: '20px', fontSize: '13px' }}>
                📊 Conversions Rate Lift: <strong style={{ color: parseFloat(improvement) >= 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}>{parseFloat(improvement) >= 0 ? '+' : ''}{improvement}%</strong>.
                {selectedTest.significant ? (
                  <span> Variant B outperformed Variant A with a p-value of {selectedTest.pValue}, representing high statistical confidence (exceeding 95%). We recommend promoting Variant B to production.</span>
                ) : (
                  <span> The results indicate that there is insufficient statistical confidence (p-value = {selectedTest.pValue} is greater than 0.05) to claim Variant B's performance is superior. We recommend running the test longer.</span>
                )}
              </div>

              {/* Split Conversion Rate comparison Chart */}
              <div style={{ height: '220px', position: 'relative' }}>
                <canvas ref={abTestComparisonCanvasRef}></canvas>
              </div>
            </div>
          )}
        </div>
      </>
    );
  };

  const renderReportsView = () => {
    if (!data || !data.reports) {
      return (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <div style={{ marginTop: 16 }}>Loading Reports...</div>
        </div>
      );
    }
    const handleGenerateReportSubmit = async (e) => {
      e.preventDefault();
      setGeneratingReport(true);
      
      const payload = { name: reportName, format: reportFormat };
      
      // Simulate compiling delay
      setTimeout(async () => {
        if (backendConnected) {
          try {
            const res = await fetch(`${BACKEND_URL}/api/reports/generate`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            if (res.ok) {
              const json = await res.json();
              setData(json);
              showToast(`Report "${reportName}" created successfully!`);
            }
          } catch (err) {
            console.error(err);
          }
        } else {
          const result = localGenerateReport(reportName, reportFormat);
          setData(result);
          showToast(`Report "${reportName}" created successfully! (Offline Mode)`);
        }
        
        setGeneratingReport(false);
      }, 1500);
    };

    return (
      <div className="chart-grid customer-layout-grid" style={{ gridTemplateColumns: '1fr 2fr' }}>
        {/* Generate Report Builder form */}
        <div className="chart-card animate-in h-fit" style={{ minHeight: 'auto' }}>
          <div className="chart-header">
            <div>
              <div className="chart-title">Report Builder</div>
              <div className="chart-subtitle">Compile detailed analytics tables</div>
            </div>
          </div>
          <form className="login-form" onSubmit={handleGenerateReportSubmit}>
            <div className="form-group">
              <label className="form-label">Report Name</label>
              <input 
                type="text" 
                className="form-input" 
                value={reportName}
                onChange={(e) => setReportName(e.target.value)}
                required 
              />
            </div>
            <div className="form-group">
              <label className="form-label">Export Format</label>
              <select 
                className="form-input"
                style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                value={reportFormat}
                onChange={(e) => setReportFormat(e.target.value)}
              >
                <option value="pdf">Adobe PDF (.pdf)</option>
                <option value="csv">Comma Separated Values (.csv)</option>
                <option value="xlsx">Microsoft Excel (.xlsx)</option>
              </select>
            </div>
            <button type="submit" className="login-btn" disabled={generatingReport}>
              {generatingReport ? (
                <span>⚙️ Compiling Datasets...</span>
              ) : (
                <span>📋 Generate Report</span>
              )}
            </button>
          </form>
        </div>

        {/* Generated Reports log */}
        <div className="table-card animate-in grid-col-1">
          <div className="chart-header">
            <div>
              <div className="chart-title">Generated Reports Archive</div>
              <div className="chart-subtitle">Downloadable analytical print sheets</div>
            </div>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Report ID</th>
                  <th>Name</th>
                  <th>Format</th>
                  <th>Generated Date</th>
                  <th>Size</th>
                  <th>Status</th>
                  <th>Download</th>
                </tr>
              </thead>
              <tbody>
                {data.reports && data.reports.map(r => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 600, color: 'var(--accent-purple)' }}>{r.id}</td>
                    <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{r.name}</td>
                    <td>
                      <span className="status-badge" style={{ 
                        background: r.format === 'pdf' ? 'rgba(248, 113, 113, 0.15)' : r.format === 'csv' ? 'rgba(52, 211, 153, 0.15)' : 'rgba(79, 125, 249, 0.15)',
                        color: r.format === 'pdf' ? '#f87171' : r.format === 'csv' ? '#34d399' : '#6b93ff',
                        textTransform: 'uppercase',
                        fontSize: '10px'
                      }}>
                        {r.format}
                      </span>
                    </td>
                    <td>{r.date}</td>
                    <td>{r.size}</td>
                    <td>
                      <span className="status-badge success">
                        {r.status}
                      </span>
                    </td>
                    <td>
                      <button 
                        className="export-btn" 
                        style={{ padding: '4px 8px', fontSize: '11px', margin: 0 }}
                        onClick={() => {
                          if (backendConnected) {
                            window.open(`${BACKEND_URL}/api/reports/${r.id}/download`, '_blank');
                            showToast(`Downloading report: ${r.name}...`);
                          } else {
                            // Local CSV download simulation
                            const csvContent = "data:text/csv;charset=utf-8,Date,Revenue,Profit,Expenses,Channel,Region,Product,Category,Sales\n2025-01-01,150.0,50.0,100.0,Direct,North America,Analytics Pro Suite,Software,1";
                            const encodedUri = encodeURI(csvContent);
                            const link = document.createElement("a");
                            link.setAttribute("href", encodedUri);
                            link.setAttribute("download", `${r.name.replace(/ /g, '_')}_${r.id}.csv`);
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                            showToast(`Downloading report (offline): ${r.name}...`);
                          }
                        }}
                      >
                        📥 Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // ==========================================
  // SETTINGS VIEW RENDERING
  // ==========================================
  const renderPreferencesView = () => {
    if (!data || data.apiKey === undefined) {
      return (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <div style={{ marginTop: 16 }}>Loading Preferences...</div>
        </div>
      );
    }
    const handlePreferencesSubmit = async (e) => {
      e.preventDefault();
      
      const payload = {
        email: username,
        theme: data.theme || 'dark',
        emailNotifications: data.emailNotifications || false,
        autoRefresh: Number(data.autoRefresh) || 30,
        priorityMetric: data.priorityMetric || 'Revenue',
        apiKey: data.apiKey || ''
      };

      if (backendConnected) {
        try {
          const res = await fetch(`${BACKEND_URL}/api/preferences`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            const json = await res.json();
            setData(json);
            showToast("Preferences saved to server!");
          }
        } catch (err) {
          console.error(err);
        }
      } else {
        localSavePreferences(username, payload);
        setData(payload);
        showToast("Preferences saved locally!");
      }
    };

    const handlePasswordChangeSubmit = async (e) => {
      e.preventDefault();
      if (!oldPassword || !newPassword || !confirmPassword) {
        setPasswordMsg({ text: 'All fields are required.', type: 'error' });
        return;
      }
      if (newPassword.length < 6) {
        setPasswordMsg({ text: 'Password must be at least 6 characters.', type: 'error' });
        return;
      }
      if (newPassword !== confirmPassword) {
        setPasswordMsg({ text: 'Passwords do not match.', type: 'error' });
        return;
      }

      if (backendConnected) {
        try {
          const res = await fetch(`${BACKEND_URL}/api/auth/change-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: username, oldPassword, newPassword })
          });
          if (res.ok) {
            setPasswordMsg({ text: 'Password updated successfully on backend!', type: 'success' });
            setOldPassword('');
            setNewPassword('');
            setConfirmPassword('');
          } else {
            const errJson = await res.json();
            setPasswordMsg({ text: errJson.detail || 'Failed updating password.', type: 'error' });
          }
        } catch {
          setPasswordMsg({ text: 'Failed connecting to auth server.', type: 'error' });
        }
      } else {
        // Local Password update
        const users = JSON.parse(localStorage.getItem('datavision_users') || '[]');
        const userIdx = users.findIndex(u => u.email === username);
        if (userIdx !== -1) {
          if (users[userIdx].password !== oldPassword) {
            setPasswordMsg({ text: 'Incorrect current password.', type: 'error' });
            return;
          }
          users[userIdx].password = newPassword;
          localStorage.setItem('datavision_users', JSON.stringify(users));
          setPasswordMsg({ text: 'Password updated successfully in LocalStorage!', type: 'success' });
          setOldPassword('');
          setNewPassword('');
          setConfirmPassword('');
        }
      }
    };

    const regenerateApiKey = () => {
      const newKey = "dv_live_" + [...Array(24)].map(() => Math.floor(Math.random() * 16).toString(16)).join('');
      setData(prev => ({ ...prev, apiKey: newKey }));
      showToast("API Key regenerated. Save preferences to persist.");
    };

    return (
      <div className="chart-grid-equal">
        {/* Settings Form */}
        <div className="chart-card animate-in" style={{ height: 'auto', minHeight: 'auto' }}>
          <div className="chart-header">
            <div>
              <div className="chart-title">System Settings</div>
              <div className="chart-subtitle">Adjust system parameters and styles</div>
            </div>
          </div>
          <form className="login-form" onSubmit={handlePreferencesSubmit}>
            <div className="form-group">
              <label className="form-label">Theme Choice</label>
              <select 
                className="form-input" 
                value={data.theme || 'dark'}
                style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                onChange={(e) => setData(prev => ({ ...prev, theme: e.target.value }))}
              >
                <option value="dark">DataVision Obsidian (Dark)</option>
                <option value="light">Classic Clean (Light)</option>
                <option value="cyberpunk">Cyberpunk Neon (Neon Pink/Aqua)</option>
              </select>
            </div>
            
            <div className="form-group">
              <label className="form-label">Metric Priority</label>
              <select 
                className="form-input" 
                value={data.priorityMetric || 'Revenue'}
                style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                onChange={(e) => setData(prev => ({ ...prev, priorityMetric: e.target.value }))}
              >
                <option value="Revenue">Total Revenue</option>
                <option value="Active Users">Active Users Count</option>
                <option value="Conversion Rate">Conversion Rate (%)</option>
                <option value="Avg Order Value">Average Order Value</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Auto-Refresh Rates</label>
              <select 
                className="form-input" 
                value={data.autoRefresh || 30}
                style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                onChange={(e) => setData(prev => ({ ...prev, autoRefresh: Number(e.target.value) }))}
              >
                <option value={0}>Disabled</option>
                <option value={10}>Every 10 Seconds</option>
                <option value={30}>Every 30 Seconds</option>
                <option value={60}>Every 60 Seconds</option>
              </select>
            </div>

            <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '10px' }}>
              <input 
                type="checkbox" 
                id="emailNotifications"
                checked={data.emailNotifications || false}
                onChange={(e) => setData(prev => ({ ...prev, emailNotifications: e.target.checked }))}
                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
              />
              <label htmlFor="emailNotifications" className="form-label" style={{ cursor: 'pointer', margin: 0, textTransform: 'none' }}>
                Send daily system email alerts summaries
              </label>
            </div>

            {/* Developer Key Access */}
            <div className="form-group" style={{ borderTop: '1px solid var(--border)', paddingTop: '16px', marginTop: '8px' }}>
              <label className="form-label">Developer Access API Key</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input 
                  type="text" 
                  className="form-input" 
                  style={{ flex: 1, fontFamily: 'monospace', fontSize: '12px' }} 
                  value={data.apiKey || ''} 
                  readOnly 
                />
                <button type="button" className="export-btn" style={{ margin: 0 }} onClick={regenerateApiKey}>
                  🔄 Key
                </button>
              </div>
            </div>

            <button type="submit" className="login-btn" style={{ marginTop: '16px' }}>
              💾 Save Settings
            </button>
          </form>
        </div>

        {/* Change Password Form */}
        <div className="chart-card animate-in" style={{ height: 'auto', minHeight: 'auto' }}>
          <div className="chart-header">
            <div>
              <div className="chart-title">Account Security</div>
              <div className="chart-subtitle">Modify profile login password credentials</div>
            </div>
          </div>
          {passwordMsg.text && (
            <div className={passwordMsg.type === 'error' ? 'login-error' : 'login-success'}>
              {passwordMsg.text}
            </div>
          )}
          <form className="login-form" onSubmit={handlePasswordChangeSubmit}>
            <div className="form-group">
              <label className="form-label">Current Password</label>
              <input 
                type="password" 
                className="form-input" 
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="••••••••" 
                required 
              />
            </div>
            <div className="form-group">
              <label className="form-label">New Password</label>
              <input 
                type="password" 
                className="form-input" 
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters" 
                required 
              />
            </div>
            <div className="form-group">
              <label className="form-label">Confirm New Password</label>
              <input 
                type="password" 
                className="form-input" 
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password" 
                required 
              />
            </div>
            <button type="submit" className="login-btn" style={{ marginTop: '16px' }}>
              🔑 Change Password
            </button>
          </form>
        </div>
      </div>
    );
  };

  const renderIntegrationsView = () => {
    if (!data || !data.integrations) {
      return (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <div style={{ marginTop: 16 }}>Loading Integrations...</div>
        </div>
      );
    }
    const handleToggleIntegration = async (id) => {
      if (backendConnected) {
        try {
          const res = await fetch(`${BACKEND_URL}/api/integrations/${id}/toggle`, { method: 'POST' });
          if (res.ok) {
            const json = await res.json();
            setData(json);
            showToast(`Integration status modified.`);
          }
        } catch (err) { console.error(err); }
      } else {
        const result = localToggleIntegration(id);
        setData(result);
        showToast(`Integration status modified offline.`);
      }
    };

    const handleSalesforceSync = async () => {
      setSyncingSalesforce(true);
      
      // Simulate sync delay
      setTimeout(async () => {
        if (backendConnected) {
          try {
            const res = await fetch(`${BACKEND_URL}/api/integrations/salesforce/sync?email=${encodeURIComponent(username)}`, { method: 'POST' });
            if (res.ok) {
              const json = await res.json();
              setData(json);
              showToast("Salesforce CRM sync complete! Imported active records.");
            }
          } catch (err) { console.error(err); }
        } else {
          const result = localSyncSalesforce();
          setData(result);
          showToast("Salesforce CRM sync complete offline!");
        }
        setSyncingSalesforce(false);
      }, 2000);
    };

    return (
      <>
        {syncingSalesforce && (
          <div className="loading-container" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 17, 23, 0.9)', zIndex: 1000, flexDirection: 'column' }}>
            <div className="animate-pulse" style={{ fontSize: '18px', color: 'var(--accent-blue-light)', fontWeight: 600 }}>
              🔄 Ingesting CRM datasets from Salesforce Cloud...
            </div>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '8px' }}>
              Building contacts mapping tables & parsing campaign statistics
            </div>
          </div>
        )}

        {/* Integrations Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
          {data.integrations && data.integrations.map(item => {
            const isConnected = item.status === 'connected';
            return (
              <div 
                key={item.id} 
                className="chart-card animate-in" 
                style={{ minHeight: 'auto', gap: '16px', padding: '24px' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px' }}>
                    {item.icon}
                  </div>
                  <div>
                    <h4 style={{ color: 'var(--text-primary)', fontSize: '15px', fontWeight: 600 }}>{item.name}</h4>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{item.category}</span>
                  </div>
                  <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ 
                      width: '8px', 
                      height: '8px', 
                      borderRadius: '50%', 
                      background: isConnected ? 'var(--accent-green)' : 'var(--text-muted)',
                      boxShadow: isConnected ? '0 0 10px var(--accent-green)' : 'none'
                    }}></div>
                    <span style={{ 
                      fontSize: '11px', 
                      fontWeight: 600, 
                      color: isConnected ? 'var(--accent-green)' : 'var(--text-muted)',
                      textTransform: 'uppercase'
                    }}>
                      {item.status}
                    </span>
                  </div>
                </div>

                <div style={{ borderTop: '1px solid rgba(42, 46, 63, 0.2)', paddingTop: '14px', display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <span>Last Synchronized:</span>
                  <strong style={{ color: 'var(--text-primary)' }}>{item.lastSynced}</strong>
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                  <button 
                    className="export-btn"
                    style={{ flex: 1, margin: 0, justifyContent: 'center', borderColor: isConnected ? 'var(--accent-red)' : 'var(--border)' }}
                    onClick={() => handleToggleIntegration(item.id)}
                  >
                    {isConnected ? '🔌 Disconnect' : '🔗 Connect Link'}
                  </button>
                  {item.id === 'salesforce' && isConnected && (
                    <button 
                      className="btn-primary"
                      style={{ flex: 1.2, margin: 0, padding: '8px 14px', fontSize: '12px', boxShadow: 'none' }}
                      onClick={handleSalesforceSync}
                    >
                      🔄 Salesforce Sync
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </>
    );
  };

  const handleCreateCampaignSubmit = async (e) => {
    e.preventDefault();
    if (!newCampaignName.trim()) return;
    setCreatingCampaign(true);
    const payload = {
      name: newCampaignName,
      channel: newCampaignChannel,
      region: newCampaignRegion,
      budget: Number(newCampaignBudget) || 0,
      status: newCampaignStatus
    };
    if (backendConnected) {
      try {
        const res = await fetch(`${BACKEND_URL}/api/campaigns`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const json = await res.json();
          setData(json);
          showToast(`Campaign "${newCampaignName}" launched!`);
          setIsCampaignModalOpen(false);
          setNewCampaignName('');
        }
      } catch (err) {
        console.error(err);
        showToast("Failed to launch campaign", "error");
      }
    } else {
      // local offline fallback
      const activeRecords = uploadedFileContent ? parseCSVRecords(uploadedFileContent) : generateLocalMockRecords();
      const result = localGetCampaignsData(activeRecords, channel, region);
      const localNew = {
        id: `CAMP-${Math.floor(Math.random() * 9000) + 1007}`,
        name: newCampaignName,
        channel: newCampaignChannel,
        region: newCampaignRegion,
        status: newCampaignStatus,
        impressions: newCampaignStatus === 'Draft' ? 0 : Math.round(newCampaignBudget * 20),
        clicks: newCampaignStatus === 'Draft' ? 0 : Math.round(newCampaignBudget * 0.8),
        conversions: newCampaignStatus === 'Draft' ? 0 : Math.round(newCampaignBudget * 0.1),
        spend: newCampaignStatus === 'Draft' ? 0.0 : newCampaignBudget,
        roi: newCampaignStatus === 'Draft' ? 0.0 : 150.0
      };
      result.campaigns.push(localNew);
      result.totalSpend += localNew.spend;
      result.totalConversions += localNew.conversions;
      setData(result);
      showToast(`Campaign "${newCampaignName}" created offline!`);
      setIsCampaignModalOpen(false);
      setNewCampaignName('');
    }
    setCreatingCampaign(false);
  };

  const handleCreateABTestSubmit = async (e) => {
    e.preventDefault();
    if (!newTestName.trim()) return;
    setCreatingTest(true);
    const payload = { name: newTestName };
    if (backendConnected) {
      try {
        const res = await fetch(`${BACKEND_URL}/api/abtesting`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const json = await res.json();
          setData(json);
          if (json.tests && json.tests.length > 0) {
            setSelectedTestId(json.tests[json.tests.length - 1].id);
          }
          showToast(`Experiment "${newTestName}" added!`);
          setIsABTestModalOpen(false);
          setNewTestName('');
        }
      } catch (err) {
        console.error(err);
        showToast("Failed to create experiment", "error");
      }
    } else {
      // offline fallback
      const result = { ...data };
      const localNew = {
        id: `AB-${Math.floor(Math.random() * 900) + 105}`,
        name: newTestName,
        status: "Active",
        variantA_conversions: 0,
        variantA_visitors: 0,
        variantB_conversions: 0,
        variantB_visitors: 0,
        pValue: 1.0,
        significant: false,
        startDate: new Date().toISOString().split('T')[0]
      };
      result.tests.push(localNew);
      result.activeTestsCount += 1;
      setData(result);
      setSelectedTestId(localNew.id);
      showToast(`Experiment "${newTestName}" created offline!`);
      setIsABTestModalOpen(false);
      setNewTestName('');
    }
    setCreatingTest(false);
  };

  const handleUpdateABTestSubmit = async (e) => {
    e.preventDefault();
    setUpdatingTest(true);
    const payload = {
      variantA_conversions: Number(updateTestConversionsA),
      variantA_visitors: Number(updateTestVisitorsA),
      variantB_conversions: Number(updateTestConversionsB),
      variantB_visitors: Number(updateTestVisitorsB)
    };
    if (backendConnected) {
      try {
        const res = await fetch(`${BACKEND_URL}/api/abtesting/${selectedTestId}/update`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const json = await res.json();
          setData(json);
          showToast("Experiment metrics updated successfully!");
          setIsABUpdateModalOpen(false);
        }
      } catch (err) {
        console.error(err);
        showToast("Failed to update stats", "error");
      }
    } else {
      // local z-test calculator approximation
      const result = { ...data };
      const idx = result.tests.findIndex(t => t.id === selectedTestId);
      if (idx !== -1) {
        const cA = Number(updateTestConversionsA);
        const vA = Number(updateTestVisitorsA);
        const cB = Number(updateTestConversionsB);
        const vB = Number(updateTestVisitorsB);
        
        let pVal = 1.0;
        let sig = false;
        if (vA > 0 && vB > 0) {
          const pa = cA / vA;
          const pb = cB / vB;
          const pooled = (cA + cB) / (vA + vB);
          if (pooled > 0 && pooled < 1) {
            const se = Math.sqrt(pooled * (1 - pooled) * (1 / vA + 1 / vB));
            const z = (pb - pa) / (se || 1);
            const absZ = Math.abs(z);
            const t = 1.0 / (1.0 + 0.2316419 * absZ);
            const prob = 0.39894228 * Math.exp(-0.5 * z * z) * t * (
              0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))
            );
            pVal = 2 * prob;
            if (pVal > 1) pVal = 1.0;
            sig = pVal < 0.05;
          }
        }
        result.tests[idx] = {
          ...result.tests[idx],
          variantA_conversions: cA,
          variantA_visitors: vA,
          variantB_conversions: cB,
          variantB_visitors: vB,
          pValue: Number(pVal.toFixed(4)),
          significant: sig
        };
        const totalTests = result.tests.length;
        const sigs = result.tests.filter(t => t.significant).length;
        result.significanceRate = Number(((sigs / totalTests) * 100).toFixed(1));
        
        setData(result);
        showToast("Experiment metrics updated offline!");
        setIsABUpdateModalOpen(false);
      }
    }
    setUpdatingTest(false);
  };

  const renderComingSoonView = () => {
    return (
      <div className="empty-view-container">
        <span className="empty-view-icon">⚙️</span>
        <h2>{activeNav.charAt(0).toUpperCase() + activeNav.slice(1)} view is under active development.</h2>
        <p className="empty-view-subtext">Python integrations for this view will load soon.</p>
        <button className="filter-chip active empty-view-button" onClick={() => setActiveNav('dashboard')}>
          Back to Overview Dashboard
        </button>
      </div>
    );
  };

  return (
    <>
      {/* Sidebar Component */}
      <Sidebar 
        activeNav={activeNav} 
        setActiveNav={(nav) => setActiveNav(nav)} 
        onLogout={handleLogout}
        userEmail={username}
        userName={userDisplayName}
      />

      {/* Main Content Area */}
      {!showDashboard ? (
        /* Welcome CSV Upload Card Page */
        <main className="main-content">
          <header className="topbar">
            <div className="topbar-left">
              <div>
                <div className="page-title">Analytics Dashboard</div>
                <div className="breadcrumb">Home / <span>Get Started</span></div>
              </div>
            </div>
          </header>

          <div className="welcome-container">
            <div className="upload-card">
              <div className="upload-icon">🐍</div>
              <h2 className="upload-title">Welcome to DataVision</h2>
              <p className="upload-subtitle">
                Upload your transaction or sales CSV data file to begin. 
                Our Python-powered engine will parse, aggregate, and visualize your metrics dynamically.
              </p>
              
              <div 
                className={`dropzone ${dragOver ? 'dragover' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const file = e.dataTransfer.files[0];
                  if (file && (file.name.endsWith('.csv') || file.name.endsWith('.xlsx') || file.name.endsWith('.json') || file.name.endsWith('.parquet'))) {
                    handleFileChange(file);
                  }
                }}
                onClick={() => document.getElementById('csvFileInput').click()}
              >
                <div className="dropzone-text">
                  Drag & drop your <strong>data file (CSV, Excel, JSON, Parquet)</strong> here, or <strong>browse files</strong>
                </div>
                <input 
                  type="file" 
                  id="csvFileInput" 
                  accept=".csv,.xlsx,.json,.parquet" 
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (file) {
                      handleFileChange(file);
                    }
                  }}
                />
              </div>

              <div className="column-specs">
                <strong>💡 Auto-mapped Columns (Case-Insensitive):</strong><br />
                Revenue, Profit, Expenses, Channel, Region, Product, Sales, and Date.
              </div>

              <div className="welcome-actions">
                <button className="btn-primary" onClick={() => document.getElementById('csvFileInput').click()}>
                  Browse File
                </button>
                <button className="btn-secondary" onClick={handleSampleDataActivate}>
                  Explore Sample Data
                </button>
              </div>
            </div>
          </div>
        </main>
      ) : (
        /* Render Active Dashboard Grid */
        <main className="main-content">
          <header className="topbar">
            <div className="topbar-left">
              <div>
                <div className="page-title">{activeNav.charAt(0).toUpperCase() + activeNav.slice(1)}</div>
                <div className="breadcrumb">Home / <span>{activeNav}</span></div>
              </div>
            </div>
            <div className="topbar-right">
              <div className="search-bar">
                <span>🔍</span>
                <input type="text" placeholder="Search metrics, reports..." />
              </div>
              <div className="icon-btn">
                🔔
                <div className="notification-dot"></div>
              </div>
              <div className="icon-btn">📅</div>
            </div>
          </header>

          {/* Filter Bar */}
          <div className="filter-bar">
            {channelOptions.map(opt => (
              <button
                key={opt}
                className={`filter-chip ${channel === opt ? 'active' : ''}`}
                onClick={() => setChannel(opt)}
              >
                {opt}
              </button>
            ))}
            <div className="filter-divider"></div>
            <select
              className="filter-chip"
              id="dateRange"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
            >
              {dateRangeOptions.map(opt => <option key={opt}>{opt}</option>)}
            </select>
            <select
              className="filter-chip"
              id="regionFilter"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
            >
              {regionOptions.map(opt => <option key={opt}>{opt}</option>)}
            </select>

            <select
              className="filter-chip"
              id="productStatusFilter"
              value={productStatus}
              onChange={(e) => setProductStatus(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active / Beta</option>
              <option value="Draft">Draft / Review</option>
            </select>
            
            <div className="filter-divider"></div>
            {uploadedFile ? (
              <div className="source-badge">
                📂 {uploadedFile.name}
                <button 
                  className="source-reset-btn" 
                  onClick={async () => {
                    if (backendConnected) {
                      try {
                        await fetch(`${BACKEND_URL}/api/upload/reset`, { method: 'POST' });
                      } catch (e) { console.error(e); }
                    }
                    setUploadedFile(null);
                    setUploadedFileContent('');
                    setFileUploadedToServer(false);
                    setData(null);
                  }}
                  title="Remove file"
                >
                  ✕
                </button>
              </div>
            ) : (
              <div className="source-badge sample">
                📊 Sample Data
                <button 
                  className="source-reset-btn" 
                  onClick={() => {
                    setUseSampleData(false);
                    setData(null);
                  }}
                  title="Upload CSV"
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          {/* Dashboard Main Grid Area */}
          <div className="dashboard-content">
            {/* Analyst Metadata Summary Bar */}
            <div className="meta-summary-bar">
              <div className="meta-summary-item">
                📊 Active Source: <strong>{uploadedFile ? uploadedFile.name : 'System Sample Data'}</strong>
              </div>
              <div className="meta-summary-item">
                📈 Columns: <strong>8 Mapped</strong>
              </div>
              <div className="meta-summary-item">
                📋 Total Records: <strong>{recordsCount.toLocaleString()} rows</strong>
              </div>
              <div className="meta-summary-item">
                🛡️ Health Score: <span className="meta-badge healthy">100% Valid</span>
              </div>
              <div className="export-btn-group">
                <button className="export-btn" onClick={exportToCSV} title="Export dashboard metrics to CSV">
                  📥 Export CSV
                </button>
                <button className="export-btn" onClick={() => window.print()} title="Print full layout report">
                  🖨️ Print Report
                </button>
              </div>
            </div>

            {loading || !data ? (
              <div className="loading-container">
                <div className="animate-pulse">Analyzing sales datasets...</div>
              </div>
            ) : (
              <>
                {activeNav === 'dashboard' && renderDashboardView()}
                {activeNav === 'analytics' && renderAnalyticsView()}
                {activeNav === 'customers' && renderCustomersView()}
                {activeNav === 'orders' && renderOrdersView()}
                {activeNav === 'products' && renderProductsView()}
                {activeNav === 'campaigns' && renderCampaignsView()}
                {activeNav === 'abtesting' && renderABTestingView()}
                {activeNav === 'reports' && renderReportsView()}
                {activeNav === 'preferences' && renderPreferencesView()}
                {activeNav === 'integrations' && renderIntegrationsView()}
                {!['dashboard', 'analytics', 'customers', 'orders', 'products', 'campaigns', 'abtesting', 'reports', 'preferences', 'integrations'].includes(activeNav) && renderComingSoonView()}
              </>
            )}
          </div>
        </main>
      )}

      {/* API Toast Notifications */}
      {toast.message && (
        <div className="api-toast">
          <span>{toast.type === 'error' ? '❌' : '✨'}</span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Python Code Viewer FAB & Drawer */}
      <div className="code-panel">
        <button 
          className="code-toggle" 
          id="codeToggle" 
          title="View Python Source"
          onClick={() => setIsDrawerOpen(!isDrawerOpen)}
        >
          🐍
        </button>
        <div className={`code-drawer ${isDrawerOpen ? 'open' : ''}`} id="codeDrawer">
          <div className="code-drawer-header">
            <h3>🐍 Python Source Code</h3>
            <div className="code-drawer-tabs">
              <button 
                className={`code-drawer-tab ${activeDrawerTab === 'models' ? 'active' : ''}`}
                onClick={() => setActiveDrawerTab('models')}
              >
                models.py
              </button>
              <button 
                className={`code-drawer-tab ${activeDrawerTab === 'services' ? 'active' : ''}`}
                onClick={() => setActiveDrawerTab('services')}
              >
                services.py
              </button>
              <button 
                className={`code-drawer-tab ${activeDrawerTab === 'database' ? 'active' : ''}`}
                onClick={() => setActiveDrawerTab('database')}
              >
                database.py
              </button>
              <button 
                className={`code-drawer-tab ${activeDrawerTab === 'main' ? 'active' : ''}`}
                onClick={() => setActiveDrawerTab('main')}
              >
                main.py
              </button>
            </div>
          </div>
          <div className="code-drawer-body">
            <pre 
              className="code-block active"
              dangerouslySetInnerHTML={{ __html: highlightPython(codeFiles[activeDrawerTab]) || 'Loading script...' }}
            ></pre>
          </div>
        </div>
      </div>

      {/* Modals styling and overlay */}
      {isCampaignModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsCampaignModalOpen(false)}>
          <div className="modal-content-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-section">
              <h3>🚀 Launch New Campaign</h3>
              <button className="close-modal-btn" onClick={() => setIsCampaignModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleCreateCampaignSubmit} className="login-form">
              <div className="form-group">
                <label className="form-label">Campaign Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={newCampaignName} 
                  onChange={(e) => setNewCampaignName(e.target.value)} 
                  placeholder="e.g. Summer Special Offer" 
                  required 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Marketing Channel</label>
                <select 
                  className="form-input"
                  style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                  value={newCampaignChannel} 
                  onChange={(e) => setNewCampaignChannel(e.target.value)}
                >
                  <option value="Email">Email</option>
                  <option value="Paid Ads">Paid Ads</option>
                  <option value="Organic Search">Organic Search</option>
                  <option value="Social Media">Social Media</option>
                  <option value="Referral">Referral</option>
                  <option value="Direct">Direct</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Region</label>
                <select 
                  className="form-input"
                  style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                  value={newCampaignRegion} 
                  onChange={(e) => setNewCampaignRegion(e.target.value)}
                >
                  <option value="North America">North America</option>
                  <option value="Europe">Europe</option>
                  <option value="Asia Pacific">Asia Pacific</option>
                  <option value="Latin America">Latin America</option>
                  <option value="All Regions">All Regions</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Budget ($)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  value={newCampaignBudget} 
                  onChange={(e) => setNewCampaignBudget(e.target.value)} 
                  min="0" 
                  required 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select 
                  className="form-input"
                  style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                  value={newCampaignStatus} 
                  onChange={(e) => setNewCampaignStatus(e.target.value)}
                >
                  <option value="Active">Active</option>
                  <option value="Completed">Completed</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>
              <button type="submit" className="login-btn" disabled={creatingCampaign}>
                {creatingCampaign ? 'Launching...' : '🚀 Launch Campaign'}
              </button>
            </form>
          </div>
        </div>
      )}

      {isABTestModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsABTestModalOpen(false)}>
          <div className="modal-content-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-section">
              <h3>🧪 Create A/B Test Experiment</h3>
              <button className="close-modal-btn" onClick={() => setIsABTestModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleCreateABTestSubmit} className="login-form">
              <div className="form-group">
                <label className="form-label">Experiment Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={newTestName} 
                  onChange={(e) => setNewTestName(e.target.value)} 
                  placeholder="e.g. New CTA Button Color" 
                  required 
                />
              </div>
              <button type="submit" className="login-btn" disabled={creatingTest}>
                {creatingTest ? 'Creating...' : '🧪 Start Experiment'}
              </button>
            </form>
          </div>
        </div>
      )}

      {isABUpdateModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsABUpdateModalOpen(false)}>
          <div className="modal-content-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-section">
              <h3>⚙️ Update Experiment Stats</h3>
              <button className="close-modal-btn" onClick={() => setIsABUpdateModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleUpdateABTestSubmit} className="login-form">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div>
                  <h4 style={{ fontSize: '12px', textTransform: 'uppercase', color: 'var(--accent-blue-light)', marginBottom: '8px' }}>Variant A (Control)</h4>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '11px' }}>Visitors</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      value={updateTestVisitorsA} 
                      onChange={(e) => setUpdateTestVisitorsA(e.target.value)} 
                      min="0" 
                      required 
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '11px' }}>Conversions</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      value={updateTestConversionsA} 
                      onChange={(e) => setUpdateTestConversionsA(e.target.value)} 
                      min="0" 
                      required 
                    />
                  </div>
                </div>
                <div>
                  <h4 style={{ fontSize: '12px', textTransform: 'uppercase', color: 'var(--accent-green)', marginBottom: '8px' }}>Variant B (Challenger)</h4>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '11px' }}>Visitors</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      value={updateTestVisitorsB} 
                      onChange={(e) => setUpdateTestVisitorsB(e.target.value)} 
                      min="0" 
                      required 
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '11px' }}>Conversions</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      value={updateTestConversionsB} 
                      onChange={(e) => setUpdateTestConversionsB(e.target.value)} 
                      min="0" 
                      required 
                    />
                  </div>
                </div>
              </div>
              <button type="submit" className="login-btn" disabled={updatingTest}>
                {updatingTest ? 'Updating...' : '💾 Save Metrics'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
