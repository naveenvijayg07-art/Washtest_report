import { useEffect, useState } from 'react';
import { APP_BASE, DashboardData, fetchDashboard, fetchLabDashboard } from './api';

// ===== DASHBOARD SCREEN (From VB: WashTestDashBoard.aspx / .aspx.vb + Lab Test Dashboard) =====

export default function WashTestDashboard({
  userId,
  sDate,
  eDate,
  initialType = 'Wash Test',
}: {
  userId: number;
  sDate: string;
  eDate: string;
  initialType?: 'Wash Test' | 'Lab Test';
}) {
  const [testType, setTestType] = useState<'Wash Test' | 'Lab Test'>(initialType);
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    document.title = testType === 'Lab Test' ? 'LAB TEST DASH BOARD' : 'WASH TEST DASH BOARD';
    if (!sDate || !eDate) return;
    const loader = testType === 'Lab Test' ? fetchLabDashboard : fetchDashboard;
    loader(sDate, eDate)
      .then(setData)
      .catch((err) => window.alert(err.message));
  }, [sDate, eDate, testType]);

  const isLab = testType === 'Lab Test';

  return (
    <div className="erp-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <h3 style={{ margin: 0, fontFamily: 'Verdana, sans-serif', color: '#1b4d2e' }}>
          {isLab ? 'DAILY LAB TEST REPORT DASH BOARD' : 'DAILY WASH TEST REPORT DASH BOARD'}
        </h3>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div>
            <label style={{ fontWeight: 'bold', marginRight: 6, fontSize: 13 }}>Test Type:</label>
            <select
              value={testType}
              onChange={(e) => setTestType(e.target.value as 'Wash Test' | 'Lab Test')}
            >
              <option value="Wash Test">Wash Test</option>
              <option value="Lab Test">Lab Test</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              window.location.href = isLab
                ? `${APP_BASE}/WashTestReportMain.aspx?Type=Lab&UserId=${userId}`
                : `${APP_BASE}/WashTestReportMain.aspx?UserId=${userId}`;
            }}
          >
            Wash Test Main
          </button>
        </div>
      </div>

      <table style={{ marginBottom: 10 }}>
        <tbody>
          <tr>
            <td style={{ borderStyle: 'double', width: 50, backgroundColor: '#33CC33' }}>
              &nbsp;&nbsp;&nbsp;
            </td>
            <td align="left">{isLab ? 'PASSED/ACCEPTED' : 'PASS'} &nbsp;&nbsp;&nbsp;</td>
            <td style={{ borderStyle: 'double', width: 50, backgroundColor: 'Yellow' }}>
              &nbsp;&nbsp;&nbsp;
            </td>
            <td align="left">
              {isLab ? 'PASS WITH APPROVAL / ALERT / MERCH.' : 'MARGINAL PASS'} &nbsp;&nbsp;&nbsp;
            </td>
            <td style={{ borderStyle: 'double', width: 50, backgroundColor: '#FF9999' }}>
              &nbsp;&nbsp;&nbsp;
            </td>
            <td align="left">FAIL &nbsp;&nbsp;&nbsp;</td>
            <td style={{ borderStyle: 'double', width: 50, backgroundColor: 'White' }}>
              &nbsp; &nbsp;
            </td>
            <td align="left">NOT TESTED</td>
          </tr>
        </tbody>
      </table>

      {data && (
        <table
          border={1}
          cellPadding={5}
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            borderColor: '#cbd5e1',
          }}
        >
          <tbody>
            <tr>
              <td style={{ width: 70 }}>Test Date</td>
              {data.units.map((u) => (
                <td key={u.PartyID} style={{ width: 65, fontSize: 12 }} align="center">
                  <b>{u.sCode}</b>
                </td>
              ))}
              <td style={{ width: 50 }}>FAIL</td>
              <td style={{ width: 65 }}>{isLab ? 'Pass w/ Appr.' : 'Marg. PASS'}</td>
              <td style={{ width: 50 }}>PASS</td>
              <td style={{ width: 50 }}>TOTAL</td>
            </tr>

            {data.rows.map((row) => (
              <tr key={row.dateSql}>
                <td style={{ fontSize: 13 }}>{row.dateLabel}</td>
                {row.cells.map((cell) => (
                  <td
                    key={cell.unitId}
                    align="center"
                    style={{ backgroundColor: cell.color }}
                  >
                    {cell.count !== null ? (
                      <b>
                        <a
                          href={
                            isLab
                              ? `${APP_BASE}/WashTestReportMain.aspx?Type=Lab&Userid=${userId}&sDate=${row.dateSql}&BuyerId=${cell.unitId}`
                              : `${APP_BASE}/WashTestReportMain.aspx?Userid=${userId}&sDate=${row.dateSql}&UnitID=${cell.unitId}`
                          }
                        >
                          {cell.count}
                        </a>
                      </b>
                    ) : (
                      ' '
                    )}
                  </td>
                ))}
                <td align="center" style={{ backgroundColor: '#FF9999' }}>
                  {row.fail}
                </td>
                <td align="center" style={{ backgroundColor: 'Yellow' }}>
                  {row.mPass}
                </td>
                <td align="center" style={{ backgroundColor: '#33CC33' }}>
                  {row.pass}
                </td>
                <td align="center">
                  <b>{row.total}</b>
                </td>
              </tr>
            ))}

            <tr>
              <td>
                <b>Total</b>
              </td>
              {data.unitTotals.map((tot, idx) => (
                <td key={idx} align="center">
                  {tot !== null ? tot : ' '}
                </td>
              ))}
              <td align="center">{data.grandTotals.fail}</td>
              <td align="center">{data.grandTotals.mPass}</td>
              <td align="center">{data.grandTotals.pass}</td>
              <td align="center">
                <b>{data.grandTotals.total}</b>
              </td>
            </tr>
          </tbody>
        </table>
      )}
    </div>
  );
}
