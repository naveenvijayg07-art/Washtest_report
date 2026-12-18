import { Router, Request, Response } from 'express';
import sql from 'mssql';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { getPool, WASH_IMG_DIR } from './server';
import { computeOverallResults } from './washRules';

// ===== ENTRY SCREEN (From VB: WashTestReportEntry.aspx.vb) =====

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// Format Date as yyyy-MM-dd 00:00:00
function formatDateTimeSql(dateStr: string): string {
  const d = new Date(dateStr);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} 00:00:00`;
}

// From VB: BtnNewEntry_Click & GetData
router.get('/init', async (_req: Request, res: Response) => {
  try {
    const pool = await getPool();
    const [unitRes, fonoRes, careRes] = await Promise.all([
      pool.request().query('select sCode From forWashTestUnit order by sCode'),
      pool.request().query("select Fono from ForRsBuyerorderdetailsmain where sts='Running' order by Fono"),
      pool.request().query('Select CareInsId, CareIns from MasterCare where CareInsId >= 55 Order by CareInsid'),
    ]);

    const careLabels = careRes.recordset.map((r: any) => ({
      pictureId: r.CareInsId,
      careIns: r.CareIns,
      pictureUrl: `/CareIns/${r.CareInsId}.jpg`,
    }));

    res.json({
      units: unitRes.recordset.map((r: any) => r.sCode),
      fonos: fonoRes.recordset.map((r: any) => r.Fono),
      careLabels,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// From VB: ComboUnit_SelectedIndexChanged
router.get('/unit-details', async (req: Request, res: Response) => {
  try {
    const unit = String(req.query.unit || '');
    const userId = Number(req.query.userId || 0);
    const pool = await getPool();

    const [contactRes, checkedRes, verifiedRes] = await Promise.all([
      pool
        .request()
        .input('sCode', sql.VarChar(50), unit)
        .query(
          'Select Employeename from employeeview where NewOurUnit in (select partyName from forWashTestUnit where sCode = @sCode)'
        ),
      // Checked By = Quality Team (Department 11 - QAD DEPT), live employees only
      pool
        .request()
        .query(
          "Select EmployeeName, EmployeeID from forMasterEmployee where DepartmentId = 11 and EmpStatus = 'Live' order by EmployeeName"
        ),
      pool
        .request()
        .query('Select EmployeeName, EmployeeID from forMasterEmployee where PayrollEmpno in (1111)'),
    ]);

    res.json({
      contacts: contactRes.recordset.map((r: any) => r.Employeename),
      checkedByList: checkedRes.recordset,
      verifiedByList: verifiedRes.recordset,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// From VB: ComboContact_SelectedIndexChanged
router.get('/contact-mobile', async (req: Request, res: Response) => {
  try {
    const contactName = String(req.query.contactName || '');
    const pool = await getPool();
    const result = await pool
      .request()
      .input('Employeename', sql.VarChar(200), contactName)
      .query('Select ContactNumber from MasterEmployee where Employeename = @Employeename');

    res.json({ mobile: result.recordset[0]?.ContactNumber ?? '' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// From VB: comboFono_SelectedIndexChanged
router.get('/fono-details', async (req: Request, res: Response) => {
  try {
    const fono = String(req.query.fono || '');
    const pool = await getPool();

    const [styleRes, colorRes, sizeRes] = await Promise.all([
      pool
        .request()
        .input('Fono', sql.VarChar(100), fono)
        .query('select fono, Buyername, Stylename, ColStylename from ForFoBuyStyleView where Fono = @Fono'),
      pool
        .request()
        .input('Fono', sql.VarChar(100), fono)
        .query(
          `Select Colourname from MasterColour
           where Colourid in (
             select Colourid from TableBuyordsub
             where buyordenno in (
               select Buyordenno from tablebuyordmain
               where sts='Running' and Foid in (select Foid from masterfo where Fono = @Fono)
             )
           ) order by Colourname`
        ),
      pool
        .request()
        .input('Fono', sql.VarChar(100), fono)
        .query(
          `Select Sizename from MasterSize
           where Sizeid in (
             select Sizeid from TableBuyordsub
             where buyordenno in (
               select Buyordenno from tablebuyordmain
               where sts='Running' and Foid in (select Foid from masterfo where Fono = @Fono)
             )
           ) order by Sizename`
        ),
    ]);

    const row = styleRes.recordset[0];
    res.json({
      buyer: row ? String(row.Buyername || '').toUpperCase() : '',
      style: row ? String(row.Stylename || '') : '',
      endUse: row ? String(row.ColStylename || '') : '',
      colors: colorRes.recordset.map((r: any) => String(r.Colourname || '')),
      sizes: sizeRes.recordset.map((r: any) => String(r.Sizename || '')),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// From VB: BtnSubmit_Click
router.post('/submit', upload.single('image'), async (req: Request, res: Response) => {
  try {
    const body = req.body;
    const userId = Number(body.userId || 0);

    if (!req.file) {
      return res.status(400).json({ error: 'Browse Image ( size < 100kb )..' });
    }
    const fileSizeKb = req.file.size / 1024;
    if (fileSizeKb > 100) {
      return res.status(400).json({ error: 'Image size should be less than 100kb..' });
    }

    const pool = await getPool();

    const [colorRes, foRes, sizeRes, unitRes, empRes, verRes, chkRes] = await Promise.all([
      pool.request().input('Colourname', sql.VarChar(100), body.color).query('Select Colourid from MasterColour where Colourname = @Colourname'),
      pool.request().input('FoNo', sql.VarChar(100), body.fono).query('Select Foid from Masterfo where FoNo = @FoNo'),
      pool.request().input('Sizename', sql.VarChar(100), body.size).query('Select Sizeid from MasterSize where Sizename = @Sizename'),
      pool.request().input('sCode', sql.VarChar(50), body.unit).query('Select partyid from forWashTestUnit where sCode = @sCode'),
      pool.request().input('Employeename', sql.VarChar(200), body.contact).query('Select EmployeeID from MasterEmployee where Employeename = @Employeename'),
      pool.request().input('Employeename', sql.VarChar(200), body.verifiedBy).query('Select EmployeeID from MasterEmployee where Employeename = @Employeename'),
      // Checked By must be a live Quality Team member (Department 11)
      pool
        .request()
        .input('Employeename', sql.VarChar(200), body.checkedBy)
        .query("Select EmployeeID from forMasterEmployee where EmployeeName = @Employeename and DepartmentId = 11 and EmpStatus = 'Live'"),
    ]);

    const colorId = colorRes.recordset[0]?.Colourid;
    const foId = foRes.recordset[0]?.Foid;
    const sizeId = sizeRes.recordset[0]?.Sizeid;
    const unitId = unitRes.recordset[0]?.partyid;
    const empId = empRes.recordset[0]?.EmployeeID;
    // CheckedBy is the Quality Team member selected on the screen (replaces Ticket 34349: CheckedBy = UserId)
    const checkedBy = String(chkRes.recordset[0]?.EmployeeID ?? '');
    const verifiedBy = String(verRes.recordset[0]?.EmployeeID ?? '');

    if (!checkedBy) {
      return res.status(400).json({ error: 'Select a valid Checked By (Quality Team member)..' });
    }

    // Server-side required checks (same rules the screen applies)
    if (unitId === undefined || foId === undefined || colorId === undefined || sizeId === undefined) {
      return res.status(400).json({ error: 'Select valid Unit, Fono, Colour and Size..' });
    }
    if (empId === undefined || !verifiedBy) {
      return res.status(400).json({ error: 'Select Person.' });
    }
    const isDate = (v: any) => String(v ?? '').trim() !== '' && !isNaN(new Date(String(v)).getTime());
    if (!isDate(body.subDate) || !isDate(body.compDate) || !isDate(body.prdnDate)) {
      return res.status(400).json({ error: 'Enter valid date ..' });
    }
    {
      const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const todayD = dayStart(new Date());
      const subD = dayStart(new Date(String(body.subDate)));
      const compD = dayStart(new Date(String(body.compDate)));
      if (subD > todayD || compD > todayD || subD > compD) {
        return res.status(400).json({ error: 'Select valid date ..' });
      }
    }
    if (String(body.quantity ?? '').trim() === '' || isNaN(Number(body.quantity))) {
      return res.status(400).json({ error: 'Quantity is blank, please check..' });
    }

    if (checkedBy === verifiedBy) {
      return res.status(400).json({ error: 'Checker and verifier should not be same..' });
    }

    const dimRows = JSON.parse(body.dimRows || '[]') as Array<{
      headType: string;
      buyReq: string;
      bw: string;
      aw: string;
      perc: string;
      result: string;
    }>;

    const washResults = [
      String(body.wash1 || ''),
      String(body.wash2 || ''),
      String(body.wash3 || ''),
      String(body.wash4 || ''),
      String(body.wash5 || ''),
    ];

    const overall = computeOverallResults({
      dimResults: dimRows.map((r) => r.result),
      dryRes: String(body.dryRes || ''),
      wetDarkRes: String(body.wetDarkRes || ''),
      washResults,
      colorRes: String(body.colorRes || ''),
      spRes: String(body.spRes || ''),
    });

    const aowRemark = `${body.oneWashRemark || ''} ${body.oneWashText || ''}`;

    // Everything below is saved in ONE transaction: if any part fails nothing is left half-saved.
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
    const insRes = await new sql.Request(tx)
      .input('PrepBy', sql.Int, userId)
      .input('UnitId', sql.Int, unitId)
      .input('ContactPerson', sql.Int, empId)
      .input('MobileNo', sql.VarChar(50), String(body.mobile || ''))
      .input('Foid', sql.Int, foId)
      .input('Colourid', sql.Int, colorId)
      .input('Sizeid', sql.Int, sizeId)
      .input('SamSubDate', sql.VarChar(30), formatDateTimeSql(body.subDate))
      .input('TestCompDate', sql.VarChar(30), formatDateTimeSql(body.compDate))
      .input('ProductionDate', sql.VarChar(30), formatDateTimeSql(body.prdnDate))
      .input('ColChange', sql.VarChar(100), String(body.colorChange || ''))
      .input('SpDev', sql.Float, Number(body.spDev || 0))
      .input('SpWL', sql.Float, Number(body.spWL || 0))
      .input('SpPerc', sql.Float, Number(body.spPerc || 0))
      .input('dRes', sql.VarChar(30), overall.dRes)
      .input('SpRes', sql.VarChar(30), String(body.spRes || ''))
      .input('ApperanceAW', sql.VarChar(30), String(body.wash1 || ''))
      .input('overallRes', sql.VarChar(30), overall.overRes)
      .input('OutpQty', sql.Float, Number(body.quantity || 0))
      .input('CheckedBy', sql.Int, Number(checkedBy))
      .input('VerifiedBy', sql.Int, Number(verifiedBy))
      .input('Comments', sql.VarChar(500), String(body.comments || ''))
      .input('CfRes', sql.VarChar(30), overall.cRes)
      .input('DryGrade', sql.VarChar(20), String(body.dryGrade || ''))
      .input('DryRes', sql.VarChar(30), String(body.dryRes || ''))
      .input('WetDarkGrade', sql.VarChar(20), String(body.wetDarkGrade || ''))
      .input('WetDarkRes', sql.VarChar(30), String(body.wetDarkRes || ''))
      .input('WetLightGrade', sql.VarChar(20), String(body.wetLightGrade || ''))
      .input('WetLightRes', sql.VarChar(30), String(body.wetLightRes || ''))
      .input('PillingGrade', sql.VarChar(50), overall.pill)
      .input('PillingRes', sql.VarChar(30), overall.pillRes)
      .input('aowRemark', sql.VarChar(500), aowRemark)
      .input('ColorRes', sql.VarChar(30), String(body.colorRes || ''))
      .input('Condition', sql.VarChar(100), String(body.condition || ''))
      .input('DimTest', sql.VarChar(100), String(body.dimTest || ''))
      .input('SpTest', sql.VarChar(100), String(body.spTest || ''))
      .input('RubTest', sql.VarChar(100), String(body.rubTest || ''))
      .input('Wash2', sql.VarChar(30), String(body.wash2 || ''))
      .input('Wash3', sql.VarChar(30), String(body.wash3 || ''))
      .input('Wash4', sql.VarChar(30), String(body.wash4 || ''))
      .input('Wash5', sql.VarChar(30), String(body.wash5 || ''))
      .input('WashRes', sql.VarChar(30), overall.wash)
      .query(
        `insert into TableWashTestMain(
          PrepBy, UnitId, ContactPerson, MobileNo, Foid, Colourid, Sizeid,
          SamSubDate, TestCompDate, ProductionDate, ColChange, SpDev, SpWL, SpPerc,
          dRes, SpRes, ApperanceAW, overallRes, OutpQty, CheckedBy, VerifiedBy, Comments,
          CfRes, DryGrade, DryRes, WetDarkGrade, WetDarkRes, WetLightGrade, WetLightRes,
          PillingGrade, PillingRes, aowRemark, ColorRes, Condition, DimTest, SpTest, RubTest,
          Wash2, Wash3, Wash4, Wash5, WashRes
        ) values (
          @PrepBy, @UnitId, @ContactPerson, @MobileNo, @Foid, @Colourid, @Sizeid,
          @SamSubDate, @TestCompDate, @ProductionDate, @ColChange, @SpDev, @SpWL, @SpPerc,
          @dRes, @SpRes, @ApperanceAW, @overallRes, @OutpQty, @CheckedBy, @VerifiedBy, @Comments,
          @CfRes, @DryGrade, @DryRes, @WetDarkGrade, @WetDarkRes, @WetLightGrade, @WetLightRes,
          @PillingGrade, @PillingRes, @aowRemark, @ColorRes, @Condition, @DimTest, @SpTest, @RubTest,
          @Wash2, @Wash3, @Wash4, @Wash5, @WashRes
        );
        select SCOPE_IDENTITY() as NewId`
      );

    // Report number of the row just inserted (identity); fall back to latest of this user inside the same transaction
    let enNo: number = Number(insRes.recordset?.[0]?.NewId || 0);
    if (!enNo) {
      const enNoRes = await new sql.Request(tx)
        .input('prepby', sql.Int, userId)
        .query('select max(TestReportEnno) as EnNo from TableWashTestMain where prepby = @prepby');
      enNo = Number(enNoRes.recordset[0]?.EnNo || 0);
    }
    if (!enNo) {
      throw new Error('Could not read the new Test Report number.');
    }

    // Insert non-zero BW rows into TableWashTestSub
    for (const row of dimRows) {
      if (Number(row.bw || 0) !== 0) {
        await new sql.Request(tx)
          .input('TestReportEnno', sql.Int, enNo)
          .input('HeadType', sql.VarChar(100), row.headType)
          .input('BuyReq', sql.Float, Number(row.buyReq || 0))
          .input('BW', sql.Float, Number(row.bw || 0))
          .input('AW', sql.Float, Number(row.aw || 0))
          .input('Perc', sql.Float, Number(row.perc || 0))
          .input('DRes', sql.VarChar(30), row.result)
          .query(
            'insert into TableWashTestSub(TestReportEnno, HeadType, BuyReq, BW, AW, Perc, DRes) values (@TestReportEnno, @HeadType, @BuyReq, @BW, @AW, @Perc, @DRes)'
          );
      }
    }

    // Save Care Label IDs
    const careIds = JSON.parse(body.careIds || '[]') as number[];
    for (const careId of careIds) {
      await new sql.Request(tx)
        .input('TestReportEnno', sql.Int, enNo)
        .input('CareInsID', sql.Int, Number(careId))
        .query('insert into TableWashTestCareSub(TestReportEnno, CareInsID) values (@TestReportEnno, @CareInsID)');
    }

    // Save image as <ReportNo>-<originalFileName> in WashImg/
    const safeBaseName = path.basename(req.file.originalname);
    const destName = `${enNo}-${safeBaseName}`;
    fs.writeFileSync(path.join(WASH_IMG_DIR, destName), req.file.buffer);

    try {
      await tx.commit();
    } catch (commitErr) {
      fs.rmSync(path.join(WASH_IMG_DIR, destName), { force: true });
      throw commitErr;
    }

    res.json({ message: 'Data Saved.', testReportEnno: enNo });
    } catch (txErr) {
      await tx.rollback().catch(() => {});
      throw txErr;
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
