import { useEffect, useState } from 'react';
import { fetchLabReport } from './api';

// ===== LAB TEST REPORT (Printable report matching LabRpt.rpt) =====

function formatDdMmmYyyy(val: any): string {
  if (!val) return '';
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dd = String(d.getDate()).padStart(2, '0');
  return `${dd}-${months[d.getMonth()]}-${d.getFullYear()}`;
}

function parseDimBounds(req: any): { min: number; max: number } | null {
  if (req === null || req === undefined) return null;
  const str = String(req).replace(/%/g, '').trim();
  if (!str) return null;

  // Handle "-5/+2" or "-5%/+2%"
  if (str.includes('/')) {
    const parts = str.split('/').map((p) => Number(p.trim()));
    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      return { min: Math.min(parts[0], parts[1]), max: Math.max(parts[0], parts[1]) };
    }
  }

  // Handle single number like "5" -> -5 to +5
  const single = Number(str);
  if (!isNaN(single) && single !== 0) {
    const abs = Math.abs(single);
    return { min: -abs, max: abs };
  }
  return null;
}

function getDimColorStyle(val: any, req: any): React.CSSProperties {
  if (val === null || val === undefined || val === '') return {};
  const v = Number(String(val).replace(/%/g, '').trim());
  const bounds = parseDimBounds(req);
  if (isNaN(v) || !bounds) return {};

  if (v < bounds.min || v > bounds.max) {
    return { color: 'red', fontWeight: 'bold' };
  }
  if (v > bounds.min && v < bounds.max) {
    return { color: '#008000', fontWeight: 'bold' };
  }
  return {};
}

export default function LabTestReport({ reportNo }: { reportNo: string }) {
  const [row, setRow] = useState<Record<string, any> | null>(null);
  const [subRows, setSubRows] = useState<Array<Record<string, any>>>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'AKR INDUSTRIES PVT LTD - LAB TEST REPORT';
    if (!reportNo) return;
    fetchLabReport(reportNo)
      .then((data) => {
        setRow(data.row);
        setSubRows(data.subRows && data.subRows.length > 0 ? data.subRows : data.row ? [data.row] : []);
      })
      .catch((err) => setError(err.message));
  }, [reportNo]);

  if (error) return <div style={{ padding: 16 }}>{error}</div>;
  if (!row) return null;

  const cellStyle: React.CSSProperties = {
    border: '1px solid #000',
    padding: '3px 6px',
    fontSize: 12,
    fontFamily: 'Arial, sans-serif',
  };

  const thStyle: React.CSSProperties = {
    ...cellStyle,
    fontWeight: 'bold',
    textAlign: 'center',
  };

  return (
    <div style={{ maxWidth: 960, margin: '12px auto', backgroundColor: '#fff', padding: 12 }}>
      <div style={{ textAlign: 'right', marginBottom: 8 }} className="no-print">
        <button type="button" onClick={() => window.print()}>
          Print Report
        </button>
      </div>

      {/* Header Box */}
      <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000' }}>
        <tbody>
          <tr>
            <td style={{ ...cellStyle, borderRight: 'none', width: '25%' }}>
              LabTest No: &nbsp;<b>{row.LabEnno}</b>
            </td>
            <td
              style={{
                ...cellStyle,
                borderLeft: 'none',
                borderRight: 'none',
                textAlign: 'center',
                fontSize: 16,
                fontWeight: 'bold',
                textDecoration: 'underline',
              }}
            >
              AKR INDUSTRIES PVT LTD - &nbsp;LAB TEST REPORT
            </td>
            <td style={{ ...cellStyle, borderLeft: 'none', textAlign: 'right', width: '22%' }}>
              Panel Wash: &nbsp;{row.PanelWash || 'NO'}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Main Details Table */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: -1 }}>
        <tbody>
          <tr>
            <td style={{ ...cellStyle, fontWeight: 'bold', width: '15%' }}>Fo No</td>
            <td style={{ ...cellStyle, width: '30%' }}>{row.FoNo}</td>
            <td style={{ ...cellStyle, fontWeight: 'bold', width: '22%' }}>Sample Received Date</td>
            <td style={{ ...cellStyle, width: '33%' }}>{formatDdMmmYyyy(row.ReceiptDate)}</td>
          </tr>
          <tr>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Buyer</td>
            <td style={cellStyle}>{row.BuyerName}</td>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Report issued Date</td>
            <td style={cellStyle}>{formatDdMmmYyyy(row.IssueDate)}</td>
          </tr>
          <tr>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Style</td>
            <td style={cellStyle}>{row.StyleName}</td>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Colour / Fabric Type</td>
            <td style={cellStyle}>{row.ColFab}</td>
          </tr>
          <tr>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Total Qty</td>
            <td style={cellStyle}>{row.TotalQty}</td>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Content Required</td>
            <td style={cellStyle}>{row.ContentReq}</td>
          </tr>
          <tr>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Process</td>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>{row.ProcessName}</td>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Content Actual</td>
            <td style={cellStyle}>{row.ContentAct}</td>
          </tr>
          {subRows.map((sub, idx) => (
            <tr key={idx}>
              <td style={{ ...cellStyle, fontWeight: 'bold' }}>
                Partyname
                <br />
                Print: <span style={{ fontWeight: 'normal' }}>{sub.PrintType}</span>
              </td>
              <td style={cellStyle}>{sub.PartyName}</td>
              <td style={{ ...cellStyle, fontWeight: 'bold' }}>Dc No &nbsp;{sub.IssueNo || '-'}</td>
              <td style={cellStyle}>
                <b>GRN</b> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;{sub.ReceiptNo}
                <br />
                <b>Batch No</b> &nbsp;{sub.BatchNo}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* GSM & Dia */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
        <tbody>
          <tr>
            <td style={{ ...thStyle, width: '15%' }}></td>
            <td style={thStyle}>Required</td>
            <td style={thStyle}>Knitting</td>
            <td style={thStyle}>Before Wash</td>
            <td style={thStyle}>After Wash</td>
          </tr>
          <tr>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>GSM</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.GsmReq}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}></td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.GsmBW}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.GsmAW}</td>
          </tr>
          <tr>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Dia</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.DiaReq}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.KnitDia}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.DiaBW}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.DiaAW}</td>
          </tr>
        </tbody>
      </table>

      {/* Dimensional Stability to Washing */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
        <tbody>
          <tr>
            <td rowSpan={2} style={{ ...cellStyle, width: '18%' }}>
              <b>Dimensional Stability to Washing</b>
              <br />
              {row.DimStab || 'Tumble Dry'}
            </td>
            <td rowSpan={2} style={{ ...cellStyle, textAlign: 'center', width: '12%' }}>
              <b>Required</b>
              <br />
              <br />
              {row.DimStabReq}
            </td>
            <td style={{ ...cellStyle, textAlign: 'center', fontWeight: 'bold', width: '16%' }}>
              Length
              <br />
              Width
            </td>
            {[1, 2, 3, 4].map((n) => (
              <td key={`ist-${n}`} style={{ ...cellStyle, textAlign: 'center', width: '13.5%' }}>
                <span style={getDimColorStyle(row[`IstL${n}`], row.DimStabReq)}>
                  {row[`IstL${n}`]}
                </span>
                <br />
                <span style={getDimColorStyle(row[`IstW${n}`], row.DimStabReq)}>
                  {row[`IstW${n}`]}
                </span>
              </td>
            ))}
          </tr>
          <tr>
            <td style={{ ...cellStyle, textAlign: 'center', fontWeight: 'bold' }}>
              5 th &nbsp; Length
              <br />
              Wash &nbsp; Width
            </td>
            {[1, 2, 3, 4].map((n) => (
              <td key={`vth-${n}`} style={{ ...cellStyle, textAlign: 'center' }}>
                {row[`VthL${n}`]}
                <br />
                {row[`VthW${n}`]}
              </td>
            ))}
          </tr>
        </tbody>
      </table>

      {/* Spirality / PH / Pilling + Colour Fastness To Rubbing */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
        <tbody>
          <tr>
            <td style={{ ...thStyle, width: '18%' }}></td>
            <td style={{ ...thStyle, width: '12%' }}>Required</td>
            <td style={{ ...thStyle, width: '16%' }}>After wash</td>
            <td rowSpan={4} style={{ ...cellStyle, fontWeight: 'bold', width: '14%' }}>
              Colour Fastness To Rubbing :
            </td>
            <td style={{ ...thStyle, width: '8%' }}></td>
            <td style={{ ...thStyle, width: '10%' }}>Required</td>
            <td style={{ ...thStyle, width: '11%' }}>Before</td>
            <td style={{ ...thStyle, width: '11%' }}>Result</td>
          </tr>
          <tr>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Spirality</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.Spirality1stReq}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.Spirality1stFou}</td>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Dry</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.BWDryReq}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.BWDryFou}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.AWDryFou}</td>
          </tr>
          <tr>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>PH value</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.pHValueReq}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.pHValueFou}</td>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Wet</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.BWWetReq}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.BWWetFou}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.AWWetFou}</td>
          </tr>
          <tr>
            <td style={{ ...cellStyle, fontWeight: 'bold' }}>Pilling &amp; Fuzzingness</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.PillingReq}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.PillingFound}</td>
            <td colSpan={4} style={cellStyle}></td>
          </tr>
        </tbody>
      </table>

      {/* Cross Staining */}
      <table style={{ width: '55%', borderCollapse: 'collapse', marginTop: 8 }}>
        <tbody>
          <tr>
            <td rowSpan={2} style={{ ...thStyle, width: '50%' }}>
              Colour Fastness To Washing
              <br />
              Cross Staining
            </td>
            <td style={thStyle}>Required</td>
            <td style={thStyle}>Found</td>
          </tr>
          <tr>
            <td style={{ ...cellStyle, textAlign: 'center', height: 18 }}>{row.WashCrossStReq}</td>
            <td style={{ ...cellStyle, textAlign: 'center' }}>{row.WashCrossStFound}</td>
          </tr>
        </tbody>
      </table>

      {/* Washing / Water / Perspiration / Saliva Fastness Grid */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
        <tbody>
          <tr>
            <td style={{ ...thStyle, width: '18%' }}></td>
            <td style={thStyle}>Staining on Required</td>
            <td style={thStyle}>Colour change Required</td>
            <td style={thStyle}>Colour Change Result</td>
            <td style={thStyle}>Acetate</td>
            <td style={thStyle}>Cotton</td>
            <td style={thStyle}>Nylon</td>
            <td style={thStyle}>Polyester</td>
            <td style={thStyle}>Acrylic</td>
            <td style={thStyle}>Wool</td>
          </tr>
          {[
            { label: 'Colour Fastness To Washing', prefix: 'Wash' },
            { label: 'Colour Fastness To Water', prefix: 'Wat' },
            { label: 'Colour Fastness To Perspiration', prefix: 'Acid' },
            { label: 'Colour Fastness To Saliva', prefix: 'Salaiva' },
          ].map((item) => (
            <tr key={item.prefix}>
              <td style={{ ...thStyle, padding: '6px 4px' }}>{item.label}</td>
              <td style={{ ...cellStyle, textAlign: 'center' }}>{row[`${item.prefix}StainReq`]}</td>
              <td style={{ ...cellStyle, textAlign: 'center' }}>{row[`${item.prefix}ChangeReq`]}</td>
              <td style={{ ...cellStyle, textAlign: 'center' }}>{row[`${item.prefix}ChangeFou`]}</td>
              <td style={{ ...cellStyle, textAlign: 'center' }}>{row[`${item.prefix}Acetate`]}</td>
              <td style={{ ...cellStyle, textAlign: 'center' }}>{row[`${item.prefix}Cotton`]}</td>
              <td style={{ ...cellStyle, textAlign: 'center' }}>{row[`${item.prefix}Polymide`]}</td>
              <td style={{ ...cellStyle, textAlign: 'center' }}>{row[`${item.prefix}Poly`]}</td>
              <td style={{ ...cellStyle, textAlign: 'center' }}>{row[`${item.prefix}Acrylic`]}</td>
              <td style={{ ...cellStyle, textAlign: 'center' }}>{row[`${item.prefix}Wool`]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Comments & Roll No */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
        <tbody>
          <tr>
            <td style={{ ...cellStyle, height: 80, verticalAlign: 'top' }}>
              <div>
                <b>Comments :</b> &nbsp;{row.LComments}
              </div>
              <div style={{ marginTop: 28 }}>
                <b>Roll No:</b> &nbsp;{row.RollNo}
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Footer: Result, Prepared By, Approved By */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
        <tbody>
          <tr>
            <td style={{ ...cellStyle, width: '36%', padding: '8px 6px' }}>
              <b>Lab Test Results :</b> &nbsp;{row.LResult}
            </td>
            <td style={{ ...cellStyle, width: '32%', textAlign: 'center', padding: '8px 6px' }}>
              {row.PreparedByName}
              <br />
              <b>Prepared By</b>
            </td>
            <td style={{ ...cellStyle, width: '32%', textAlign: 'center', padding: '8px 6px' }}>
              {row.ApprovedByName}
              <br />
              <b>Approved By</b>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
