import { Router, Request, Response } from 'express';
import sql from 'mssql';
import { getPool } from './server';

// ===== STOCK TRANSFER & DELIVERY TRACKER (ProcessId = 994) =====

const router = Router();

// Helper: Generate next HeadingSno and insert TabletransferformUnit header
async function createTransferHeader(
  tx: sql.Transaction,
  userId: number,
  unitId: number,
  remarks: string
): Promise<{ trHeadingSno: string; transferEnno: number }> {
  const fyRes = await new sql.Request(tx)
    .query('Select max(Financialyearid) as Finyearid from MasterFinancialYear');
  const finYearId = Number(fyRes.recordset[0]?.Finyearid || 0);

  const transRes = await new sql.Request(tx)
    .input('FinYearId', sql.Int, finYearId)
    .query(
      "Select isnull(max(TransNo),0)+1 as TranserEnno from TabletransferformUnit where TransType='PROCESS' and FinYearId=@FinYearId"
    );
  const transNo = Number(transRes.recordset[0]?.TranserEnno || 1);

  const prefixRes = await new sql.Request(tx)
    .query('Select Prefix from masterprocess where processid=994');
  const prefix = String(prefixRes.recordset[0]?.Prefix || '');

  const sufixRes = await new sql.Request(tx)
    .input('FinYearId', sql.Int, finYearId)
    .query("select '/'+substring(CurrentYear,3,4) as Sufix from MasterFinancialYear where FinancialYearId=@FinYearId");
  const sufix = String(sufixRes.recordset[0]?.Sufix || '');

  const trHeadingSno = `${prefix}${transNo}${sufix}`;

  await new sql.Request(tx)
    .input('UserId', sql.Int, userId)
    .input('HeadingSno', sql.VarChar(50), trHeadingSno)
    .input('FinYearId', sql.Int, finYearId)
    .input('TransNo', sql.Int, transNo)
    .input('UnitId', sql.Int, unitId)
    .input('Remarks', sql.VarChar(100), remarks)
    .query(
      `insert into TabletransferformUnit(UserId,HeadingSno,TransType,Finyearid,TransNo,Processid,FromId,PartyId,Reportdate,ReportHr,Remarks)
       values(@UserId,@HeadingSno,'PROCESS',@FinYearId,@TransNo,994,@UnitId,@UnitId,getdate(),1,@Remarks)`
    );

  const ennoRes = await new sql.Request(tx)
    .input('FinYearId', sql.Int, finYearId)
    .input('UserId', sql.Int, userId)
    .query(
      "Select isnull(max(TransferEnno),0) as TransferEnno from TabletransferformUnit where TransType='PROCESS' and FinYearId=@FinYearId and Userid=@UserId"
    );
  const transferEnno = Number(ennoRes.recordset[0]?.TransferEnno || 0);

  return { trHeadingSno, transferEnno };
}

// Helper: Insert TableItemWiseStockUnit row
async function insertStockItemRow(
  tx: sql.Transaction,
  params: {
    foId: number;
    headingSno: string;
    transferEnno: number;
    itemId: number;
    itemSubId: number;
    contentId: number;
    sizeId: number;
    fabWDisId: number;
    extraId: string;
    colourId: number;
    binRefId: number;
    inQty: number;
    outQty: number;
    uomId: number;
    stkRefNo: string;
    lotId: number | string;
    srcStock: string;
    iRate: number;
    cRate: number;
    secQty?: number;
    secUom?: number | null;
    billQty?: number;
  }
) {
  await new sql.Request(tx)
    .input('FoId', sql.Int, params.foId)
    .input('HeadingSno', sql.VarChar(50), params.headingSno)
    .input('TransactionNo', sql.Int, params.transferEnno)
    .input('ItemId', sql.Int, params.itemId)
    .input('ItemSubId', sql.Int, params.itemSubId)
    .input('ContentId', sql.Int, params.contentId)
    .input('SizeId', sql.Int, params.sizeId)
    .input('FabWDisId', sql.Int, params.fabWDisId)
    .input('ExtraId', sql.VarChar(50), params.extraId)
    .input('ColourId', sql.Int, params.colourId)
    .input('BinRefId', sql.Int, params.binRefId)
    .input('InQty', sql.Float, params.inQty)
    .input('OutQty', sql.Float, params.outQty)
    .input('UomId', sql.Int, params.uomId)
    .input('StkRefNo', sql.VarChar(100), params.stkRefNo)
    .input('LotId', sql.Float, Number(params.lotId || 0))
    .input('SrcStock', sql.VarChar(100), params.srcStock)
    .input('iRate', sql.Float, params.iRate)
    .input('cRate', sql.Float, params.cRate)
    .input('SecQty', sql.Float, params.secQty ?? 0)
    .input('SecUom', sql.Int, params.secUom ?? null)
    .input('BillQty', sql.Float, params.billQty ?? 0)
    .query(
      `insert into TableItemWiseStockUnit(FoId,HeadingSno,TransactionNo,Sno,FlowName,ItemId,ItemSubId,ContentId,SizeId,FabWDisId,ExtraId,ColourId,BinRefId,InQty,OutQty,MajorStockDeptId,StockRemarks,UomId,StkRefNo,LotId,SrcStock,iRate,cRate,SecQty,SecUom,BillQty)
       values(@FoId,@HeadingSno,@TransactionNo,1,994,@ItemId,@ItemSubId,@ContentId,@SizeId,@FabWDisId,@ExtraId,@ColourId,@BinRefId,@InQty,@OutQty,1,'',@UomId,@StkRefNo,@LotId,@SrcStock,@iRate,@cRate,@SecQty,@SecUom,@BillQty)`
    );
}

// Helper: Fetch LotId, iRate, cRate, SecQty, SecUom, BillQty from the source OutQty row
async function getSourceStockFields(
  tx: sql.Transaction,
  srcHeading: string,
  foId: number,
  itemId: number,
  colourId: number,
  sizeId: number
) {
  if (!srcHeading) return null;
  const res = await new sql.Request(tx)
    .input('HeadingSno', sql.VarChar(50), srcHeading)
    .input('FoId', sql.Int, foId)
    .input('ItemId', sql.Int, itemId)
    .input('ColourId', sql.Int, colourId)
    .input('SizeId', sql.Int, sizeId)
    .query(
      `select top 1 LotId, iRate, cRate, SecQty, SecUom, BillQty
       from TableItemWiseStockUnit
       where HeadingSno=@HeadingSno and FoId=@FoId and ItemId=@ItemId and ColourId=@ColourId and SizeId=@SizeId and OutQty > 0`
    );
  return res.recordset[0] || null;
}

// Helper: verify (inside the transaction) that every delivery being inwarded is received in FULL, line by line.
// A delivery (HeadingSno) is closed as a whole once inwarded, so: every pending line (Fo + Item + Colour + Size)
// of the delivery must be present and each line's entered quantity must equal that line's pending quantity.
// Returns an error message, or null when everything is fine.
async function verifyFullInward(
  tx: sql.Transaction,
  rows: any[],
  unitId: number,
  sourceRemarks: 'PROD TO LAB' | 'LAB TO PROD'
): Promise<string | null> {
  const lineKey = (r: any) =>
    [r.FoId ?? r.Foid, r.ItemId ?? r.Itemid, r.ColourId ?? r.Colourid, r.SizeId ?? r.Sizeid].map((v) => String(Number(v))).join('|');

  const byHeading = new Map<string, any[]>();
  for (const r of rows) {
    const h = String(r.Headingsno ?? r.HeadingSno ?? r.headingsno ?? '');
    if (!h) return 'Delivery number is missing.';
    if (!byHeading.has(h)) byHeading.set(h, []);
    byHeading.get(h)!.push(r);
  }

  for (const [heading, entered] of byHeading) {
    const pendingRes = await new sql.Request(tx)
      .input('headingsno', sql.VarChar(50), heading)
      .input('unitId', sql.Int, unitId)
      .input('remarks', sql.VarChar(50), sourceRemarks)
      .query(
        `select * from ForFoHisUnit
         where processid=994 and unitid=@unitId and headingsno=@headingsno and outqty>0
           and headingsno in (select headingsno from tabletransferformunit where processid=994 and Remarks=@remarks and ApvBy is null)`
      );
    if (pendingRes.recordset.length === 0) {
      return `Delivery ${heading} is already inwarded.`;
    }

    const pending = new Map<string, number>();
    for (const p of pendingRes.recordset) {
      pending.set(lineKey(p), (pending.get(lineKey(p)) || 0) + Number(p.OutQty ?? p.outqty ?? 0));
    }
    const got = new Map<string, number>();
    for (const r of entered) {
      got.set(lineKey(r), (got.get(lineKey(r)) || 0) + Number(r.EnterQty || 0));
    }

    for (const [key, pendQty] of pending) {
      const gotQty = got.get(key);
      if (gotQty === undefined) {
        return `Delivery ${heading}: all lines must be received together. A pending line is missing.`;
      }
      if (gotQty !== pendQty) {
        return `Partial inward is not allowed. Receive full pending quantity (${pendQty}) for ${heading}.`;
      }
    }
    for (const key of got.keys()) {
      if (!pending.has(key)) {
        return `Delivery ${heading}: a line does not belong to this pending delivery.`;
      }
    }
  }
  return null;
}

// ===== SHARED LOOKUPS =====

router.get('/units', async (_req: Request, res: Response) => {
  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .query(
        'Select Partyname, Partyid from MasterPartysub where partydef=2 and ourunit=1 and partyid in (100304,98014,99846) order by Partyname'
      );
    res.json({ units: result.recordset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/fonos', async (_req: Request, res: Response) => {
  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .query(
        'Select Fono, Foid from MasterFo where foid in (select foid from TableBuyOrdMain where dateandtime > getdate()-500) order by Fono'
      );
    res.json({ fonos: result.recordset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/bins', async (req: Request, res: Response) => {
  try {
    const unitId = Number(req.query.unitId || 0);
    const pool = await getPool();
    const [labRes, allRes] = await Promise.all([
      pool
        .request()
        .input('unitId', sql.Int, unitId)
        .query("select * from masterbinref where unitid=@unitId and Binrefname like '%Lab'"),
      pool
        .request()
        .input('unitId', sql.Int, unitId)
        .query("select * from masterbinref where unitid=@unitId and Binrefname not like '%Lab' order by Binrefname"),
    ]);
    res.json({ labBins: labRes.recordset, prodBins: allRes.recordset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ===== 1. PRODUCTION TO LAB DELIVERY =====

router.get('/prod-to-lab', async (req: Request, res: Response) => {
  try {
    const foid = Number(req.query.foid || 0);
    const unitId = Number(req.query.unitId || 0);
    const pool = await getPool();
    const result = await pool
      .request()
      .input('foid', sql.Int, foid)
      .input('unitId', sql.Int, unitId)
      .query(
        `select Fono,Itemname,ItemsubName,Contentname,ExtraId,Sizename,FabWDisname,Colourname,BinRefname,
                cast(StockQty as decimal(18,0)) as StockQty, 0 as EnterQty,
                Uomname,StockDate,Unit,SrcStock,LotId,Foid,ItemId,ItemGroupId,ItemSubId,ContentId,SizeId,
                FabWDisId,ColourId,BinRefId,Unitid,Uomid,iRate,cRate,StkRefNo,LastProcessId,LastProcess,WorkedProcess
         from forfostocksubunit
         where Foid=@foid and UnitId=@unitId and Itemgroupid=4 and itemid=34153 and StockQty > 0`
      );
    res.json({ rows: result.recordset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/prod-to-lab', async (req: Request, res: Response) => {
  try {
    const userId = Number(req.body.userId || 0);
    const unitId = Number(req.body.unitId || 0);
    const rows = (req.body.rows || []) as any[];
    const validRows = rows.filter((r) => Number(r.EnterQty || 0) > 0);
    if (validRows.length === 0) {
      return res.status(400).json({ error: 'Enter quantity for at least one row.' });
    }
    for (const r of validRows) {
      const enter = Number(r.EnterQty || 0);
      const avail = Number(r.StockQty || 0);
      if (enter <= 0 || enter > avail) {
        return res.status(400).json({
          error: `Invalid quantity (${enter}) for ${r.Fono || ''}. Available stock is ${avail}.`,
        });
      }
    }

    const pool = await getPool();
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      // Re-verify available stock in DB inside transaction
      for (const r of validRows) {
        const enter = Number(r.EnterQty || 0);
        const dbStock = await new sql.Request(tx)
          .input('Foid', sql.Int, Number(r.Foid))
          .input('UnitId', sql.Int, unitId)
          .input('ItemId', sql.Int, Number(r.ItemId))
          .input('ColourId', sql.Int, Number(r.ColourId))
          .input('SizeId', sql.Int, Number(r.SizeId))
          .input('BinRefId', sql.Int, Number(r.BinRefId))
          .query(
            `select isnull(sum(StockQty), 0) as AvailQty from forfostocksubunit
             where Foid=@Foid and UnitId=@UnitId and ItemId=@ItemId and ColourId=@ColourId and SizeId=@SizeId and BinRefId=@BinRefId and Itemgroupid=4 and Itemid=34153`
          );
        const avail = Number(dbStock.recordset[0]?.AvailQty || 0);
        if (enter <= 0 || enter > avail) {
          await tx.rollback();
          return res.status(400).json({
            error: `Invalid quantity (${enter}) for ${r.Fono || ''}. Available DB stock is ${avail}.`,
          });
        }
      }

      const { trHeadingSno, transferEnno } = await createTransferHeader(tx, userId, unitId, 'PROD TO LAB');

      for (const r of validRows) {
        await insertStockItemRow(tx, {
          foId: Number(r.Foid),
          headingSno: trHeadingSno,
          transferEnno,
          itemId: Number(r.ItemId),
          itemSubId: Number(r.ItemSubId),
          contentId: Number(r.ContentId),
          sizeId: Number(r.SizeId),
          fabWDisId: Number(r.FabWDisId),
          extraId: String(r.ExtraId || ''),
          colourId: Number(r.ColourId),
          binRefId: Number(r.BinRefId),
          inQty: 0,
          outQty: Number(r.EnterQty),
          uomId: Number(r.Uomid),
          stkRefNo: String(r.StkRefNo || ''),
          lotId: String(r.LotId || ''),
          srcStock: String(r.SrcStock || ''),
          iRate: Number(r.iRate || 0),
          cRate: Number(r.cRate || 0),
        });
      }

      await tx.commit();
      res.json({ message: `Saved PROD TO LAB Delivery: ${trHeadingSno}`, headingSno: trHeadingSno });
    } catch (txErr) {
      await tx.rollback().catch(() => {});
      throw txErr;
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ===== 2. LAB INWARD AGAINST PRODUCTION DELIVERY =====

router.get('/lab-inward-pending', async (req: Request, res: Response) => {
  try {
    const unitId = Number(req.query.unitId || 0);
    const labBinId = Number(req.query.labBinId || 0);
    const pool = await getPool();
    const result = await pool
      .request()
      .input('unitId', sql.Int, unitId)
      .input('labBinId', sql.Int, labBinId)
      .query(
        `Select * from ForFoHisUnit
         where processid=994 and unitid=@unitId and outqty>0
           and headingsno in (
             select headingsno from tabletransferformunit
             where processid=994 and Remarks='PROD TO LAB' and ApvBy is null
           )
           and headingsno not in (
             select headingsno from tableitemwisestockunit
             where FlowName=994 and inqty>0 and BinrefId=@labBinId
           )`
      );
    res.json({ rows: result.recordset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/lab-inward', async (req: Request, res: Response) => {
  try {
    const userId = Number(req.body.userId || 0);
    const unitId = Number(req.body.unitId || 0);
    const labBinId = Number(req.body.labBinId || 0);
    const rows = (req.body.rows || []) as any[];
    const validRows = rows.filter((r) => Number(r.EnterQty || 0) > 0);
    if (validRows.length === 0 || !labBinId) {
      return res.status(400).json({ error: 'Select Lab Bin and enter quantity.' });
    }
    for (const r of validRows) {
      const enter = Number(r.EnterQty || 0);
      const avail = Number(r.OutQty ?? r.outqty ?? 0);
      if (enter <= 0 || enter > avail) {
        return res.status(400).json({
          error: `Invalid inward quantity (${enter}) for ${r.Fono || ''}. Pending quantity is ${avail}.`,
        });
      }
    }

    const pool = await getPool();
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      // Re-verify pending status and full quantity of every line in DB inside the transaction
      const labErr = await verifyFullInward(tx, validRows, unitId, 'PROD TO LAB');
      if (labErr) {
        await tx.rollback();
        return res.status(400).json({ error: labErr });
      }

      const { trHeadingSno, transferEnno } = await createTransferHeader(tx, userId, unitId, 'LAB INWARD');

      const seenSource = new Set<string>();
      for (const r of validRows) {
        const srcHeading = String(r.Headingsno ?? r.HeadingSno ?? r.headingsno ?? '');
        const foId = Number(r.FoId ?? r.Foid);
        const itemId = Number(r.ItemId);
        const colourId = Number(r.ColourId);
        const sizeId = Number(r.SizeId);
        const srcFields = await getSourceStockFields(tx, srcHeading, foId, itemId, colourId, sizeId);

        await insertStockItemRow(tx, {
          foId,
          headingSno: trHeadingSno,
          transferEnno,
          itemId,
          itemSubId: Number(r.ItemSubId),
          contentId: Number(r.ContentId),
          sizeId,
          fabWDisId: Number(r.FabWDisId),
          extraId: String(r.ExtraId || ''),
          colourId,
          binRefId: labBinId,
          inQty: Number(r.EnterQty),
          outQty: 0,
          uomId: Number(r.UomId ?? r.Uomid),
          stkRefNo: String(r.StkRefNo || ''),
          lotId: String(srcFields?.LotId ?? r.LotId ?? 0),
          srcStock: String(r.SrcStock || ''),
          iRate: Number(srcFields?.iRate ?? r.iRate ?? 0),
          cRate: Number(srcFields?.cRate ?? r.cRate ?? 0),
          secQty: Number(srcFields?.SecQty ?? 0),
          secUom: srcFields?.SecUom ?? null,
          billQty: Number(srcFields?.BillQty ?? 0),
        });

        if (srcHeading && !seenSource.has(srcHeading)) {
          seenSource.add(srcHeading);
          await new sql.Request(tx)
            .input('ApvBy', sql.Int, userId)
            .input('headingsno', sql.VarChar(50), srcHeading)
            .query('update tabletransferformunit set ApvBy=@ApvBy, ApvDate=getdate() where headingsno=@headingsno');
        }
      }

      await tx.commit();
      res.json({ message: `Saved LAB INWARD: ${trHeadingSno}`, headingSno: trHeadingSno });
    } catch (txErr) {
      await tx.rollback().catch(() => {});
      throw txErr;
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ===== 3. AFTER WASH TEST: LAB TO PRODUCTION DELIVERY =====

router.get('/lab-to-prod', async (req: Request, res: Response) => {
  try {
    const unitId = Number(req.query.unitId || 0);
    const labBinId = Number(req.query.labBinId || 0);
    const pool = await getPool();
    const result = await pool
      .request()
      .input('unitId', sql.Int, unitId)
      .input('labBinId', sql.Int, labBinId)
      .query(
        `select s.Fono,s.Itemname,s.ItemsubName,s.Contentname,s.ExtraId,s.Sizename,s.FabWDisname,s.Colourname,s.BinRefname,
                cast(s.StockQty as decimal(18,0)) as StockQty, 0 as EnterQty,
                s.Uomname,s.StockDate,s.Unit,s.SrcStock,s.LotId,s.Foid,s.ItemId,s.ItemGroupId,s.ItemSubId,s.ContentId,s.SizeId,
                s.FabWDisId,s.ColourId,s.BinRefId,s.Unitid,s.Uomid,s.iRate,s.cRate,s.StkRefNo,s.LastProcessId,s.LastProcess,s.WorkedProcess,
                (
                  select top 1 w.TestReportEnno
                  from TableWashTestMain w
                  where w.Foid = s.Foid and w.UnitId = s.Unitid and w.Colourid = s.ColourId and w.Sizeid = s.SizeId
                    and isnull(w.delflag, 0) = 0
                    and isnull(w.Comments, '') like 'Bulk:%'
                  order by w.TestReportEnno desc
                ) as WashTestNo,
                (
                  select top 1 w.OverallRes
                  from TableWashTestMain w
                  where w.Foid = s.Foid and w.UnitId = s.Unitid and w.Colourid = s.ColourId and w.Sizeid = s.SizeId
                    and isnull(w.delflag, 0) = 0
                    and isnull(w.Comments, '') like 'Bulk:%'
                  order by w.TestReportEnno desc
                ) as WashTestRes,
                (
                  select top 1 isnull(w.AppFlag, 0)
                  from TableWashTestMain w
                  where w.Foid = s.Foid and w.UnitId = s.Unitid and w.Colourid = s.ColourId and w.Sizeid = s.SizeId
                    and isnull(w.delflag, 0) = 0
                    and isnull(w.Comments, '') like 'Bulk:%'
                  order by w.TestReportEnno desc
                ) as WashAppFlag
         from forfostocksubunit s
         where s.UnitId=@unitId and s.Itemgroupid=4 and s.binrefid=@labBinId and s.StockQty > 0`
      );
    res.json({ rows: result.recordset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/lab-to-prod', async (req: Request, res: Response) => {
  try {
    const userId = Number(req.body.userId || 0);
    const unitId = Number(req.body.unitId || 0);
    const rows = (req.body.rows || []) as any[];
    const validRows = rows.filter((r) => Number(r.EnterQty || 0) > 0);
    if (validRows.length === 0) {
      return res.status(400).json({ error: 'Enter quantity for at least one row.' });
    }
    for (const r of validRows) {
      const enter = Number(r.EnterQty || 0);
      const avail = Number(r.StockQty || 0);
      if (enter <= 0 || enter > avail) {
        return res.status(400).json({
          error: `Invalid quantity (${enter}) for ${r.Fono || ''}. Available stock is ${avail}.`,
        });
      }
    }

    const pool = await getPool();
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      // Re-verify Lab Bin stock in DB and Bulk Wash Test completion inside transaction
      for (const r of validRows) {
        const enter = Number(r.EnterQty || 0);
        const dbStock = await new sql.Request(tx)
          .input('Foid', sql.Int, Number(r.Foid))
          .input('UnitId', sql.Int, unitId)
          .input('ItemId', sql.Int, Number(r.ItemId))
          .input('ColourId', sql.Int, Number(r.ColourId))
          .input('SizeId', sql.Int, Number(r.SizeId))
          .input('BinRefId', sql.Int, Number(r.BinRefId))
          .query(
            `select isnull(sum(StockQty), 0) as AvailQty from forfostocksubunit
             where Foid=@Foid and UnitId=@UnitId and ItemId=@ItemId and ColourId=@ColourId and SizeId=@SizeId and BinRefId=@BinRefId and Itemgroupid=4`
          );
        const avail = Number(dbStock.recordset[0]?.AvailQty || 0);
        if (enter <= 0 || enter > avail) {
          await tx.rollback();
          return res.status(400).json({
            error: `Invalid quantity (${enter}) for ${r.Fono || ''}. Available DB Lab Bin stock is ${avail}.`,
          });
        }
        const washCheck = await new sql.Request(tx)
          .input('Foid', sql.Int, Number(r.Foid))
          .input('UnitId', sql.Int, unitId)
          .input('ColourId', sql.Int, Number(r.ColourId))
          .input('SizeId', sql.Int, Number(r.SizeId))
          .query(
            `select top 1 TestReportEnno, OverallRes, isnull(AppFlag, 0) as AppFlag
             from TableWashTestMain
             where Foid=@Foid and UnitId=@UnitId and Colourid=@ColourId and Sizeid=@SizeId
               and isnull(delflag, 0) = 0
               and isnull(Comments, '') like 'Bulk:%'
             order by TestReportEnno desc`
          );
        const latestWash = washCheck.recordset[0];
        if (!latestWash) {
          await tx.rollback();
          return res.status(400).json({
            error: `Bulk Wash Test is not completed for ${r.Fono || ''} (${r.Colourname || ''} / ${r.Sizename || ''}). Complete Bulk Wash Test first.`,
          });
        }
        if (String(latestWash.OverallRes || '').toUpperCase() !== 'PASS' && Number(latestWash.AppFlag) <= 0) {
          await tx.rollback();
          return res.status(400).json({
            error: `Wash Test #${latestWash.TestReportEnno} is ${latestWash.OverallRes} and not Approved. Approval is required before Lab → Prod dispatch.`,
          });
        }
      }

      const { trHeadingSno, transferEnno } = await createTransferHeader(tx, userId, unitId, 'LAB TO PROD');

      for (const r of validRows) {
        await insertStockItemRow(tx, {
          foId: Number(r.Foid),
          headingSno: trHeadingSno,
          transferEnno,
          itemId: Number(r.ItemId),
          itemSubId: Number(r.ItemSubId),
          contentId: Number(r.ContentId),
          sizeId: Number(r.SizeId),
          fabWDisId: Number(r.FabWDisId),
          extraId: String(r.ExtraId || ''),
          colourId: Number(r.ColourId),
          binRefId: Number(r.BinRefId),
          inQty: 0,
          outQty: Number(r.EnterQty),
          uomId: Number(r.Uomid),
          stkRefNo: String(r.StkRefNo || ''),
          lotId: String(r.LotId || ''),
          srcStock: String(r.SrcStock || ''),
          iRate: Number(r.iRate || 0),
          cRate: Number(r.cRate || 0),
        });
      }

      await tx.commit();
      res.json({ message: `Saved LAB TO PROD Delivery: ${trHeadingSno}`, headingSno: trHeadingSno });
    } catch (txErr) {
      await tx.rollback().catch(() => {});
      throw txErr;
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ===== 4. PRODUCTION INWARD AGAINST LAB DELIVERY =====

router.get('/prod-inward-pending', async (req: Request, res: Response) => {
  try {
    const unitId = Number(req.query.unitId || 0);
    const labBinId = Number(req.query.labBinId || 0);
    const pool = await getPool();
    const result = await pool
      .request()
      .input('unitId', sql.Int, unitId)
      .input('labBinId', sql.Int, labBinId)
      .query(
        `Select * from ForFoHisUnit
         where processid=994 and unitid=@unitId and outqty>0
           and headingsno in (
             select headingsno from tabletransferformunit
             where processid=994 and Remarks='LAB TO PROD' and ApvBy is null
           )
           and headingsno not in (
             select headingsno from tableitemwisestockunit
             where FlowName=994 and inqty>0 and BinrefId<>@labBinId
           )`
      );
    res.json({ rows: result.recordset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/prod-inward', async (req: Request, res: Response) => {
  try {
    const userId = Number(req.body.userId || 0);
    const unitId = Number(req.body.unitId || 0);
    const targetBinId = Number(req.body.targetBinId || 0);
    const rows = (req.body.rows || []) as any[];
    const validRows = rows.filter((r) => Number(r.EnterQty || 0) > 0);
    if (validRows.length === 0 || !targetBinId) {
      return res.status(400).json({ error: 'Select Production Bin and enter quantity.' });
    }
    for (const r of validRows) {
      const enter = Number(r.EnterQty || 0);
      const avail = Number(r.OutQty ?? r.outqty ?? 0);
      if (enter <= 0 || enter > avail) {
        return res.status(400).json({
          error: `Invalid inward quantity (${enter}) for ${r.Fono || ''}. Pending quantity is ${avail}.`,
        });
      }
    }

    const pool = await getPool();
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      // Re-verify pending status and full quantity of every line in DB inside the transaction
      const prodErr = await verifyFullInward(tx, validRows, unitId, 'LAB TO PROD');
      if (prodErr) {
        await tx.rollback();
        return res.status(400).json({ error: prodErr });
      }

      const { trHeadingSno, transferEnno } = await createTransferHeader(tx, userId, unitId, 'PROD INWARD');

      const seenSource = new Set<string>();
      for (const r of validRows) {
        const srcHeading = String(r.Headingsno ?? r.HeadingSno ?? r.headingsno ?? '');
        const foId = Number(r.FoId ?? r.Foid);
        const itemId = Number(r.ItemId);
        const colourId = Number(r.ColourId);
        const sizeId = Number(r.SizeId);
        const srcFields = await getSourceStockFields(tx, srcHeading, foId, itemId, colourId, sizeId);

        await insertStockItemRow(tx, {
          foId,
          headingSno: trHeadingSno,
          transferEnno,
          itemId,
          itemSubId: Number(r.ItemSubId),
          contentId: Number(r.ContentId),
          sizeId,
          fabWDisId: Number(r.FabWDisId),
          extraId: String(r.ExtraId || ''),
          colourId,
          binRefId: targetBinId,
          inQty: Number(r.EnterQty),
          outQty: 0,
          uomId: Number(r.UomId ?? r.Uomid),
          stkRefNo: String(r.StkRefNo || ''),
          lotId: String(srcFields?.LotId ?? r.LotId ?? 0),
          srcStock: String(r.SrcStock || ''),
          iRate: Number(srcFields?.iRate ?? r.iRate ?? 0),
          cRate: Number(srcFields?.cRate ?? r.cRate ?? 0),
          secQty: Number(srcFields?.SecQty ?? 0),
          secUom: srcFields?.SecUom ?? null,
          billQty: Number(srcFields?.BillQty ?? 0),
        });

        if (srcHeading && !seenSource.has(srcHeading)) {
          seenSource.add(srcHeading);
          await new sql.Request(tx)
            .input('ApvBy', sql.Int, userId)
            .input('headingsno', sql.VarChar(50), srcHeading)
            .query('update tabletransferformunit set ApvBy=@ApvBy, ApvDate=getdate() where headingsno=@headingsno');
        }
      }

      await tx.commit();
      res.json({ message: `Saved PROD INWARD: ${trHeadingSno}`, headingSno: trHeadingSno });
    } catch (txErr) {
      await tx.rollback().catch(() => {});
      throw txErr;
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ===== 5. BULK WASH TEST: LAB BIN STOCK WITH HEADINGSNO =====

router.get('/lab-bin-stock', async (req: Request, res: Response) => {
  try {
    const unit = String(req.query.unit || '');
    const pool = await getPool();

    const unitRes = await pool
      .request()
      .input('sCode', sql.VarChar(50), unit)
      .query('Select partyid from forWashTestUnit where sCode = @sCode');
    const unitId = unitRes.recordset[0]?.partyid;
    if (!unitId) {
      return res.json({ rows: [] });
    }

    const result = await pool
      .request()
      .input('unitId', sql.Int, unitId)
      .query(
        `select * from (
           select s.Fono, s.Colourname, s.Sizename, cast(s.StockQty as decimal(18,0)) as StockQty,
                  s.StkRefNo, s.BinRefname, s.Foid, s.ColourId, s.SizeId,
                  (
                    select top 1 h.HeadingSno
                    from TableItemWiseStockUnit h
                    inner join masterbinref b on h.BinRefId = b.BinRefId
                    where h.FoId = s.Foid and h.ColourId = s.ColourId and h.SizeId = s.SizeId
                      and h.FlowName = 994 and h.InQty > 0 and b.unitid = @unitId and b.Binrefname like '%Lab'
                    order by h.TransactionNo desc
                  ) as HeadingSno
           from forfostocksubunit s
           where s.UnitId = @unitId
             and s.Itemgroupid = 4
             and s.binrefid in (select BinRefId from masterbinref where unitid = @unitId and Binrefname like '%Lab')
             and s.StockQty > 0
         ) t
         where t.HeadingSno is not null
         order by t.Fono, t.Colourname, t.Sizename`
      );

    res.json({ rows: result.recordset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ===== 6. E-COMMERCE STYLE DELIVERY TRACKER =====

router.get('/tracker', async (req: Request, res: Response) => {
  try {
    const fono = String(req.query.fono || '').toLowerCase();
    const headingSno = String(req.query.headingSno || '').toLowerCase();
    const pool = await getPool();

    // ALL Prod -> Lab dispatches (unfiltered): quantities are matched across cycles (FIFO), so older cycles must be present.
    const ptlRes = await pool.request().query(`
      SELECT
        t.TransferEnno,
        t.HeadingSno,
        Convert(varchar(16), t.Reportdate, 120) as ReportDate,
        t.ApvBy,
        Convert(varchar(16), t.ApvDate, 120) as ApvDate,
        p.PartyName as UnitName,
        p.PartyId as UnitId,
        f.FoNo,
        f.FoId,
        i.ColourId,
        c.ColourName,
        i.SizeId,
        sz.SizeName,
        sum(i.OutQty) as Qty
      FROM TabletransferformUnit t
      INNER JOIN TableItemWiseStockUnit i ON t.TransferEnno = i.TransactionNo and t.HeadingSno = i.HeadingSno
      INNER JOIN MasterFo f ON i.FoId = f.FoId
      INNER JOIN MasterPartysub p ON t.PartyId = p.PartyId
      LEFT JOIN MasterColour c ON i.ColourId = c.ColourId
      LEFT JOIN MasterSize sz ON i.SizeId = sz.SizeId
      WHERE t.Processid = 994 and t.Remarks = 'PROD TO LAB'
      GROUP BY t.TransferEnno, t.HeadingSno, t.Reportdate, t.ApvBy, t.ApvDate, p.PartyName, p.PartyId, f.FoNo, f.FoId, i.ColourId, c.ColourName, i.SizeId, sz.SizeName
      ORDER BY t.TransferEnno DESC
    `);

    // Lab -> Prod dispatches with their quantity (a delivery may be partial)
    const ltpRes = await pool.request().query(`
      SELECT
        t.TransferEnno,
        t.HeadingSno,
        Convert(varchar(16), t.Reportdate, 120) as ReportDate,
        t.ApvBy,
        Convert(varchar(16), t.ApvDate, 120) as ApvDate,
        t.PartyId as UnitId,
        i.FoId,
        i.ColourId,
        i.SizeId,
        sum(i.OutQty) as Qty
      FROM TabletransferformUnit t
      INNER JOIN TableItemWiseStockUnit i ON t.TransferEnno = i.TransactionNo and t.HeadingSno = i.HeadingSno
      WHERE t.Processid = 994 and t.Remarks = 'LAB TO PROD'
      GROUP BY t.TransferEnno, t.HeadingSno, t.Reportdate, t.ApvBy, t.ApvDate, t.PartyId, i.FoId, i.ColourId, i.SizeId
      ORDER BY t.TransferEnno ASC
    `);

    const washRes = await pool.request().query(`
      SELECT TestReportEnno, Foid, UnitId, Colourid, Sizeid, OverallRes, Comments,
             isnull(AppFlag, 0) as AppFlag, isnull(CheckedAppFlag, 0) as CheckedAppFlag,
             Convert(varchar(16), Dateandtime, 120) as WashDate
      FROM TableWashTestMain
      WHERE isnull(delflag, 0) = 0 and isnull(Comments, '') like 'Bulk:%'
      ORDER BY TestReportEnno ASC
    `);

    const EPS = 0.000001;
    const keyOf = (r: any, unit: any) =>
      [Number(r.FoId), Number(unit), Number(r.ColourId), Number(r.SizeId)].join('|');

    const ptlRows = [...ptlRes.recordset].sort((a: any, b: any) => Number(a.TransferEnno) - Number(b.TransferEnno));
    const ltpRows = ltpRes.recordset;

    // FIFO: each Lab -> Prod delivery is matched to the earliest Lab-inwarded Prod -> Lab dispatch of the same
    // Fo + Unit + Colour + Size that is still waiting for quantity (and was dispatched before this delivery).
    const need = new Map<any, number>(); // dispatch row -> qty still to be sent back to Production
    const alloc = new Map<any, Array<{ ltp: any; qty: number }>>();
    for (const ptl of ptlRows) {
      need.set(ptl, Number(ptl.Qty || 0));
      alloc.set(ptl, []);
    }
    for (const ltp of ltpRows) {
      let remaining = Number(ltp.Qty || 0);
      for (const ptl of ptlRows) {
        if (remaining <= EPS) break;
        if (keyOf(ptl, ptl.UnitId) !== keyOf(ltp, ltp.UnitId)) continue;
        if (!ptl.ApvBy) continue; // stock reaches Lab only after Lab Inward
        if (Number(ptl.TransferEnno) >= Number(ltp.TransferEnno)) continue;
        const left = need.get(ptl) || 0;
        if (left <= EPS) continue;
        const take = Math.min(left, remaining);
        need.set(ptl, left - take);
        remaining -= take;
        alloc.get(ptl)!.push({ ltp, qty: take });
      }
    }

    const tracked = ptlRows
      .filter(
        (ptl: any) =>
          (!fono || String(ptl.FoNo || '').toLowerCase().includes(fono)) &&
          (!headingSno || String(ptl.HeadingSno || '').toLowerCase().includes(headingSno))
      )
      .sort((a: any, b: any) => Number(b.TransferEnno) - Number(a.TransferEnno))
      .slice(0, 50)
      .map((ptl: any) => {
      // Find the next PROD TO LAB cycle for the same FoId+UnitId+ColourId+SizeId to bound this cycle
      const nextPtl = ptlRows.find(
        (other: any) =>
          Number(other.FoId) === Number(ptl.FoId) &&
          Number(other.UnitId) === Number(ptl.UnitId) &&
          Number(other.ColourId) === Number(ptl.ColourId) &&
          Number(other.SizeId) === Number(ptl.SizeId) &&
          Number(other.TransferEnno) > Number(ptl.TransferEnno)
      );

      const step1Done = true;
      const step2Done = Boolean(ptl.ApvBy);

      // Step 3: the LATEST wash test after Lab Inward and before the next cycle (the Lab -> Prod gate also uses the latest test)
      const washCandidates = step2Done
        ? washRes.recordset.filter(
            (w: any) =>
              Number(w.Foid) === Number(ptl.FoId) &&
              Number(w.UnitId) === Number(ptl.UnitId) &&
              Number(w.Colourid) === Number(ptl.ColourId) &&
              Number(w.Sizeid) === Number(ptl.SizeId) &&
              String(w.WashDate) >= String(ptl.ApvDate || ptl.ReportDate) &&
              (!nextPtl || String(w.WashDate) < String(nextPtl.ReportDate))
          )
        : [];
      const wash = washCandidates.length > 0 ? washCandidates[washCandidates.length - 1] : null;

      // Steps 4 & 5 from the quantity-matched Lab -> Prod deliveries
      const parts = alloc.get(ptl) || [];
      const sentQty = parts.reduce((sum, a) => sum + a.qty, 0);
      const totalQty = Number(ptl.Qty || 0);
      const step4Done = parts.length > 0 && (need.get(ptl) || 0) <= EPS;
      const partial = parts.length > 0 && !step4Done;
      const step5Done = step4Done && parts.every((a) => Boolean(a.ltp.ApvBy));
      const lastLtp = parts.length > 0 ? parts[parts.length - 1].ltp : null;
      const headings = Array.from(new Set(parts.map((a) => a.ltp.HeadingSno))).join(', ');
      const apvDates = parts.map((a) => String(a.ltp.ApvDate || '')).filter((d) => d !== '').sort();

      const step3Done = Boolean(wash);
      const approvalText = !wash
        ? ''
        : Number(wash.AppFlag) > 0
          ? 'Checked & Verified'
          : Number(wash.CheckedAppFlag) > 0
            ? 'Checked, Verified Pending'
            : 'Checked Pending, Verified Pending';

      return {
        headingSno: ptl.HeadingSno,
        foNo: ptl.FoNo,
        unitName: ptl.UnitName,
        colourName: ptl.ColourName || '',
        sizeName: ptl.SizeName || '',
        qty: ptl.Qty,
        steps: [
          { label: 'Prod → Lab Dispatched', done: step1Done, date: ptl.ReportDate, detail: ptl.HeadingSno },
          { label: 'Lab Inward Received', done: step2Done, date: ptl.ApvDate || '', detail: step2Done ? 'In Lab Bin' : 'Pending' },
          {
            label: 'Wash Test Completed',
            done: step3Done,
            date: wash?.WashDate || '',
            detail: wash ? `#${wash.TestReportEnno} (${wash.OverallRes}) - ${approvalText}` : 'Pending',
          },
          {
            label: 'Lab → Prod Dispatched',
            done: step4Done,
            date: lastLtp?.ReportDate || '',
            detail: step4Done ? headings : partial ? `Partial ${sentQty} of ${totalQty} (${headings})` : 'Pending',
          },
          {
            label: 'Prod Inward Completed',
            done: step5Done,
            date: step5Done ? apvDates[apvDates.length - 1] || '' : '',
            detail: step5Done ? 'Received' : 'Pending',
          },
        ],
      };
    });

    res.json({ items: tracked });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
