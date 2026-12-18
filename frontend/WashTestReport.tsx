import { useEffect, useState } from 'react';
import { APP_BASE, fetchReport, ReportData } from './api';

// ===== REPORT SCREEN (From VB: WashTestReport.aspx / .aspx.vb) =====

function formatDdMmYyyy(val: any): string {
  if (!val) return '';
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

// From VB: ColorSec
function colorSec(res: string): string {
  const upper = (res || '').toUpperCase();
  if (upper === 'PASS') return '#33CC33';
  if (upper === 'MARGINAL PASS') return 'Yellow';
  if (upper === 'FAIL') return '#FF9999';
  return 'White';
}

export default function WashTestReport({ reportNo }: { reportNo: string }) {
  const [data, setData] = useState<ReportData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'WASH TEST REPORT';
    if (!reportNo) return;
    fetchReport(reportNo)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [reportNo]);

  if (error) return <div>{error}</div>;
  if (!data || !data.main) return null;

  const row = data.main;

  return (
    <div>
      <div style={{ textAlign: 'right', marginBottom: 8 }} className="no-print">
        <button type="button" onClick={() => window.print()}>
          Print Report
        </button>
      </div>

      {/* Company Header */}
      <table style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td
              style={{
                fontFamily: 'Times New Roman',
                fontWeight: 'bold',
                fontSize: 30,
                color: '#006400',
              }}
            >
              AKR Industries Pvt Ltd
            </td>
          </tr>
          <tr>
            <td>TSR Thottam, Mumoorthi nagar, P.N.Road, Tirupur. TN, India</td>
          </tr>
          <tr>
            <td>Phone: +91 421 4300708 | Fax: +91421 4334366</td>
          </tr>
        </tbody>
      </table>

      {/* Sample Drawn From */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td style={{ borderStyle: 'none' }}>
              <b>Sample Drawn From : {String(row.Partyname || '').toUpperCase()}</b>
            </td>
            {String(row.Comments || '').startsWith('Bulk:') ? (
              <td style={{ borderStyle: 'none', textAlign: 'right' }}>
                <b>Test Type : Bulk Production</b>
              </td>
            ) : row.Comments === 'Sizeset' ? (
              <td style={{ borderStyle: 'none', textAlign: 'right' }}>
                <b>Test Type : Size Test</b>
              </td>
            ) : null}
          </tr>
        </tbody>
      </table>

      {/* Contact & Dates */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td style={{ borderStyle: 'none' }}>Test Given By : {row.ContactPerson}</td>
            <td style={{ borderStyle: 'none' }}>
              Sample Submission Date : {formatDdMmYyyy(row.SamSubdate)}
            </td>
            <td style={{ borderStyle: 'none' }}>
              Production Date : {formatDdMmYyyy(row.ProductionDate)}
            </td>
          </tr>
          <tr>
            <td style={{ borderStyle: 'none' }}>Mobile No &nbsp;&nbsp;&nbsp;&nbsp; : {row.MobileNo}</td>
            <td style={{ borderStyle: 'none' }}>
              Test Completion Date &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: {formatDdMmYyyy(row.Testcompdate)}
            </td>
            <td></td>
          </tr>
        </tbody>
      </table>

      {/* Buyer / Style / Garment Image */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td style={{ borderStyle: 'none' }}>
              Buyer Name &nbsp; : {row.BuyerName}
              <br />
              FO No &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: {row.Fono}
              <br />
              Style Name &nbsp;&nbsp; : {row.StyleName}
              <br />
              Colour &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; : {row.Colourname}
              <br />
              Size &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; :{' '}
              {row.Sizename}
              <br />
              End Use &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; : {row.EndUse}
            </td>
            <td style={{ borderStyle: 'none' }}>
              {data.imgFile ? <img height={110} src={`${APP_BASE}/WashImg/${data.imgFile}`} alt="Garment" /> : null}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Care Labels */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            {data.careLabels.map((c) => (
              <td key={c.CareInsId} style={{ borderStyle: 'none' }}>
                <img height={40} src={`${APP_BASE}/CareIns/${c.CareInsId}.JPG`} alt={String(c.CareInsId)} />
              </td>
            ))}
            <td align="center">AS PER CARE LABEL</td>
          </tr>
        </tbody>
      </table>

      <table border={0} style={{ width: '100%' }}>
        <tbody>
          <tr></tr>
        </tbody>
      </table>

      {/* Summary of Test Results */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td style={{ borderStyle: 'none' }} align="center">
              <b>
                <u>SUMMARY OF TEST RESULTS</u>
              </b>
            </td>
            <td style={{ borderStyle: 'none' }} align="center">
              <b>
                <u>RESULTS</u>
              </b>
            </td>
          </tr>
          <tr>
            <td style={{ borderStyle: 'groove' }}>
              <b>1. Dimensional stability to washing </b> (ISO 6330 : 2012)
            </td>
            <td
              style={{ borderStyle: 'groove', backgroundColor: colorSec(row.DRes) }}
              align="center"
            >
              <b>{row.DRes}</b>
            </td>
          </tr>
          <tr>
            <td style={{ borderStyle: 'groove' }}>
              <b>2. Appearance after ONE Wash </b> (No major change) Print, Embroidery, Sequins,
              Stones, Burnout effect, Garment Dying, Acid Wash effects, Etc..,
            </td>
            <td
              style={{ borderStyle: 'groove', backgroundColor: colorSec(row.WashRes) }}
              align="center"
            >
              <b>{row.WashRes}</b>
            </td>
          </tr>
          <tr>
            <td style={{ borderStyle: 'groove' }}>
              <b>3. Spirality </b> (ISO 16322)
            </td>
            <td
              style={{ borderStyle: 'groove', backgroundColor: colorSec(row.SpRes) }}
              align="center"
            >
              <b>{row.SpRes}</b>
            </td>
          </tr>
          <tr>
            <td style={{ borderStyle: 'groove' }}>
              <b>4. Staining on Cotton </b> (ISO 105 C06)
            </td>
            <td
              style={{ borderStyle: 'groove', backgroundColor: colorSec(row.ColorRes) }}
              align="center"
            >
              <b>{row.ColorRes}</b>
            </td>
          </tr>
          <tr>
            <td style={{ borderStyle: 'groove' }}>
              <b>5. Colour Fastness to DRY &amp; WET Rubbing </b> (ISO 105 X 12)
            </td>
            <td
              style={{ borderStyle: 'groove', backgroundColor: colorSec(row.CfRes) }}
              align="center"
            >
              <b>{row.CfRes}</b>
            </td>
          </tr>
        </tbody>
      </table>

      <table border={0} style={{ width: '100%' }}>
        <tbody>
          <tr></tr>
        </tbody>
      </table>

      {/* 1. Dimensional Stability Detail */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td style={{ borderStyle: 'none' }}>
              <b>1.Dimensional Stability to Washing</b>
            </td>
            <td style={{ borderStyle: 'none' }} align="center">
              <b>Req : {row.DimTest}</b>
            </td>
          </tr>
        </tbody>
      </table>

      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td> </td>
            <td align="center">
              <b>Buyer Req.</b>
            </td>
            <td align="center">
              <b>B/W (in cm)</b>
            </td>
            <td align="center">
              <b>A/1st W (in cm)</b>
            </td>
            <td align="center">
              <b>%</b>
            </td>
            <td align="center">
              <b>RESULT</b>
            </td>
          </tr>
          {data.subRows.map((sub, i) => (
            <tr key={i}>
              <td align="center">{sub.HeadType}</td>
              <td align="center">{sub.BuyReq}</td>
              <td align="center">{sub.BW}</td>
              <td align="center">{sub.AW}</td>
              <td align="center">{sub.Perc}</td>
              <td align="center">{sub.DRes}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* 2. Appearance after ONE Wash */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td style={{ borderStyle: 'groove' }}>
              <b>2. Appearance after ONE Wash </b>
            </td>
            <td style={{ borderStyle: 'groove' }} align="center">
              <b>Wash-1</b>
            </td>
            <td style={{ borderStyle: 'groove' }} align="center">
              <b>Wash-2</b>
            </td>
            <td style={{ borderStyle: 'groove' }} align="center">
              <b>Wash-3</b>
            </td>
            <td style={{ borderStyle: 'groove' }} align="center">
              <b>Wash-4</b>
            </td>
            <td style={{ borderStyle: 'groove' }} align="center">
              <b>Wash-5</b>
            </td>
          </tr>
          <tr>
            <td>{row.aowRemark}</td>
            <td>{row.ApperanceAW}</td>
            <td>{row.Wash2}</td>
            <td>{row.Wash3}</td>
            <td>{row.Wash4}</td>
            <td>{row.Wash5}</td>
          </tr>
        </tbody>
      </table>

      {/* 3. Spirality */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td style={{ borderStyle: 'none' }}>
              <u>
                <b>3.Spirality</b>
              </u>
            </td>
            <td align="center">
              <b>Width/Length</b>
            </td>
            <td align="center">
              <b>Deviation</b>
            </td>
            <td align="center">
              <b>%</b>
            </td>
            <td align="center">
              <b>Req : {row.spTest}</b>
            </td>
          </tr>
          <tr>
            <td></td>
            <td>
              <b>{row.SpWl}</b>
            </td>
            <td>{row.SpDev}</td>
            <td>{row.SpPerc}</td>
            <td>{row.SpRes}</td>
          </tr>
        </tbody>
      </table>

      {/* 4. Staining on Cotton */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td>
              <b>4.Staining on Cotton </b>
            </td>
            <td>{row.ColChange}</td>
            <td>
              <b>RESULT : </b>
              {row.ColorRes}
            </td>
          </tr>
        </tbody>
      </table>

      {/* 5. Colour Fastness */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td>
              <b>5.Colour Fastness to DRY &amp; WET Rubbing</b>
            </td>
            <td>
              <b>Grade</b>
            </td>
            <td>
              <b>Result</b>
            </td>
          </tr>
          <tr>
            <td>Dry Rubbing</td>
            <td>{row.DryGrade}</td>
            <td>{row.DryRes}</td>
          </tr>
          <tr>
            <td>Wet Rubbing</td>
            <td>{row.WetDarkGrade}</td>
            <td>{row.WetDarkRes}</td>
          </tr>
        </tbody>
      </table>

      {/* Overall result */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td>
              <b>OVERALL RESULT</b>
            </td>
            <td>
              <b>{row.OverAllRes}</b>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Prepared By / Checked By / Verified By */}
      <table border={1} style={{ width: '100%' }}>
        <tbody>
          <tr>
            <td style={{ borderStyle: 'none' }} align="center">
              <br />
              <b>PREPARED BY</b>
              <br />
              {data.preparedBy}
              <br />
            </td>
            <td style={{ borderStyle: 'none' }} align="center">
              <br />
              <b>CHECKED BY</b>
              <br />
              {row.Checkname}{' '}
              {data.checkedApproved && <span style={{ color: 'green', fontWeight: 'bold' }}>&#10004;</span>}
              <br />
            </td>
            <td style={{ borderStyle: 'none' }} align="center">
              <br />
              <b>VERIFIED BY</b>
              <br />
              {row.Verifyname}{' '}
              {data.verifiedApproved && <span style={{ color: 'green', fontWeight: 'bold' }}>&#10004;</span>}
              <br />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
