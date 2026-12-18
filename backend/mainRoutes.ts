import { Router, Request, Response } from 'express';
import sql from 'mssql';
import { getPool } from './server';

// ===== MAIN SCREEN (From VB: WashTestReportMain.aspx.vb) =====

const router = Router();

// Format Date as yyyy-MM-dd
function formatDateSql(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// Two-level approval status for the grid.
// AppFlag = Verified stage (final; it is also the old single approval, so an old approved report counts as both stages done).
// CheckedAppFlag = Checked stage. VerifiedBy = employee chosen as Verified By on the report.
async function attachApproval(pool: any, rows: any[]): Promise<any[]> {
  const ids = rows.map((r) => Number(r.TestReportEnno)).filter((n) => Number.isInteger(n));
  if (ids.length === 0) return rows;
  const extra = await pool
    .request()
    .query(
      `select TestReportEnno, isnull(AppFlag, 0) as AppFlag, isnull(CheckedAppFlag, 0) as CheckedAppFlag, VerifiedBy
       from TableWashTestMain where TestReportEnno in (${ids.join(',')})`
    );
  const map = new Map<number, any>();
  for (const e of extra.recordset) map.set(Number(e.TestReportEnno), e);
  return rows.map((r) => {
    const e = map.get(Number(r.TestReportEnno));
    const verified = Number(e?.AppFlag ?? 0) > 0;
    return {
      ...r,
      VerifiedApproved: verified,
      CheckedApproved: verified || Number(e?.CheckedAppFlag ?? 0) > 0,
      VerifiedById: e?.VerifiedBy === null || e?.VerifiedBy === undefined ? null : Number(e.VerifiedBy),
    };
  });
}

// SENTHIL KUMAR M - can always give the final (Verified) approval
const FINAL_APPROVER_ID = 59;

// Quality Team = Department 11 (QAD DEPT), live employees only
async function isQualityMember(pool: any, userId: number): Promise<boolean> {
  if (!userId) return false;
  const r = await pool
    .request()
    .input('uid', sql.Int, userId)
    .query("select 1 as ok from forMasterEmployee where EmployeeId = @uid and DepartmentId = 11 and EmpStatus = 'Live'");
  return r.recordset.length > 0;
}

// From VB: form1_Init (loads unit dropdown)
router.get('/units', async (_req: Request, res: Response) => {
  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .query('Select sCode, PartyID From forWashTestUnit order by sCode');
    res.json({ units: result.recordset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Buyers with Wash Test reports created in the last 2 months
router.get('/buyers', async (_req: Request, res: Response) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(
      `SELECT DISTINCT Buyername
       FROM ForViewWashTestMain
       WHERE convert(date, dateandtime, 103) >= convert(date, dateadd(month, -2, getdate()))
         AND isnull(Buyername, '') <> ''
       ORDER BY Buyername`
    );
    res.json({ buyers: result.recordset.map((r: any) => String(r.Buyername)) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// From VB: form1_Init (initial load when sDate & UnitID are passed in URL)
router.get('/init', async (req: Request, res: Response) => {
  try {
    const userId = Number(req.query.Userid || 0);
    const sDateRaw = String(req.query.sDate || '');
    const unitIdRaw = req.query.UnitID;

    if (!sDateRaw || unitIdRaw === undefined || unitIdRaw === '') {
      return res.json({ rows: [] });
    }

    const parsedDate = new Date(sDateRaw);
    const unitId = Number(unitIdRaw);
    if (isNaN(parsedDate.getTime()) || isNaN(unitId)) {
      return res.json({ rows: [] });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input('UserId', sql.Int, userId)
      .input('UnitID', sql.Int, unitId)
      .input('sDate', sql.VarChar(10), formatDateSql(parsedDate))
      .query(
        `Select TestReportEnno, Convert(varchar(15), dateandtime) as Dateandtime, sCode, FoNo, Buyername, Stylename, OverAllRes, @UserId as Userid, AppFlag, Suggestion, Comments
         from ForViewWashTestMain
         where UnitID = @UnitID and convert(date, dateandtime, 103) = @sDate
         order by TestReportEnno desc`
      );

    res.json({ rows: await attachApproval(pool, result.recordset) });
  } catch (err: any) {
    // VB catches silently in form1_Init
    res.json({ rows: [] });
  }
});

// From VB: GetView_Click (filters list and populates Test No dropdown for delete/approve)
router.get('/list', async (req: Request, res: Response) => {
  try {
    const userId = Number(req.query.Userid || 0);
    const sDateRaw = String(req.query.sDate || '');
    const eDateRaw = String(req.query.eDate || '');
    const unit = String(req.query.unit || '');
    const resultFilter = String(req.query.result || 'ALL');
    const fono = String(req.query.fono || '');
    const buyer = String(req.query.buyer || '');
    const buyerIdRaw = req.query.buyerId;
    const buyerSelect = String(req.query.buyerSelect || '');

    const sDate = new Date(sDateRaw);
    const eDate = new Date(eDateRaw);
    if (isNaN(sDate.getTime()) || isNaN(eDate.getTime())) {
      return res.status(400).json({ error: 'Enter valid date ..' });
    }

    const sDateStr = formatDateSql(sDate);
    const eDateStr = formatDateSql(eDate);
    const pool = await getPool();

    if (unit === '' || unit === 'Select') {
      const reqMain = pool
        .request()
        .input('UserId', sql.Int, userId)
        .input('sDate', sql.VarChar(10), sDateStr)
        .input('eDate', sql.VarChar(10), eDateStr);

      let where = 'convert(date, dateandtime, 103) >= @sDate and convert(date, dateandtime, 103) <= @eDate';
      if (resultFilter !== 'ALL') {
        reqMain.input('resultFilter', sql.VarChar(50), resultFilter);
        where = `OverAllRes = @resultFilter and ${where}`;
      }
      if (fono !== '') {
        reqMain.input('fono', sql.VarChar(100), `%${fono}%`);
        where = `${where} and fono like @fono`;
      }
      if (buyer !== '') {
        reqMain.input('buyer', sql.VarChar(100), `%${buyer}%`);
        where = `${where} and Buyername like @buyer`;
      }
      if (buyerSelect !== '' && buyerSelect !== 'ALL' && buyerSelect !== 'Select') {
        reqMain.input('buyerSelect', sql.VarChar(200), buyerSelect);
        where = `${where} and Buyername = @buyerSelect`;
      }

      const mainRes = await reqMain.query(
        `Select TestReportEnno, Convert(varchar(15), dateandtime) as Dateandtime, sCode, FoNo, Buyername, Stylename, OverAllRes, @UserId as Userid, AppFlag, Suggestion, Comments
         from ForViewWashTestMain
         where ${where}
         order by TestReportEnno desc`
      );

      const delRes = await pool
        .request()
        .input('sDate', sql.VarChar(10), sDateStr)
        .input('eDate', sql.VarChar(10), eDateStr)
        .query(
          `Select TestReportEnno from ForViewWashTestMain
           where convert(date, dateandtime, 103) >= @sDate and convert(date, dateandtime, 103) <= @eDate
           order by TestReportEnno desc`
        );

      return res.json({
        rows: await attachApproval(pool, mainRes.recordset),
        testNos: delRes.recordset.map((r: any) => r.TestReportEnno),
      });
    } else {
      const unitLookup = await pool
        .request()
        .input('sCode', sql.VarChar(50), unit)
        .query('Select PartyID from MasterPartySub where sCode = @sCode');

      const unitId = unitLookup.recordset[0]?.PartyID;
      if (unitId === undefined) {
        return res.json({ rows: [], testNos: [] });
      }

      const reqMain = pool
        .request()
        .input('UserId', sql.Int, userId)
        .input('UnitID', sql.Int, unitId)
        .input('sDate', sql.VarChar(10), sDateStr)
        .input('eDate', sql.VarChar(10), eDateStr);

      let where = 'UnitID = @UnitID and convert(date, dateandtime, 103) >= @sDate and convert(date, dateandtime, 103) <= @eDate';
      if (resultFilter !== 'ALL') {
        reqMain.input('resultFilter', sql.VarChar(50), resultFilter);
        where = `OverAllRes = @resultFilter and ${where}`;
      }
      if (buyer !== '') {
        reqMain.input('buyer', sql.VarChar(100), `%${buyer}%`);
        where = `${where} and Buyername like @buyer`;
      }
      if (buyerSelect !== '' && buyerSelect !== 'ALL' && buyerSelect !== 'Select') {
        reqMain.input('buyerSelect', sql.VarChar(200), buyerSelect);
        where = `${where} and Buyername = @buyerSelect`;
      }
      // Note: VB Else branch does not apply Textfo filter (kept as is)

      const mainRes = await reqMain.query(
        `Select TestReportEnno, Convert(varchar(15), dateandtime) as Dateandtime, sCode, FoNo, Buyername, Stylename, OverAllRes, @UserId as Userid, AppFlag, Suggestion, Comments
         from ForViewWashTestMain
         where ${where}
         order by TestReportEnno desc`
      );

      const delRes = await pool
        .request()
        .input('UnitID', sql.Int, unitId)
        .input('sDate', sql.VarChar(10), sDateStr)
        .input('eDate', sql.VarChar(10), eDateStr)
        .query(
          `Select TestReportEnno from ForViewWashTestMain
           where UnitID = @UnitID and convert(date, dateandtime, 103) >= @sDate and convert(date, dateandtime, 103) <= @eDate
           order by TestReportEnno desc`
        );

      return res.json({
        rows: await attachApproval(pool, mainRes.recordset),
        testNos: delRes.recordset.map((r: any) => r.TestReportEnno),
      });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// From VB: BtnDel_Click
router.post('/delete', async (req: Request, res: Response) => {
  try {
    const testReportEnno = String(req.body.testReportEnno || '');
    if (!testReportEnno || testReportEnno === 'Select') {
      return res.status(400).json({ error: 'Select Test No ..' });
    }

    const pool = await getPool();
    await pool
      .request()
      .input('TestReportEnno', sql.Int, Number(testReportEnno))
      .query('Update TableWashTestMain set delFlag = 1 where TestReportEnno = @TestReportEnno');

    res.json({ message: 'Test Detail Deleted...' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Can this user do the Checked approval? (live Quality Team member)
router.get('/can-check', async (req: Request, res: Response) => {
  try {
    const userId = Number(req.query.Userid || 0);
    const pool = await getPool();
    res.json({ canCheck: await isQualityMember(pool, userId) });
  } catch {
    res.json({ canCheck: false });
  }
});

// From VB: BtnApprove_Click - now two levels: Checked (Quality Team), then Verified (the chosen Verified By)
router.post('/approve', async (req: Request, res: Response) => {
  try {
    const testReportEnno = String(req.body.testReportEnno || '');
    const suggestion = String(req.body.suggestion || '');
    const userId = Number(req.body.userId || 0);
    const stage = String(req.body.stage || '');

    if (!testReportEnno || testReportEnno === 'Select') {
      return res.status(400).json({ error: 'Select Test No ..' });
    }
    if (stage !== 'checked' && stage !== 'verified') {
      return res.status(400).json({ error: 'Invalid approval stage..' });
    }
    if (!userId) {
      return res.status(400).json({ error: 'Invalid user..' });
    }

    const pool = await getPool();
    const enno = Number(testReportEnno);

    const cur = await pool
      .request()
      .input('TestReportEnno', sql.Int, enno)
      .query(
        `select isnull(AppFlag, 0) as AppFlag, isnull(CheckedAppFlag, 0) as CheckedAppFlag, VerifiedBy, isnull(delFlag, 0) as delFlag
         from TableWashTestMain where TestReportEnno = @TestReportEnno`
      );
    const t = cur.recordset[0];
    if (!t || Number(t.delFlag) > 0) {
      return res.status(404).json({ error: 'Test No not found..' });
    }

    const verifiedDone = Number(t.AppFlag) > 0; // also covers old single approvals
    const checkedDone = verifiedDone || Number(t.CheckedAppFlag) > 0;

    // Match VB Format(Now, "yyyy-MM-dd hh:mm:ss")
    const now = new Date();
    const hours12 = String(now.getHours() % 12 || 12).padStart(2, '0');
    const appDateStr = `${formatDateSql(now)} ${hours12}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

    if (stage === 'checked') {
      if (checkedDone) {
        return res.status(400).json({ error: `Test No:${testReportEnno}  already Checked..` });
      }
      if (!(await isQualityMember(pool, userId))) {
        return res.status(403).json({ error: 'Only Quality Team members can approve the Checked stage..' });
      }
      await pool
        .request()
        .input('Suggestion', sql.VarChar(500), suggestion)
        .input('By', sql.Int, userId)
        .input('Dt', sql.VarChar(30), appDateStr)
        .input('TestReportEnno', sql.Int, enno)
        .query(
          `Update TableWashTestMain set
             Suggestion = case when @Suggestion <> '' then @Suggestion else Suggestion end,
             CheckedAppFlag = 1, CheckedAppBy = @By, CheckedAppDate = @Dt
           where TestReportEnno = @TestReportEnno`
        );
      return res.json({ message: `Test No:${testReportEnno}  Checked...` });
    }

    // stage === 'verified'
    if (verifiedDone) {
      return res.status(400).json({ error: `Test No:${testReportEnno}  already Verified..` });
    }
    if (!checkedDone) {
      return res.status(400).json({ error: 'Checked approval is pending. Verify only after Checked..' });
    }
    // Final approval: the person chosen as Verified By on the report, or Senthil Kumar M (EmployeeId 59) who can always give the final approval
    const isChosenVerifier = t.VerifiedBy !== null && t.VerifiedBy !== undefined && Number(t.VerifiedBy) === userId;
    if (!isChosenVerifier && userId !== FINAL_APPROVER_ID) {
      return res.status(403).json({ error: 'Only the person selected as Verified By on this report (or the final approver) can approve the Verified stage..' });
    }
    await pool
      .request()
      .input('Suggestion', sql.VarChar(500), suggestion)
      .input('AppBy', sql.Int, userId)
      .input('AppDate', sql.VarChar(30), appDateStr)
      .input('TestReportEnno', sql.Int, enno)
      .query(
        `Update TableWashTestMain set
           Suggestion = case when @Suggestion <> '' then @Suggestion else Suggestion end,
           AppFlag = 1, AppBy = @AppBy, AppDate = @AppDate
         where TestReportEnno = @TestReportEnno`
      );
    res.json({ message: `Test No:${testReportEnno}  Verified...` });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ===== LAB TEST LIST (From LabRpt.rpt SQL query) =====

router.get('/lab-list', async (req: Request, res: Response) => {
  try {
    const sDateRaw = String(req.query.sDate || '');
    const eDateRaw = String(req.query.eDate || '');
    const resultFilter = String(req.query.result || 'ALL');
    const fono = String(req.query.fono || '');
    const buyer = String(req.query.buyer || '');
    const buyerIdRaw = req.query.buyerId;
    const buyerSelect = String(req.query.buyerSelect || '');
    const processIdRaw = req.query.processId;
    const latestOnly = String(req.query.latest || '') === '1';

    const pool = await getPool();
    const request = pool.request();

    let where = '1=1';
    if (!latestOnly && sDateRaw && eDateRaw) {
      const sDate = new Date(sDateRaw);
      const eDate = new Date(eDateRaw);
      if (isNaN(sDate.getTime()) || isNaN(eDate.getTime())) {
        return res.status(400).json({ error: 'Enter valid date ..' });
      }
      request.input('sDate', sql.VarChar(10), formatDateSql(sDate));
      request.input('eDate', sql.VarChar(10), formatDateSql(eDate));
      where += ' and convert(date, TableRsFabQualitySubLab.ReceiptDate) >= @sDate and convert(date, TableRsFabQualitySubLab.ReceiptDate) <= @eDate';
    }

    if (buyerIdRaw !== undefined && buyerIdRaw !== '') {
      request.input('buyerId', sql.Int, Number(buyerIdRaw));
      where += ' and TableBuyOrdMain.PartyId = @buyerId';
    }
    if (processIdRaw !== undefined && processIdRaw !== '') {
      request.input('processId', sql.Int, Number(processIdRaw));
      where += ' and TableRsFabQualitySub.Processid = @processId';
    }

    if (resultFilter !== '' && resultFilter !== 'ALL') {
      if (resultFilter === 'FAIL') {
        where += " and TableRsFabQualitySubLab.LResult = 'Failed'";
      } else if (resultFilter === 'PASS') {
        where += " and TableRsFabQualitySubLab.LResult = 'Passed/Accepted'";
      } else if (resultFilter === 'MARGINAL PASS') {
        where += " and TableRsFabQualitySubLab.LResult like 'Pass with%'";
      } else {
        request.input('resultFilter', sql.VarChar(100), resultFilter);
        where += ' and TableRsFabQualitySubLab.LResult = @resultFilter';
      }
    }

    if (fono !== '') {
      request.input('fono', sql.VarChar(100), `%${fono}%`);
      where += ' and MasterFo.FoNo like @fono';
    }

    if (buyer !== '') {
      request.input('buyer', sql.VarChar(100), `%${buyer}%`);
      where += ' and MasterParty.PartyName like @buyer';
    }

    const topClause = latestOnly ? 'TOP 50' : 'TOP 200';
    const queryRes = await request.query(`
      SELECT ${topClause}
        TableRsFabQualityMain.LabEnno,
        Convert(varchar(15), TableRsFabQualitySubLab.ReceiptDate, 106) as ReceiptDate,
        MasterFo.FoNo,
        MasterParty.PartyName as BuyerName,
        MasterStyle.StyleName,
        MasterParty_1.PartyName as PartyName,
        MasterProcess.ProcessName,
        TableRsFabQualitySubLab.LResult,
        TableRsFabQualitySubLab.LComments
      FROM TableRsFabQualityMain
      INNER JOIN TableRsFabQualitySubLab
        ON TableRsFabQualityMain.LabEnno = TableRsFabQualitySubLab.LabEnno
      INNER JOIN TableRsFabQualitySub
        ON TableRsFabQualityMain.LabEnno = TableRsFabQualitySub.LabEnno
      INNER JOIN MasterEmployee
        ON TableRsFabQualityMain.PreparedBy = MasterEmployee.EmployeeId
      INNER JOIN TableBuyOrdMain
        ON TableRsFabQualityMain.Foid = TableBuyOrdMain.FoId
      INNER JOIN MasterFo
        ON TableRsFabQualityMain.Foid = MasterFo.FoId
      LEFT OUTER JOIN MasterEmployee MasterEmployee_2
        ON TableRsFabQualityMain.ApvBy = MasterEmployee_2.EmployeeId
      INNER JOIN MasterParty MasterParty_1
        ON TableRsFabQualitySub.PartyId = MasterParty_1.PartyId
      INNER JOIN MasterParty
        ON TableBuyOrdMain.PartyId = MasterParty.PartyId
      INNER JOIN MasterStyle
        ON TableBuyOrdMain.StyleId = MasterStyle.StyleId
      INNER JOIN MasterProcess
        ON TableRsFabQualitySub.Processid = MasterProcess.ProcessId
      WHERE ${where}
      ORDER BY TableRsFabQualityMain.LabEnno DESC
    `);

    res.json({ rows: queryRes.recordset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
