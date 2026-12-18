import { Router, Request, Response } from 'express';
import sql from 'mssql';
import fs from 'fs';
import { getPool, WASH_IMG_DIR } from './server';

// ===== REPORT SCREEN (From VB: WashTestReport.aspx.vb) =====

const router = Router();

// ===== LAB TEST REPORT (From LabRpt.rpt SQL query) =====
// Note: Registered before '/:reportNo' so '/api/report/lab/:labEnno' matches first.
router.get('/lab/:labEnno', async (req: Request, res: Response) => {
  try {
    const labEnno = Number(req.params.labEnno || 0);
    if (!labEnno) {
      return res.status(400).json({ error: 'Invalid LabEnno' });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input('labEnno', sql.Int, labEnno)
      .query(`
        SELECT
          TableRsFabQualityMain.LabEnno,
          MasterFo.FoNo,
          TableRsFabQualitySubLab.GsmReq, TableRsFabQualitySubLab.GsmBW, TableRsFabQualitySubLab.GsmAW,
          TableRsFabQualitySubLab.DiaReq, TableRsFabQualitySubLab.DiaBW, TableRsFabQualitySubLab.DiaAW,
          TableRsFabQualitySubLab.TotalQty,
          TableRsFabQualitySubLab.BWDryReq, TableRsFabQualitySubLab.BWDryFou,
          TableRsFabQualitySubLab.BWWetReq, TableRsFabQualitySubLab.BWWetFou,
          TableRsFabQualitySubLab.AWDryFou, TableRsFabQualitySubLab.AWWetFou,
          TableRsFabQualitySubLab.WashStainReq, TableRsFabQualitySubLab.WashAcetate, TableRsFabQualitySubLab.WashCotton,
          TableRsFabQualitySubLab.WashPolymide, TableRsFabQualitySubLab.WashPoly, TableRsFabQualitySubLab.WashAcrylic,
          TableRsFabQualitySubLab.WashWool, TableRsFabQualitySubLab.WashChangeReq, TableRsFabQualitySubLab.WashChangeFou,
          TableRsFabQualitySubLab.WashCrossStReq, TableRsFabQualitySubLab.WashCrossStFound,
          TableRsFabQualitySubLab.AcidStainReq, TableRsFabQualitySubLab.AcidAcetate, TableRsFabQualitySubLab.AcidCotton,
          TableRsFabQualitySubLab.AcidPolymide, TableRsFabQualitySubLab.AcidPoly, TableRsFabQualitySubLab.AcidAcrylic,
          TableRsFabQualitySubLab.AcidWool, TableRsFabQualitySubLab.AcidChangeReq, TableRsFabQualitySubLab.AcidChangeFou,
          TableRsFabQualitySubLab.WatStainReq, TableRsFabQualitySubLab.WatAcetate, TableRsFabQualitySubLab.WatCotton,
          TableRsFabQualitySubLab.WatPolymide, TableRsFabQualitySubLab.WatPoly, TableRsFabQualitySubLab.WatAcrylic,
          TableRsFabQualitySubLab.WatWool, TableRsFabQualitySubLab.WatChangeReq, TableRsFabQualitySubLab.WatChangeFou,
          TableRsFabQualitySubLab.SalaivaStainReq, TableRsFabQualitySubLab.SalaivaAcetate, TableRsFabQualitySubLab.SalaivaCotton,
          TableRsFabQualitySubLab.SalaivaPolymide, TableRsFabQualitySubLab.SalaivaPoly, TableRsFabQualitySubLab.SalaivaAcrylic,
          TableRsFabQualitySubLab.SalaivaWool, TableRsFabQualitySubLab.SalaivaChangeReq, TableRsFabQualitySubLab.SalaivaChangeFou,
          TableRsFabQualitySubLab.Spirality1stReq, TableRsFabQualitySubLab.Spirality1stFou, TableRsFabQualitySubLab.Spirality5thFou,
          TableRsFabQualitySubLab.pHValueReq, TableRsFabQualitySubLab.pHValueFou,
          TableRsFabQualitySubLab.PillingReq, TableRsFabQualitySubLab.PillingFound,
          TableRsFabQualitySubLab.DimStab, TableRsFabQualitySubLab.DimStabReq,
          TableRsFabQualitySubLab.IstL1, TableRsFabQualitySubLab.IstL2, TableRsFabQualitySubLab.IstL3, TableRsFabQualitySubLab.IstL4,
          TableRsFabQualitySubLab.IstW1, TableRsFabQualitySubLab.IstW2, TableRsFabQualitySubLab.IstW3, TableRsFabQualitySubLab.IstW4,
          TableRsFabQualitySubLab.VthL1, TableRsFabQualitySubLab.VthL2, TableRsFabQualitySubLab.VthL3, TableRsFabQualitySubLab.VthL4,
          TableRsFabQualitySubLab.VthW1, TableRsFabQualitySubLab.VthW2, TableRsFabQualitySubLab.VthW3, TableRsFabQualitySubLab.VthW4,
          TableRsFabQualitySubLab.LResult, TableRsFabQualitySubLab.LComments,
          TableRsFabQualitySubLab.ReceiptDate, TableRsFabQualitySubLab.IssueDate,
          TableRsFabQualitySubLab.ColFab, TableRsFabQualitySubLab.PanelWash,
          TableRsFabQualitySubLab.KnitDia, TableRsFabQualitySubLab.RollNo,
          TableRsFabQualitySubLab.Width1, TableRsFabQualitySubLab.BatchNo,
          TableRsFabQualitySubLab.ContentReq, TableRsFabQualitySubLab.ContentAct,
          TableRsFabQualitySubLab.PrintType,
          TableRsFabQualitySub.IssueNo, TableRsFabQualitySub.ReceiptNo,
          MasterEmployee.EmployeeName as PreparedByName,
          MasterEmployee_2.EmployeeName as ApprovedByName,
          MasterProcess.ProcessName,
          MasterParty_1.PartyName as PartyName,
          MasterParty.PartyName as BuyerName,
          MasterStyle.StyleName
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
        WHERE TableRsFabQualityMain.LabEnno = @labEnno
      `);

    res.json({
      row: result.recordset[0] || null,
      subRows: result.recordset,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// From VB: WashReport & subReport
router.get('/:reportNo', async (req: Request, res: Response) => {
  try {
    const enno = Number(req.params.reportNo || 0);
    if (!enno) {
      return res.status(400).json({ error: 'Invalid ReportNo' });
    }

    // Find garment image in WashImg/ containing "<enno>-"
    let imgFile = '';
    if (fs.existsSync(WASH_IMG_DIR)) {
      const files = fs.readdirSync(WASH_IMG_DIR);
      for (const file of files) {
        if (file.startsWith(`${enno}-`)) {
          imgFile = file;
        }
      }
    }

    const pool = await getPool();
    const [mainRes, careRes, subRes] = await Promise.all([
      pool
        .request()
        .input('enno', sql.Int, enno)
        .query('select * from forViewWashTestMain where TestReportEnno = @enno'),
      pool
        .request()
        .input('enno', sql.Int, enno)
        .query('select * from tablewashtestcaresub where testReportEnno = @enno'),
      pool
        .request()
        .input('enno', sql.Int, enno)
        .query('select * from tableWashTestSub where TestReportEnno = @enno'),
    ]);

    // Prepared By (display only): the user who logged in and entered this report (TableWashTestMain.PrepBy)
    let preparedBy = '';
    try {
      const prepRes = await pool
        .request()
        .input('enno', sql.Int, enno)
        .query(
          `select e.EmployeeName
           from TableWashTestMain w
           inner join MasterEmployee e on e.EmployeeID = w.PrepBy
           where w.TestReportEnno = @enno`
        );
      preparedBy = String(prepRes.recordset[0]?.EmployeeName ?? '');
    } catch {
      // Display-only field: never block the report if the name cannot be read
      preparedBy = '';
    }

    // Two-level approval status (display only). AppFlag = Verified stage (final, also the old single approval),
    // so an old approved report counts as both Checked and Verified.
    let verifiedApproved = false;
    let checkedApproved = false;
    try {
      const apprRes = await pool
        .request()
        .input('enno', sql.Int, enno)
        .query(
          `select isnull(AppFlag, 0) as AppFlag, isnull(CheckedAppFlag, 0) as CheckedAppFlag
           from TableWashTestMain where TestReportEnno = @enno`
        );
      const a = apprRes.recordset[0];
      verifiedApproved = Number(a?.AppFlag ?? 0) > 0;
      checkedApproved = verifiedApproved || Number(a?.CheckedAppFlag ?? 0) > 0;
    } catch {
      verifiedApproved = false;
      checkedApproved = false;
    }

    res.json({
      main: mainRes.recordset[0] || null,
      careLabels: careRes.recordset,
      subRows: subRes.recordset,
      imgFile,
      preparedBy,
      checkedApproved,
      verifiedApproved,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
