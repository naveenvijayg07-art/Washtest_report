import React, { useEffect, useState } from 'react';
import { loginUser } from './api';

// ===== LOGIN SCREEN (Enhanced modern UI, authenticates via payrollempno) =====

export default function Login({
  onLoginSuccess,
}: {
  onLoginSuccess: (user: { userId: number; empName: string }) => void;
}) {
  const [payrollEmpNo, setPayrollEmpNo] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'AKR Industries - Wash & Lab Test Login';
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!payrollEmpNo.trim()) {
      window.alert('Payroll Emp No is required.');
      return;
    }
    setLoading(true);
    try {
      const user = await loginUser(payrollEmpNo.trim(), password);
      onLoginSuccess({ userId: user.userId, empName: user.empName });
    } catch (err: any) {
      window.alert(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'linear-gradient(135deg, #ecfdf5 0%, #f1f5f9 55%, #e2e8f0 100%)',
      }}
    >
      <div
        style={{
          backgroundColor: '#199a3d',
          color: '#ffffff',
          padding: '10px 20px',
          fontFamily: 'Times New Roman, serif',
          fontWeight: 'bold',
          fontSize: 26,
          boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
        }}
      >
        AKR Industries Pvt Ltd
      </div>

      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <form
          onSubmit={handleSubmit}
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 12,
            width: 380,
            maxWidth: '100%',
            padding: '28px 28px 24px',
            boxShadow: '0 12px 30px rgba(15, 23, 42, 0.1)',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: 22 }}>
            <div
              style={{
                display: 'inline-block',
                backgroundColor: '#dcfce7',
                color: '#15803d',
                fontWeight: 700,
                fontSize: 12,
                padding: '4px 12px',
                borderRadius: 999,
                marginBottom: 8,
                letterSpacing: 0.5,
              }}
            >
              WASH &amp; LAB TEST PORTAL
            </div>
            <h2 style={{ margin: 0, fontSize: 21, color: '#0f172a' }}>Welcome to ERP</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#64748b' }}>
              
            </p>
          </div>

          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#334155', marginBottom: 5 }}>
             User Id
            </label>
            <input
              type="text"
              placeholder="Enter Payroll Emp No"
              value={payrollEmpNo}
              onChange={(e) => setPayrollEmpNo(e.target.value)}
              autoFocus
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '9px 11px',
                borderRadius: 6,
                border: '1px solid #cbd5e1',
                fontSize: 13.5,
              }}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#334155', marginBottom: 5 }}>
              Password
            </label>
            <input
              type="password"
              placeholder="Enter Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '9px 11px',
                borderRadius: 6,
                border: '1px solid #cbd5e1',
                fontSize: 13.5,
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '10px 14px',
              backgroundColor: '#199a3d',
              color: '#ffffff',
              border: 'none',
              borderRadius: 6,
              fontSize: 14,
              fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? 'Signing in...' : 'Log In'}
          </button>
        </form>
      </div>
    </div>
  );
}
