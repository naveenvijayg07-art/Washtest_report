import { useEffect, useState } from 'react';
import {
  fetchStockFonos,
  fetchStockRows,
  fetchStockUnits,
  fetchUnitBins,
  submitStockTransfer,
} from './api';

// ===== 4 STOCK TRANSFER SCREENS (ProcessId = 994) =====

export type TransferMode = 'prod-to-lab' | 'lab-inward' | 'lab-to-prod' | 'prod-inward';

const MODE_TITLES: Record<TransferMode, string> = {
  'prod-to-lab': '1. Production → Lab Delivery',
  'lab-inward': '2. Lab Inward (Against Production Delivery)',
  'lab-to-prod': '3. Lab → Production Delivery (After Wash Test)',
  'prod-inward': '4. Production Inward (Against Lab Delivery)',
};

export default function LabStockTransfer({
  userId,
  mode,
}: {
  userId: number;
  mode: TransferMode;
}) {
  const [units, setUnits] = useState<Array<{ Partyname: string; Partyid: number }>>([]);
  const [fonos, setFonos] = useState<Array<{ Fono: string; Foid: number }>>([]);
  const [labBins, setLabBins] = useState<Array<{ BinRefId: number; BinRefName: string }>>([]);
  const [prodBins, setProdBins] = useState<Array<{ BinRefId: number; BinRefName: string }>>([]);

  const [unitId, setUnitId] = useState('');
  const [foid, setFoid] = useState('');
  const [labBinId, setLabBinId] = useState('');
  const [prodBinId, setProdBinId] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = MODE_TITLES[mode];
    setRows([]);
    fetchStockUnits()
      .then((d) => setUnits(d.units))
      .catch(() => {});
    if (mode === 'prod-to-lab') {
      fetchStockFonos()
        .then((d) => setFonos(d.fonos))
        .catch(() => {});
    }
  }, [mode]);

  async function handleUnitChange(newUnitId: string) {
    setUnitId(newUnitId);
    setRows([]);
    setLabBinId('');
    setProdBinId('');
    if (!newUnitId) return;
    try {
      const data = await fetchUnitBins(Number(newUnitId));
      setLabBins(data.labBins);
      setProdBins(data.prodBins);
      if (data.labBins[0]) setLabBinId(String(data.labBins[0].BinRefId));
      if (data.prodBins[0]) setProdBinId(String(data.prodBins[0].BinRefId));
    } catch (err: any) {
      window.alert(err.message);
    }
  }

  async function handleLoad() {
    if (!unitId) {
      window.alert('Select Unit');
      return;
    }
    try {
      if (mode === 'prod-to-lab') {
        if (!foid) {
          window.alert('Select FoNo');
          return;
        }
        const res = await fetchStockRows('prod-to-lab', { foid, unitId });
        setRows(res.rows);
      } else if (mode === 'lab-inward') {
        const res = await fetchStockRows('lab-inward-pending', { unitId, labBinId });
        setRows(res.rows.map((r) => ({ ...r, EnterQty: r.OutQty ?? r.outqty ?? 0 })));
      } else if (mode === 'lab-to-prod') {
        const res = await fetchStockRows('lab-to-prod', { unitId, labBinId });
        setRows(res.rows);
      } else if (mode === 'prod-inward') {
        const res = await fetchStockRows('prod-inward-pending', { unitId, labBinId });
        setRows(res.rows.map((r) => ({ ...r, EnterQty: r.OutQty ?? r.outqty ?? 0 })));
      }
    } catch (err: any) {
      window.alert(err.message);
    }
  }

  async function handleSave() {
    if (!unitId) {
      window.alert('Select Unit');
      return;
    }
    const entered = rows.filter((r) => Number(r.EnterQty || 0) !== 0);
    if (entered.length === 0) {
      window.alert('Enter quantity for at least one row.');
      return;
    }
    for (const r of entered) {
      const enter = Number(r.EnterQty);
      const avail = Number(r.StockQty ?? r.OutQty ?? r.outqty ?? 0);
      if (isNaN(enter) || enter <= 0 || enter > avail) {
        window.alert(`Invalid quantity (${r.EnterQty}) for ${r.Fono ?? r.FoNo ?? ''}. Available: ${avail}`);
        return;
      }
    }
    setSaving(true);
    try {
      const payload: Record<string, any> = { userId, unitId: Number(unitId), rows };
      if (mode === 'lab-inward') payload.labBinId = Number(labBinId);
      if (mode === 'prod-inward') payload.targetBinId = Number(prodBinId);
      const res = await submitStockTransfer(mode, payload);
      window.alert(res.message);
      await handleLoad();
    } catch (err: any) {
      window.alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="erp-card">
      <h3 style={{ margin: '0 0 12px 0', fontFamily: 'Verdana, sans-serif', color: '#1b4d2e' }}>
        {MODE_TITLES[mode]}
      </h3>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 12 }}>
        <div>
          <label style={{ fontWeight: 'bold', marginRight: 6 }}>
            Unit <span style={{ color: 'red' }}>*</span>:
          </label>
          <select value={unitId} onChange={(e) => handleUnitChange(e.target.value)}>
            <option value="">Select</option>
            {units.map((u) => (
              <option key={u.Partyid} value={u.Partyid}>
                {u.Partyname}
              </option>
            ))}
          </select>
        </div>

        {mode === 'prod-to-lab' && (
          <div>
            <label style={{ fontWeight: 'bold', marginRight: 6 }}>
              Fo No <span style={{ color: 'red' }}>*</span>:
            </label>
            <select value={foid} onChange={(e) => setFoid(e.target.value)}>
              <option value="">Select</option>
              {fonos.map((f) => (
                <option key={f.Foid} value={f.Foid}>
                  {f.Fono}
                </option>
              ))}
            </select>
          </div>
        )}

        {(mode === 'lab-inward' || mode === 'lab-to-prod' || mode === 'prod-inward') && (
          <div>
            <label style={{ fontWeight: 'bold', marginRight: 6 }}>
              Lab Bin <span style={{ color: 'red' }}>*</span>:
            </label>
            <select value={labBinId} onChange={(e) => setLabBinId(e.target.value)}>
              {labBins.map((b) => (
                <option key={b.BinRefId} value={b.BinRefId}>
                  {b.BinRefName}
                </option>
              ))}
            </select>
          </div>
        )}

        {mode === 'prod-inward' && (
          <div>
            <label style={{ fontWeight: 'bold', marginRight: 6 }}>
              Prod Bin <span style={{ color: 'red' }}>*</span>:
            </label>
            <select value={prodBinId} onChange={(e) => setProdBinId(e.target.value)}>
              {prodBins.map((b) => (
                <option key={b.BinRefId} value={b.BinRefId}>
                  {b.BinRefName}
                </option>
              ))}
            </select>
          </div>
        )}

        <button type="button" onClick={handleLoad}>
          Load Stock
        </button>

        <button
          type="button"
          disabled={saving || rows.length === 0}
          onClick={handleSave}
          style={{ backgroundColor: '#199a3d', color: '#fff', borderColor: '#157c31' }}
        >
          {saving ? 'Saving...' : 'Save Transfer'}
        </button>
      </div>

      <div style={{ maxHeight: 440, overflow: 'auto' }}>
        <table
          border={1}
          cellPadding={4}
          className="erp-grid"
          style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}
        >
          <thead>
            <tr>
              <th>Fo No</th>
              <th>Heading / Stk Ref</th>
              <th>Item</th>
              <th>Sub Item</th>
              <th>Colour</th>
              <th>Size</th>
              <th>UOM</th>
              <th>Bin</th>
              {mode === 'lab-to-prod' && <th>Wash Test</th>}
              <th>Avail / Out Qty</th>
              <th>Enter Qty</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={idx}>
                <td>{r.Fono ?? r.FoNo}</td>
                <td>{r.Headingsno ?? r.HeadingSno ?? r.headingsno ?? r.StkRefNo}</td>
                <td>{r.Itemname ?? r.ItemName}</td>
                <td>{r.ItemsubName ?? ''}</td>
                <td>{r.Colourname ?? r.ColourName}</td>
                <td>{r.Sizename ?? r.SizeName}</td>
                <td>{r.Uomname ?? ''}</td>
                <td>{r.BinRefname ?? r.BinRefName}</td>
                {mode === 'lab-to-prod' && (
                  <td
                    align="center"
                    style={{
                      color:
                        r.WashTestNo &&
                        (String(r.WashTestRes || '').toUpperCase() === 'PASS' || Number(r.WashAppFlag || 0) > 0)
                          ? '#15803d'
                          : '#b91c1c',
                      fontWeight: 'bold',
                    }}
                  >
                    {!r.WashTestNo
                      ? 'Pending'
                      : String(r.WashTestRes || '').toUpperCase() === 'PASS'
                        ? `#${r.WashTestNo} (PASS)`
                        : Number(r.WashAppFlag || 0) > 0
                          ? `#${r.WashTestNo} (Approved)`
                          : `#${r.WashTestNo} (${r.WashTestRes} - Needs Approval)`}
                  </td>
                )}
                <td align="right">{r.StockQty ?? r.OutQty ?? r.outqty}</td>
                <td align="center">
                  <input
                    type="text"
                    style={{ width: 70 }}
                    value={r.EnterQty ?? 0}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, EnterQty: val } : row))
                      );
                    }}
                  />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={mode === 'lab-to-prod' ? 11 : 10} align="center" style={{ padding: 16, color: '#64748b' }}>
                  Select Unit and click Load Stock.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
