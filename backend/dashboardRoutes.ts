import { Router, Request, Response } from 'express';
import sql from 'mssql';
import { getPool } from './server';
import { getResultColor } from './washRules';

// ===== DASHBOARD SCREEN (From VB: WashTestDashBoard.aspx.vb) =====

const router = Router();

function formatDateSql(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatDateLabel(d: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dd = String(d.getDate()).padStart(2, '0');
  return `${dd}-${months[d.getMonth()]}`;
}

// From VB: WashReportDash
router.get('/', async (req: Request, res: Response) => {
  try {
    const sDateRaw = String(req.query.sDate || '');
    const eDateRaw = String(req.query.eDate || '');
    const sDate = new Date(sDateRaw);
    const eDate = new Date(eDateRaw);

    if (isNaN(sDate.getTime()) || isNaN(eDate.getTime())) {
      return res.status(400).json({ error: 'Invalid sDate or eDate' });
    }

    const pool = await getPool();
    const unitRes = await pool
      .request()
      .query(
        "select sCode, PartyID From forWashTestUnit where sCode in ('AKR HOSAM', 'AKRT 09', 'AKRT B', 'VEERA') order by sCode"
      );
    const units: Array<{ sCode: string; PartyID: number }> = unitRes.recordset;

    const rows: Array<{
      dateSql: string;
      dateLabel: string;
      cells: Array<{ unitId: number; count: number | null; color: string }>;
      fail: number;
      mPass: number;
      pass: number;
      total: number;
    }> = [];

    let totFail = 0;
    let totMarg = 0;
    let totPass = 0;

    // Walk from eDate down to sDate matching VB While (eDate >= sDate)
    const cur = new Date(eDate.getFullYear(), eDate.getMonth(), eDate.getDate());
    const start = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate());

    while (cur >= start) {
      const dateSql = formatDateSql(cur);

      const countRes = await pool
        .request()
        .input('DateEntered', sql.VarChar(10), dateSql)
        .query('select * from forViewWashTestMainAllCount where DateEntered = @DateEntered order by Unit');

      const countByUnit = new Map<number, number>();
      for (const r of countRes.recordset) {
        countByUnit.set(Number(r.UnitID), Number(r.TotCount));
      }

      const cells: Array<{ unitId: number; count: number | null; color: string }> = [];
      for (const u of units) {
        const cnt = countByUnit.get(Number(u.PartyID));
        if (cnt !== undefined) {
          const detailRes = await pool
            .request()
            .input('UnitID', sql.Int, u.PartyID)
            .input('dateSql', sql.VarChar(10), dateSql)
            .query(
              'select * from forViewWashTestMain where UnitID = @UnitID and convert(date, dateandtime, 103) = @dateSql order by OverAllRes'
            );
          const firstRes = String(detailRes.recordset[0]?.OverAllRes || '');
          cells.push({
            unitId: u.PartyID,
            count: cnt,
            color: getResultColor(firstRes),
          });
        } else {
          cells.push({ unitId: u.PartyID, count: null, color: 'White' });
        }
      }

      const dayRes = await pool
        .request()
        .input('dateSql', sql.VarChar(10), dateSql)
        .query(
          "select OverallRes, count(TestReportEnno) as TotCount from ForViewWashTestMain where convert(date, dateandtime, 103) = @dateSql and sCode in ('AKR HOSAM', 'AKRT 09', 'AKRT B', 'VEERA') group by OverallRes"
        );

      let fail = 0;
      let mPass = 0;
      let pass = 0;
      for (const r of dayRes.recordset) {
        const resName = String(r.OverallRes || '');
        const c = Number(r.TotCount || 0);
        if (resName === 'FAIL') {
          fail = c;
          totFail += c;
        } else if (resName === 'MARGINAL PASS') {
          mPass = c;
          totMarg += c;
        } else if (resName === 'PASS') {
          pass = c;
          totPass += c;
        }
      }

      rows.push({
        dateSql,
        dateLabel: formatDateLabel(cur),
        cells,
        fail,
        mPass,
        pass,
        total: fail + mPass + pass,
      });

      cur.setDate(cur.getDate() - 1);
    }

    // Footer unit totals
    const totRes = await pool
      .request()
      .input('sDate', sql.VarChar(10), formatDateSql(start))
      .input('eDate', sql.VarChar(10), formatDateSql(eDate))
      .query(
        `select sCode, UnitID, count(TestReportEnno) as TotCount
         from ForViewWashTestMain
         where convert(date, dateandtime, 103) >= @sDate and convert(date, dateandtime, 103) <= @eDate
         group by sCode, UnitID order by sCode`
      );

    const totMap = new Map<number, number>();
    for (const r of totRes.recordset) {
      totMap.set(Number(r.UnitID), Number(r.TotCount));
    }

    const unitTotals = units.map((u) => totMap.get(Number(u.PartyID)) ?? null);

    res.json({
      units,
      rows,
      unitTotals,
      grandTotals: {
        fail: totFail,
        mPass: totMarg,
        pass: totPass,
        total: totFail + totMarg + totPass,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ===== LAB TEST DASHBOARD (Same date x process matrix as Wash Test Dashboard) =====

function getLabResultColor(results: string[]): string {
  if (results.some((r) => r === 'Failed')) return '#FF9999';
  if (results.some((r) => r.startsWith('Pass with'))) return 'Yellow';
  if (results.some((r) => r === 'Passed/Accepted')) return '#33CC33';
  return 'White';
}

router.get('/lab', async (req: Request, res: Response) => {
  try {
    const sDateRaw = String(req.query.sDate || '');
    const eDateRaw = String(req.query.eDate || '');
    const sDate = new Date(sDateRaw);
    const eDate = new Date(eDateRaw);

    if (isNaN(sDate.getTime()) || isNaN(eDate.getTime())) {
      return res.status(400).json({ error: 'Invalid sDate or eDate' });
    }

    const start = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate());
    const end = new Date(eDate.getFullYear(), eDate.getMonth(), eDate.getDate());
    const sDateStr = formatDateSql(start);
    const eDateStr = formatDateSql(end);

    const pool = await getPool();

    // Fetch all Lab Test rows in the date range grouped by Buyer (TableBuyOrdMain -> MasterParty)
    const dataRes = await pool
      .request()
      .input('sDate', sql.VarChar(10), sDateStr)
      .input('eDate', sql.VarChar(10), eDateStr)
      .query(`
        SELECT
          m.LabEnno,
          Convert(varchar(10), convert(date, l.ReceiptDate), 120) as DateSql,
          p.PartyId as BuyerId,
          p.PartyName as BuyerName,
          l.LResult
        FROM TableRsFabQualityMain m
        INNER JOIN TableRsFabQualitySubLab l ON m.LabEnno = l.LabEnno
        INNER JOIN TableBuyOrdMain b ON m.Foid = b.FoId
        INNER JOIN MasterParty p ON b.PartyId = p.PartyId
        WHERE convert(date, l.ReceiptDate) >= @sDate
          AND convert(date, l.ReceiptDate) <= @eDate
      `);

    // Distinct buyers present in this date range
    const buyerMap = new Map<number, string>();
    for (const r of dataRes.recordset) {
      buyerMap.set(Number(r.BuyerId), String(r.BuyerName));
    }
    const units = Array.from(buyerMap.entries())
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([PartyID, sCode]) => ({ PartyID, sCode }));

    const rows: Array<{
      dateSql: string;
      dateLabel: string;
      cells: Array<{ unitId: number; count: number | null; color: string }>;
      fail: number;
      mPass: number;
      pass: number;
      total: number;
    }> = [];

    let totFail = 0;
    let totMarg = 0;
    let totPass = 0;

    const cur = new Date(end);
    while (cur >= start) {
      const dateSql = formatDateSql(cur);
      const dayRecords = dataRes.recordset.filter((r: any) => r.DateSql === dateSql);

      const cells = units.map((u) => {
        const buyerRecords = dayRecords.filter((r: any) => Number(r.BuyerId) === u.PartyID);
        if (buyerRecords.length === 0) {
          return { unitId: u.PartyID, count: null, color: 'White' };
        }
        const uniqueEnnos = new Set(buyerRecords.map((r: any) => r.LabEnno));
        const results = buyerRecords.map((r: any) => String(r.LResult || ''));
        return {
          unitId: u.PartyID,
          count: uniqueEnnos.size,
          color: getLabResultColor(results),
        };
      });

      // Count distinct LabEnno per result on this date
      const seenEnno = new Map<number, string>();
      for (const r of dayRecords) {
        seenEnno.set(Number(r.LabEnno), String(r.LResult || ''));
      }
      let fail = 0;
      let mPass = 0;
      let pass = 0;
      for (const resName of seenEnno.values()) {
        if (resName === 'Failed') {
          fail++;
          totFail++;
        } else if (resName.startsWith('Pass with')) {
          mPass++;
          totMarg++;
        } else if (resName === 'Passed/Accepted') {
          pass++;
          totPass++;
        }
      }

      rows.push({
        dateSql,
        dateLabel: formatDateLabel(cur),
        cells,
        fail,
        mPass,
        pass,
        total: fail + mPass + pass,
      });

      cur.setDate(cur.getDate() - 1);
    }

    const unitTotals = units.map((u) => {
      const uniqueEnnos = new Set(
        dataRes.recordset
          .filter((r: any) => Number(r.BuyerId) === u.PartyID)
          .map((r: any) => r.LabEnno)
      );
      return uniqueEnnos.size > 0 ? uniqueEnnos.size : null;
    });

    res.json({
      units,
      rows,
      unitTotals,
      grandTotals: {
        fail: totFail,
        mPass: totMarg,
        pass: totPass,
        total: totFail + totMarg + totPass,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
