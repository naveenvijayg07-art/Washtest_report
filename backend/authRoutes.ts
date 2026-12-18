import { Router, Request, Response } from 'express';
import sql from 'mssql';
import { getPool } from './server';

// ===== LOGIN (From VB: Login.aspx & Login.aspx.vb) =====

const router = Router();

// From VB: Login.aspx.vb -> fnDecrpt
export function fnDecrpt(valToDecrpt: string): string {
  if (!valToDecrpt) return '';
  const rndVal1 = valToDecrpt.charCodeAt(0);
  const rndVal2 = valToDecrpt.charCodeAt(valToDecrpt.length - 1);
  const inner =
    valToDecrpt.length >= 2
      ? valToDecrpt.slice(1, valToDecrpt.length - 1)
      : valToDecrpt;

  let strDeCry = '';
  for (let i = 0; i < inner.length; i++) {
    strDeCry = String.fromCharCode(inner.charCodeAt(i) - rndVal1 + rndVal2) + strDeCry;
  }
  return strDeCry;
}

// From VB: Login.aspx -> Validate_Form (using payrollempno instead of employeecode)
router.post('/login', async (req: Request, res: Response) => {
  try {
    const payrollEmpNo = String(req.body.userId || '').trim();
    const inputPassword = String(req.body.password || '');

    if (!payrollEmpNo) {
      return res.status(400).json({ error: 'Payroll Emp No is required.' });
    }

    const pool = await getPool();
    const empRes = await pool
      .request()
      .input('payrollempno', sql.VarChar(50), payrollEmpNo)
      .query(
        `select employeeid, employeecode, employeename, pass,
                isnull(AddPass,'') as AddPass, isnull(DynPass,'') as DynPass,
                Departmentid, isnull(payrollempno,0) as PEmpno,
                isnull(Seniormobile,0) as SMob, isnull(EmpStatus,'Left') as EmpStatus
         from masteremployee
         where payrollempno = @payrollempno`
      );

    if (empRes.recordset.length === 0) {
      return res.status(401).json({ error: 'Wrong Password!' });
    }

    const row = empRes.recordset[0];
    const userId = Number(row.employeeid);
    const empName = String(row.employeename || '');
    const deptId = String(row.Departmentid || '');
    const pEmpno = String(row.PEmpno ?? '0');
    const sMob = String(row.SMob ?? '0');
    const ests = String(row.EmpStatus || 'Left');

    if (pEmpno === '0') {
      return res.status(403).json({ error: 'Pls Map Payroll Empno to ERP' });
    }
    if (sMob === '0') {
      return res.status(403).json({ error: 'Pls Map Mobile number to ERP develop' });
    }
    if (ests !== 'Live') {
      return res.status(403).json({ error: 'You are Left' });
    }

    let expectedPassword = fnDecrpt(String(row.pass || ''));
    const dynPass = String(row.DynPass || '');
    const now = new Date();
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    if (dynPass === 'Day') expectedPassword += days[now.getDay()];
    if (dynPass === 'Date') expectedPassword += String(now.getDate()).padStart(2, '0');
    if (dynPass === 'Month') expectedPassword += months[now.getMonth()];
    if (dynPass === 'Year') expectedPassword += String(now.getFullYear()).slice(-2);

    expectedPassword += fnDecrpt(String(row.AddPass || ''));

    if (expectedPassword !== inputPassword) {
      return res.status(401).json({ error: 'Wrong Password!' });
    }

    // Check fingerprint lock status
    const fpRes = await pool
      .request()
      .input('employeeid', sql.Int, userId)
      .query('select locksts from masteremployeefp where employeeid = @employeeid');

    for (const fp of fpRes.recordset) {
      if (Number(fp.locksts) === 1) {
        return res.status(403).json({ error: 'Pls Login with PEARL software' });
      }
    }

    if (deptId === '32') {
      return res.status(403).json({ error: 'Resigned' });
    }

    // Log login to TableMainIn
    const maxRes = await pool
      .request()
      .query('Select isnull(max(MainInEnNo),0)+1 as MEnno from TableMainIn');
    const menno = Number(maxRes.recordset[0]?.MEnno || 1);

    await pool
      .request()
      .input('MainInEnNo', sql.Int, menno)
      .input('UserId', sql.Int, userId)
      .query(
        "Insert into TableMainIn (MainInEnNo,UserId,LoginTime,SystemName,Ipaddr,OpenExe) values (@MainInEnNo,@UserId,getdate(),'Online','Online','Browser')"
      );

    res.json({
      userId,
      empName,
      employeeCode: row.employeecode,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
