import { useEffect, useState } from 'react';
import WashTestEntry from './WashTestEntry';
import WashTestMain from './WashTestMain';
import WashTestReport from './WashTestReport';
import WashTestDashboard from './WashTestDashboard';
import LabTestReport from './LabTestReport';
import LabStockTransfer from './LabStockTransfer';
import LabDeliveryTracker from './LabDeliveryTracker';
import Login from './Login';
import { APP_BASE } from './api';

function getQueryParam(name: string): string {
  const params = new URLSearchParams(window.location.search);
  for (const [k, v] of params.entries()) {
    if (k.toLowerCase() === name.toLowerCase()) return v;
  }
  return '';
}

function formatYmd(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export default function App() {
  const rawPath = window.location.pathname.toLowerCase();
  const baseLower = APP_BASE.toLowerCase();
  const path = baseLower && rawPath.startsWith(baseLower) ? rawPath.slice(baseLower.length) || '/' : rawPath;
  const isReport = path.includes('washtestreport.aspx') || path === '/report';

  const [alertQueue, setAlertQueue] = useState<string[]>([]);

  // Replace native browser alert() with a clean in-app popup modal
  useEffect(() => {
    const origAlert = window.alert;
    window.alert = (msg?: any) => {
      setAlertQueue((prev) => [...prev, String(msg ?? '')]);
    };
    return () => {
      window.alert = origAlert;
    };
  }, []);

  function getPopupTextColor(msg: string): string {
    const lower = msg.toLowerCase();
    if (
      lower.includes('saved') ||
      lower.includes('approved') ||
      lower.includes('deleted') ||
      lower.includes('success')
    ) {
      return '#15803d'; // Green for success
    }
    if (
      lower.includes('required') ||
      lower.includes('select ') ||
      lower.includes('blank') ||
      lower.includes('browse') ||
      lower.includes('clear all error') ||
      lower.includes('enter quantity') ||
      lower.includes('enter valid')
    ) {
      return '#1e293b'; // Normal black for required-field prompts
    }
    return '#b91c1c'; // Red for errors
  }

  const popupModal =
    alertQueue.length > 0 ? (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.45)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: 16,
        }}
      >
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: 10,
            width: 360,
            maxWidth: '100%',
            boxShadow: '0 16px 36px rgba(15, 23, 42, 0.25)',
            overflow: 'hidden',
            border: '1px solid #e2e8f0',
          }}
        >
          <div
            style={{
              padding: '20px 18px 14px',
              fontSize: 13.5,
              fontWeight: 500,
              color: getPopupTextColor(alertQueue[0]),
              lineHeight: 1.5,
            }}
          >
            {alertQueue[0]}
          </div>
          <div style={{ padding: '0 18px 14px', textAlign: 'right' }}>
            <button
              type="button"
              autoFocus
              onClick={() => setAlertQueue((prev) => prev.slice(1))}
              style={{
                backgroundColor: '#199a3d',
                color: '#ffffff',
                border: 'none',
                borderRadius: 6,
                padding: '7px 20px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              OK
            </button>
          </div>
        </div>
      </div>
    ) : null;

  const [sessionUser, setSessionUser] = useState<{ userId: number; empName: string } | null>(() => {
    const queryUid = Number(getQueryParam('Userid')) || 0;
    if (queryUid > 0) {
      return { userId: queryUid, empName: getQueryParam('EmpName') || '' };
    }
    const saved = sessionStorage.getItem('erp_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  // Printable report opens in a clean tab without sidebar
  if (isReport) {
    if (getQueryParam('Type').toLowerCase() === 'lab') {
      return <LabTestReport reportNo={getQueryParam('ReportNo')} />;
    }
    return <WashTestReport reportNo={getQueryParam('ReportNo')} />;
  }

  // Require login when not signed in
  if (!sessionUser || !sessionUser.userId) {
    return (
      <>
        {popupModal}
        <Login
          onLoginSuccess={(user) => {
            sessionStorage.setItem('erp_user', JSON.stringify(user));
            setSessionUser(user);
          }}
        />
      </>
    );
  }

  const userId = sessionUser.userId;

  const today = new Date();
  const dashStart = new Date(today);
  dashStart.setDate(dashStart.getDate() - 14);
  const dashSDate = getQueryParam('sDate') || formatYmd(dashStart);
  const dashEDate = getQueryParam('eDate') || formatYmd(today);

  const initialType: 'Wash Test' | 'Lab Test' =
    getQueryParam('Type').toLowerCase() === 'lab' ? 'Lab Test' : 'Wash Test';

  let content = (
    <WashTestMain
      userId={userId}
      initialSDate={getQueryParam('sDate')}
      initialUnitId={getQueryParam('UnitID')}
      initialType={initialType}
      initialProcessId={getQueryParam('ProcessId')}
      initialBuyerId={getQueryParam('BuyerId')}
    />
  );

  if (path.includes('washtestreportentry') || path === '/entry') {
    content = <WashTestEntry userId={userId} />;
  } else if (path.includes('washtestdashboard') || path === '/dashboard') {
    content = (
      <WashTestDashboard
        userId={userId}
        sDate={dashSDate}
        eDate={dashEDate}
        initialType={initialType}
      />
    );
  } else if (path === '/prod-to-lab') {
    content = <LabStockTransfer userId={userId} mode="prod-to-lab" />;
  } else if (path === '/lab-inward') {
    content = <LabStockTransfer userId={userId} mode="lab-inward" />;
  } else if (path === '/lab-to-prod') {
    content = <LabStockTransfer userId={userId} mode="lab-to-prod" />;
  } else if (path === '/prod-inward') {
    content = <LabStockTransfer userId={userId} mode="prod-inward" />;
  } else if (path === '/tracker') {
    content = <LabDeliveryTracker />;
  }

  const linkStyle: React.CSSProperties = {
    display: 'block',
    padding: '8px 10px',
    borderBottom: '1px solid #e0e0e0',
    color: '#0055aa',
    textDecoration: 'none',
    fontSize: 13,
    fontFamily: 'Verdana, sans-serif',
  };

  return (
    <>
      {popupModal}
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top ERP Header */}
      <div
        style={{
          backgroundColor: '#199a3d',
          color: '#ffffff',
          padding: '8px 14px',
          fontFamily: 'Times New Roman, serif',
          fontWeight: 'bold',
          fontSize: 28,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span>AKR Industries Pvt Ltd</span>
        <span style={{ fontFamily: 'Verdana, sans-serif', fontSize: 12, fontWeight: 'normal' }}>
          {sessionUser.empName ? `${sessionUser.empName} (ID: ${userId})` : `User ID: ${userId}`}
        </span>
      </div>

      {/* Sidebar + Main Content */}
      <div style={{ display: 'flex', flex: 1 }}>
        <div
          style={{
            width: 210,
            backgroundColor: '#ffffff',
            borderRight: '1px solid #cccccc',
            flexShrink: 0,
          }}
        >
          <a href={`${APP_BASE}/WashTestReportMain.aspx?Userid=${userId}`} style={linkStyle}>
            Wash Test Main
          </a>
          <a href={`${APP_BASE}/WashTestReportEntry.aspx?Userid=${userId}`} style={linkStyle}>
            New Wash Test Entry
          </a>
          <a
            href={`${APP_BASE}/WashTestDashBoard.aspx?Userid=${userId}&sDate=${dashSDate}&eDate=${dashEDate}`}
            style={linkStyle}
          >
            Wash Test Dash Board
          </a>
          <a href={`${APP_BASE}/prod-to-lab?Userid=${userId}`} style={linkStyle}>
            Prod → Lab Delivery
          </a>
          <a href={`${APP_BASE}/lab-inward?Userid=${userId}`} style={linkStyle}>
            Lab Inward
          </a>
          <a href={`${APP_BASE}/lab-to-prod?Userid=${userId}`} style={linkStyle}>
            Lab → Prod Delivery
          </a>
          <a href={`${APP_BASE}/prod-inward?Userid=${userId}`} style={linkStyle}>
            Prod Inward
          </a>
          <a href={`${APP_BASE}/tracker?Userid=${userId}`} style={linkStyle}>
            Lab Delivery Tracker
          </a>
          <a
            href="#logout"
            onClick={(e) => {
              e.preventDefault();
              sessionStorage.removeItem('erp_user');
              window.location.href = `${APP_BASE}/`;
            }}
            style={{ ...linkStyle, color: '#b91c1c' }}
          >
            Logout
          </a>
        </div>

        <div style={{ flex: 1, padding: 10, minWidth: 0, overflowX: 'auto' }}>{content}</div>
      </div>
    </div>
    </>
  );
}
