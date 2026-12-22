import React from 'react';

export default function Sidebar({ activeNav, setActiveNav, onLogout, userEmail = 'analyst@gmail.com', userName = '' }) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊', section: 'Main' },
    { id: 'analytics', label: 'Analytics', icon: '📈', section: 'Main' },
    { id: 'customers', label: 'Customers', icon: '👥', section: 'Main' },
    { id: 'orders', label: 'Orders', icon: '🛒', section: 'Main' },
    { id: 'products', label: 'Products', icon: '📦', section: 'Main' },
    { id: 'campaigns', label: 'Campaigns', icon: '🎯', section: 'Insights' },
    { id: 'abtesting', label: 'A/B Testing', icon: '🔬', section: 'Insights' },
    { id: 'reports', label: 'Reports', icon: '📋', section: 'Insights' },
    { id: 'preferences', label: 'Preferences', icon: '⚙️', section: 'Settings' },
    { id: 'integrations', label: 'Integrations', icon: '🔗', section: 'Settings' },
  ];

  // Group items by section
  const sections = ['Main', 'Insights', 'Settings'];

  // Extract username part from email
  const usernamePart = userEmail.split('@')[0];
  const displayName = userName || (usernamePart.charAt(0).toUpperCase() + usernamePart.slice(1));
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">D</div>
        <div>
          <div className="sidebar-title">DataVision</div>
          <div className="sidebar-subtitle">Analytics Pro</div>
          <div className="python-badge">🐍 PYTHON POWERED</div>
        </div>
      </div>
      <nav className="sidebar-nav">
        {sections.map((section) => (
          <React.Fragment key={section}>
            <div className="nav-section-label">{section}</div>
            {navItems
              .filter((item) => item.section === section)
              .map((item) => (
                <div
                  key={item.id}
                  className={`nav-item ${activeNav === item.id ? 'active' : ''}`}
                  onClick={() => setActiveNav(item.id)}
                >
                  <span className="nav-icon">{item.icon}</span> {item.label}
                </div>
              ))}
          </React.Fragment>
        ))}
      </nav>
      <div className="sidebar-footer">
        <div className="user-profile" onClick={onLogout} title="Click to Sign Out">
          <div className="user-avatar">{initials}</div>
          <div>
            <div className="user-name">{displayName}</div>
            <div className="user-role">{userEmail}</div>
          </div>
          <span className="logout-badge">🚪</span>
        </div>
      </div>
    </aside>
  );
}
