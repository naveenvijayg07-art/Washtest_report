import { useEffect, useState } from 'react';
import {
  APP_BASE,
  approveMainTest,
  deleteMainTest,
  fetchCanCheck,
  fetchLabList,
  fetchMainBuyers,
  fetchMainInit,
  fetchMainList,
  fetchMainUnits,
  LabTestRow,
  MainTestRow,
} from './api';

// ===== MAIN SCREEN (From VB: WashTestReportMain.aspx / .aspx.vb + Lab Test view) =====

function formatYmd(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export default function WashTestMain({
  userId,
  initialSDate,
  initialUnitId,
  initialType = 'Wash Test',
  initialProcessId = '',
  initialBuyerId = '',
}: {
  userId: number;
  initialSDate: string;
  initialUnitId: string;
  initialType?: 'Wash Test' | 'Lab Test';
  initialProcessId?: string;
  initialBuyerId?: string;
}) {
  // Only EmployeeId 38 (KALIMUTHU S) and 59 (SENTHIL KUMAR M) have delete rights
  const isAdmin = userId === 38 || userId === 59;
  // Approval: "Checked" = live Quality Team member; "Verified" = the person chosen as Verified By on a report
  const [canCheck, setCanCheck] = useState(false);

  const [testType, setTestType] = useState<'Wash Test' | 'Lab Test'>(initialType);
  const [stDate, setStDate] = useState(() => initialSDate || formatYmd(addDays(new Date(), -15)));
  const [endDate, setEndDate] = useState(() => initialSDate || formatYmd(new Date()));
  const [units, setUnits] = useState<string[]>(['Select']);
  const [selectedUnit, setSelectedUnit] = useState('Select');
  const [buyerOptions, setBuyerOptions] = useState<string[]>(['Select']);
  const [selectedBuyer, setSelectedBuyer] = useState('Select');
  const [selectedResult, setSelectedResult] = useState('ALL');
  const [fonoFilter, setFonoFilter] = useState('');
  const [buyerFilter, setBuyerFilter] = useState('');
  const [testNos, setTestNos] = useState<string[]>(['Select']);
  const [selectedDelNo, setSelectedDelNo] = useState('Select');
  const [suggestion, setSuggestion] = useState('');
  const [rows, setRows] = useState<MainTestRow[]>([]);
  const [labRows, setLabRows] = useState<LabTestRow[]>([]);
  const isVerifier = userId === 59 || rows.some((r) => r.VerifiedById != null && Number(r.VerifiedById) === userId);
  const showApprove = isAdmin || canCheck || isVerifier;

  // From VB: form1_Init
  useEffect(() => {
    document.title = 'WASH TEST REPORT MAIN';
    fetchCanCheck(userId)
      .then((d) => setCanCheck(!!d.canCheck))
      .catch(() => setCanCheck(false));
    fetchMainUnits()
      .then((data) => {
        setUnits(['Select', ...data.units.map((u) => u.sCode)]);
      })
      .catch(() => {});

    fetchMainBuyers()
      .then((data) => {
        setBuyerOptions(['Select', ...data.buyers]);
      })
      .catch(() => {});

    if (initialType === 'Lab Test') {
      if (initialSDate && (initialBuyerId || initialProcessId)) {
        fetchLabList({
          sDate: initialSDate,
          eDate: initialSDate,
          buyerId: initialBuyerId,
          processId: initialProcessId,
        })
          .then((data) => setLabRows(data.rows))
          .catch(() => {});
      } else {
        fetchLabList({ latest: true })
          .then((data) => setLabRows(data.rows))
          .catch(() => {});
      }
    } else if (initialSDate && initialUnitId) {
      fetchMainInit(userId, initialSDate, initialUnitId)
        .then((data) => setRows(data.rows))
        .catch(() => {});
    }
  }, [userId, initialSDate, initialUnitId, initialType, initialProcessId, initialBuyerId]);

  // Auto-load latest Lab Test records when switching to Lab Test
  function handleTestTypeChange(nextType: 'Wash Test' | 'Lab Test') {
    setTestType(nextType);
    if (nextType === 'Lab Test') {
      fetchLabList({ latest: true })
        .then((data) => setLabRows(data.rows))
        .catch((err) => window.alert(err.message));
    }
  }

  // From VB: btnNew.Click
  function handleNew() {
    window.location.href = `${APP_BASE}/WashTestReportEntry.aspx?UserId=${userId}`;
  }

  // From VB: DashBoard.Click
  function handleDashboard() {
    const d1 = formatYmd(addDays(new Date(), -14));
    const d2 = formatYmd(new Date());
    setStDate(d1);
    setEndDate(d2);
    window.location.href =
      testType === 'Lab Test'
        ? `${APP_BASE}/WashTestDashBoard.aspx?Type=Lab&UserId=${userId}&sDate=${d1}&eDate=${d2}`
        : `${APP_BASE}/WashTestDashBoard.aspx?UserId=${userId}&sDate=${d1}&eDate=${d2}`;
  }

  // From VB: GetView.Click
  async function handleGetView() {
    if (!stDate || !endDate || isNaN(new Date(stDate).getTime()) || isNaN(new Date(endDate).getTime())) {
      window.alert('Enter valid date ..');
      return;
    }

    try {
      if (testType === 'Lab Test') {
        const data = await fetchLabList({
          sDate: stDate,
          eDate: endDate,
          result: selectedResult,
          fono: fonoFilter,
          buyer: buyerFilter,
        });
        setLabRows(data.rows);
        return;
      }

      const data = await fetchMainList({
        userId,
        sDate: stDate,
        eDate: endDate,
        unit: selectedUnit,
        result: selectedResult,
        fono: fonoFilter,
        buyer: '',
        buyerSelect: selectedBuyer,
      });
      setRows(data.rows);
      setTestNos(['Select', ...data.testNos.map((n) => String(n))]);
      setSelectedDelNo('Select');
    } catch (err: any) {
      window.alert(err.message);
    }
  }

  // From VB: BtnDel.Click
  async function handleDelete() {
    if (!selectedDelNo || selectedDelNo === 'Select') {
      window.alert('Select Test No ..');
      return;
    }
    if (!window.confirm(`Delete Test No ${selectedDelNo}?`)) {
      return;
    }
    try {
      const res = await deleteMainTest(selectedDelNo);
      window.alert(res.message);
    } catch (err: any) {
      window.alert(err.message);
    }
  }

  // From VB: BtnApprove.Click (now two stages: Checked, then Verified)
  async function handleApprove(stage: 'checked' | 'verified') {
    if (!selectedDelNo || selectedDelNo === 'Select') {
      window.alert('Select Test No ..');
      return;
    }
    try {
      const res = await approveMainTest(selectedDelNo, suggestion, userId, stage);
      window.alert(res.message);
      handleGetView();
    } catch (err: any) {
      window.alert(err.message);
    }
  }

  return (
    <div className="erp-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <h3 style={{ margin: 0, fontFamily: 'Verdana, sans-serif', color: '#1b4d2e' }}>
          {testType === 'Lab Test' ? 'LAB TEST REPORT' : 'WASH TEST REPORT MAIN'}
        </h3>
        <div>
          <label style={{ fontWeight: 'bold', marginRight: 6, fontSize: 13 }}>Test Type:</label>
          <select
            value={testType}
            onChange={(e) => handleTestTypeChange(e.target.value as 'Wash Test' | 'Lab Test')}
          >
            <option value="Wash Test">Wash Test</option>
            <option value="Lab Test">Lab Test</option>
          </select>
        </div>
      </div>

      <table style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td>
              {testType === 'Wash Test' && (
                <button type="button" onClick={handleNew}>
                  New Test
                </button>
              )}
            </td>
            <td>
              From Date <span style={{ color: 'Red' }}>*</span>
            </td>
            <td>
              To Date <span style={{ color: 'Red' }}>*</span>
            </td>
            <td>{testType === 'Wash Test' ? 'Unit' : ''}</td>
            <td>
              <select value={selectedResult} onChange={(e) => setSelectedResult(e.target.value)}>
                <option value="ALL">ALL</option>
                <option value="FAIL">FAIL</option>
                <option value="MARGINAL PASS">MARGINAL PASS</option>
                <option value="PASS">PASS</option>
              </select>
            </td>
            <td>
              {testType === 'Wash Test' && showApprove && (
                <>
                  Test No <span style={{ color: 'Red' }}>*</span>{' '}
                  <select
                    value={selectedDelNo}
                    onChange={(e) => setSelectedDelNo(e.target.value)}
                  >
                    {testNos.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </td>
            <td></td>
          </tr>
          <tr>
            <td></td>
            <td>
              <input type="date" value={stDate} onChange={(e) => setStDate(e.target.value)} />
            </td>
            <td>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </td>
            <td>
              {testType === 'Wash Test' && (
                <select value={selectedUnit} onChange={(e) => setSelectedUnit(e.target.value)}>
                  {units.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              )}
            </td>
            <td>
              <span>Fono</span>{' '}
              <input
                type="text"
                value={fonoFilter}
                onChange={(e) => setFonoFilter(e.target.value)}
                style={{ width: 110 }}
              />{' '}
              <span>Buyer</span>{' '}
              {testType === 'Wash Test' ? (
                <select
                  value={selectedBuyer}
                  onChange={(e) => setSelectedBuyer(e.target.value)}
                  style={{ width: 150 }}
                >
                  {buyerOptions.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={buyerFilter}
                  onChange={(e) => setBuyerFilter(e.target.value)}
                  style={{ width: 140 }}
                />
              )}
            </td>
            <td>
              <button type="button" onClick={handleGetView}>
                Get View
              </button>
            </td>
            <td>
              {testType === 'Wash Test' && showApprove && (
                <input
                  type="text"
                  style={{ width: 270 }}
                  value={suggestion}
                  onChange={(e) => setSuggestion(e.target.value)}
                />
              )}
            </td>
            <td>&nbsp;</td>
          </tr>
          <tr>
            <td>
              <button type="button" onClick={handleDashboard}>
                Dash Board
              </button>
            </td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td>
              {testType === 'Wash Test' && showApprove && (
                <>
                  {isAdmin && (
                    <>
                      <button type="button" onClick={handleDelete}>
                        Delete Test
                      </button>{' '}
                    </>
                  )}
                  {canCheck && (
                    <>
                      <button type="button" onClick={() => handleApprove('checked')}>
                        Checked
                      </button>{' '}
                    </>
                  )}
                  {isVerifier && (
                    <button type="button" onClick={() => handleApprove('verified')}>
                      Verified
                    </button>
                  )}
                </>
              )}
            </td>
          </tr>
        </tbody>
      </table>

      <div style={{ height: 420, overflow: 'auto', marginTop: 12 }}>
        {testType === 'Wash Test' ? (
          <table
            border={1}
            cellPadding={4}
            className="erp-grid"
            style={{
              width: '100%',
              fontFamily: 'Verdana',
              fontWeight: 'bold',
              fontSize: 'small',
              borderCollapse: 'collapse',
            }}
          >
            <thead>
              <tr>
                <th>Test No</th>
                <th>Date</th>
                <th>Type</th>
                <th>Buyername</th>
                <th style={{ width: 100 }}>Style</th>
                <th>FoNo</th>
                <th>Unit</th>
                <th>Result</th>
                <th style={{ width: 200 }}>Suggestion</th>
                <th>Checked</th>
                <th>Verified</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.TestReportEnno}
                  style={{
                    backgroundColor: Number(row.AppFlag || 0) > 0 ? 'Cyan' : undefined,
                  }}
                >
                  <td align="center">
                    <a
                      href={`${APP_BASE}/WashTestReport.aspx?ReportNo=${row.TestReportEnno}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {row.TestReportEnno}
                    </a>
                  </td>
                  <td>{row.Dateandtime}</td>
                  <td>
                    {String(row.Comments || '').startsWith('Bulk:')
                      ? 'Bulk Production'
                      : row.Comments === 'Sizeset'
                        ? 'Size Test'
                        : '-'}
                  </td>
                  <td>{row.Buyername}</td>
                  <td style={{ width: 100 }}>{row.Stylename}</td>
                  <td>{row.FoNo}</td>
                  <td>{row.sCode}</td>
                  <td>{row.OverAllRes}</td>
                  <td style={{ width: 200 }}>{row.Suggestion}</td>
                  <td align="center">
                    {row.CheckedApproved ? <span style={{ color: 'green' }}>&#10004;</span> : 'Pending'}
                  </td>
                  <td align="center">
                    {row.VerifiedApproved ? <span style={{ color: 'green' }}>&#10004;</span> : 'Pending'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table
            border={1}
            cellPadding={4}
            className="erp-grid"
            style={{
              width: '100%',
              fontFamily: 'Verdana',
              fontWeight: 'bold',
              fontSize: 'small',
              borderCollapse: 'collapse',
            }}
          >
            <thead>
              <tr>
                <th>Lab No</th>
                <th>Receipt Date</th>
                <th>Buyer</th>
                <th>Style</th>
                <th>FoNo</th>
                <th>Party</th>
                <th>Process</th>
                <th>Result</th>
                <th>Comments</th>
              </tr>
            </thead>
            <tbody>
              {labRows.map((row, idx) => (
                <tr key={`${row.LabEnno}-${idx}`}>
                  <td align="center">
                    <a
                      href={`${APP_BASE}/WashTestReport.aspx?Type=Lab&ReportNo=${row.LabEnno}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {row.LabEnno}
                    </a>
                  </td>
                  <td>{row.ReceiptDate}</td>
                  <td>{row.BuyerName}</td>
                  <td>{row.StyleName}</td>
                  <td>{row.FoNo}</td>
                  <td>{row.PartyName}</td>
                  <td>{row.ProcessName}</td>
                  <td>{row.LResult}</td>
                  <td>{row.LComments}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
