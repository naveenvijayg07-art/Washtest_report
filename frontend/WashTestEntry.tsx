import React, { useEffect, useState } from 'react';
import {
  APP_BASE,
  CareLabelItem,
  EmployeeOption,
  fetchContactMobile,
  fetchEntryInit,
  fetchFonoDetails,
  fetchLabBinStock,
  fetchUnitDetails,
  LabBinStockItem,
  submitWashTestEntry,
} from './api';

// ===== ENTRY SCREEN (From VB: WashTestReportEntry.aspx / .aspx.vb) =====

const COLOR_CHANGE_OPTIONS = [
  '1 Severe',
  '2 Considerable',
  '3 Noticeable',
  '4 Slight',
  '5 Negligible',
];

const LENGTH1_OPTIONS = ['Front Length HPS', 'In-Seam'];
const LENGTH2_OPTIONS = ['Back Length HPS', 'Out-Seam'];
const LENGTH3_OPTIONS = ['Sleeve Length', '½ Waist'];
const WIDTH1_OPTIONS = ['½ Chest', 'Seat'];
const WIDTH2_OPTIONS = ['Bottom', 'Leg-open'];

const ONE_WASH_REMARK_OPTIONS = [
  'Color change was observed',
  'Seam Open was observed',
  'Pilling was observed',
  'Fuzziness was observed',
  'Print peel off was observed',
  'Print loss was observed',
  'Removal of decorative items was observed',
  'Puckering was observed',
  'Cross stain was observed',
  'Over all garment SATISFACTORY',
  'Over all garment NOT SATISFACTORY',
];

const RUBBING_GRADES = ['1', '1-2', '2', '2-3', '3', '3-4', '4', '4-5', '5', 'NA'];
const PASS_FAIL_OPTIONS = ['FAIL', 'PASS'];
const RESULT_OPTIONS = ['FAIL', 'PASS', 'MARGINAL PASS'];
const WASH_RESULT_OPTIONS = ['', 'FAIL', 'PASS', 'MARGINAL PASS'];

// From VB: CalResult
function calResult(pern: number, valPlus: number, valMinus: number): string {
  if (pern >= 0) {
    if (pern > valPlus - 0.5 && pern <= valPlus + 0.5) return 'MARGINAL PASS';
    if (pern > valPlus + 0.5) return 'FAIL';
    return 'PASS';
  } else {
    if (pern < -(valMinus - 0.5) && pern >= -(valMinus + 0.5)) return 'MARGINAL PASS';
    if (pern < -(valMinus + 0.5)) return 'FAIL';
    return 'PASS';
  }
}

// From VB: CheckResult (always uses CalResult(perc, 1, 5))
function checkDimResult(perc: number): string {
  return calResult(perc, 1, 5);
}

// From VB: SpiralityResult
function spiralityResult(perc: number, buyer: string): string {
  const b = buyer.toUpperCase();
  if (b === 'H&M') return calResult(perc, 5, 5);
  if (b === 'BEST SELLER') return calResult(perc, 4, 4);
  if (b === 'TOM TAILOR') return calResult(perc, 2, 2);
  if (b === 'TOMMY') return calResult(perc, 5, 5);
  if (b === 'DESIGUAL') return calResult(perc, 3, 3);
  if (b === 'OVIESSE') return calResult(perc, 3, 3);
  return calResult(perc, 3, 3);
}

// From VB: RubbingRes
function getRubbingPassIndex(buyer: string, type: 'Dry' | 'Wet'): number {
  const b = buyer.toUpperCase();
  if (b === 'H&M') return type === 'Dry' ? 6 : 3;
  if (b === 'BEST SELLER') return type === 'Dry' ? 5 : 5;
  if (b === 'TOM TAILOR') return type === 'Dry' ? 5 : 3;
  if (b === 'TOMMY') return type === 'Dry' ? 6 : 4;
  if (b === 'DESIGUAL') return type === 'Dry' ? 6 : 5;
  if (b === 'OVIESSE') return type === 'Dry' ? 6 : 5;
  return type === 'Dry' ? 6 : 5;
}

function isValidNumber(val: string): boolean {
  if (val.trim() === '') return false;
  return !isNaN(Number(val));
}

function isValidDate(val: string): boolean {
  if (val.trim() === '') return false;
  const d = new Date(val);
  return !isNaN(d.getTime());
}

function toDayStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

interface DimRowState {
  headType: string;
  buyReq: string;
  bw: string;
  aw: string;
  perc: string;
  result: string;
  error: string;
}

export default function WashTestEntry({ userId }: { userId: number }) {
  // Wash Test Category: Sizeset (no GRN) vs Bulk Production (depends on Lab Bin Stock + HeadingSno)
  const [washCategory, setWashCategory] = useState<'Sizeset' | 'Bulk'>('Sizeset');
  const [labStock, setLabStock] = useState<LabBinStockItem[]>([]);
  const [selectedLabStockIdx, setSelectedLabStockIdx] = useState('');
  const [selectedHeadingSno, setSelectedHeadingSno] = useState('');

  // Dropdown lists
  const [units, setUnits] = useState<string[]>([]);
  const [fonos, setFonos] = useState<string[]>([]);
  const [contacts, setContacts] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [conditions, setConditions] = useState<string[]>(['']);
  const [checkedByList, setCheckedByList] = useState<EmployeeOption[]>([]);
  const [verifiedByList, setVerifiedByList] = useState<EmployeeOption[]>([]);
  const [careLabels, setCareLabels] = useState<CareLabelItem[]>([]);
  const [selectedCareIds, setSelectedCareIds] = useState<number[]>([]);

  // Header fields
  const [unit, setUnit] = useState('');
  const [subDate, setSubDate] = useState('');
  const [contact, setContact] = useState('');
  const [compDate, setCompDate] = useState('');
  const [mobile, setMobile] = useState('');
  const [prdnDate, setPrdnDate] = useState('');
  const [fono, setFono] = useState('');
  const [style, setStyle] = useState('');
  const [color, setColor] = useState('');
  const [buyer, setBuyer] = useState('');
  const [size, setSize] = useState('');
  const [condition, setCondition] = useState('');
  const [endUse, setEndUse] = useState('');
  const [quantity, setQuantity] = useState('');
  const [qtyError, setQtyError] = useState('*');

  // Requirement labels
  const [lblDimen] = useState('-4% & +4%');
  const [lblSpiral] = useState('4.0%');
  const [lblRub] = useState('*');

  // 5 Dimensional Stability rows
  const [dimRows, setDimRows] = useState<DimRowState[]>([
    { headType: LENGTH1_OPTIONS[0], buyReq: '', bw: '', aw: '', perc: '', result: 'FAIL', error: '*' },
    { headType: LENGTH2_OPTIONS[0], buyReq: '', bw: '', aw: '', perc: '', result: 'FAIL', error: '*' },
    { headType: LENGTH3_OPTIONS[0], buyReq: '', bw: '', aw: '', perc: '', result: 'FAIL', error: '*' },
    { headType: WIDTH1_OPTIONS[0], buyReq: '', bw: '', aw: '', perc: '', result: 'FAIL', error: '*' },
    { headType: WIDTH2_OPTIONS[0], buyReq: '', bw: '', aw: '', perc: '', result: 'FAIL', error: '*' },
  ]);

  // Appearance After Wash
  const [oneWashText, setOneWashText] = useState('');
  const [oneWashRemark, setOneWashRemark] = useState(ONE_WASH_REMARK_OPTIONS[0]);
  const [wash1, setWash1] = useState(RESULT_OPTIONS[0]);
  const [wash2, setWash2] = useState('');
  const [wash3, setWash3] = useState('');
  const [wash4, setWash4] = useState('');
  const [wash5, setWash5] = useState('');

  // Spirality
  const [spLength, setSpLength] = useState('');
  const [spDeviation, setSpDeviation] = useState('');
  const [spPercent, setSpPercent] = useState('');
  const [spResult, setSpResult] = useState(RESULT_OPTIONS[0]);
  const [spError, setSpError] = useState('*');

  // Color Change Staining
  const [colorChangeIdx, setColorChangeIdx] = useState(0);
  const [colorRes, setColorRes] = useState(RESULT_OPTIONS[0]);

  // Rubbing
  const [dryGradeIdx, setDryGradeIdx] = useState(0);
  const [dryRes, setDryRes] = useState(PASS_FAIL_OPTIONS[0]);
  const [wetDarkIdx, setWetDarkIdx] = useState(0);
  const [wetDarkRes, setWetDarkRes] = useState(PASS_FAIL_OPTIONS[0]);

  // Image & People
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [fileLabel, setFileLabel] = useState('*');
  const [checkedBy, setCheckedBy] = useState('');
  const [verifiedBy, setVerifiedBy] = useState('');
  const [submitDisabled, setSubmitDisabled] = useState(false);

  // Set page background matching <body bgcolor="#D6F8DD">
  useEffect(() => {
    document.title = 'WASH TEST REPORT';
    const prevBg = document.body.style.backgroundColor;
    document.body.style.backgroundColor = '#D6F8DD';
    return () => {
      document.body.style.backgroundColor = prevBg;
    };
  }, []);

  // From VB: BtnNewEntry_Click
  async function handleNewEntry() {
    try {
      const data = await fetchEntryInit();
      setUnits(['Select', ...data.units]);
      setUnit('Select');
      setFonos(['Select', ...data.fonos]);
      setFono('Select');
      setCareLabels(data.careLabels);
      setSelectedCareIds([]);
      setLabStock([]);
      setSelectedLabStockIdx('');
      setSelectedHeadingSno('');
      setSubmitDisabled(false);
      setFileLabel('');
      setImageFile(null);

      setBuyer('');
      setCompDate('');
      setSpDeviation('');
      setEndUse('');
      setSpLength('');
      setSpPercent('');
      setQuantity('');
      setStyle('');
      setDimRows((prev) =>
        prev.map((r) => ({ ...r, buyReq: '', bw: '', aw: '', perc: '' }))
      );
    } catch (err: any) {
      window.alert(err.message);
    }
  }

  // From VB: ComboUnit_SelectedIndexChanged
  async function handleUnitChange(newUnit: string) {
    setUnit(newUnit);
    setSelectedHeadingSno('');
    setSelectedLabStockIdx('');
    setLabStock([]);
    setFono('Select');
    setColor('');
    setSize('');
    setBuyer('');
    setStyle('');
    setEndUse('');
    if (!newUnit || newUnit === 'Select') return;
    try {
      const data = await fetchUnitDetails(newUnit, userId);
      setContacts(['Select', ...data.contacts]);
      setContact('Select');
      setCheckedByList(data.checkedByList);
      setCheckedBy('Select');
      setVerifiedByList(data.verifiedByList);
      setVerifiedBy('Select');

      if (washCategory === 'Bulk') {
        const stockRes = await fetchLabBinStock(newUnit);
        setLabStock(stockRes.rows);
      }
    } catch (err: any) {
      window.alert(err.message);
    }
  }

  async function handleWashCategoryChange(nextCat: 'Sizeset' | 'Bulk') {
    setWashCategory(nextCat);
    setSelectedHeadingSno('');
    setSelectedLabStockIdx('');
    if (nextCat === 'Bulk' && unit && unit !== 'Select') {
      try {
        const stockRes = await fetchLabBinStock(unit);
        setLabStock(stockRes.rows);
      } catch {
        setLabStock([]);
      }
    } else {
      setLabStock([]);
    }
  }

  async function handleSelectLabStock(idxStr: string) {
    setSelectedLabStockIdx(idxStr);
    if (idxStr === '') {
      setSelectedHeadingSno('');
      return;
    }
    const item = labStock[Number(idxStr)];
    if (!item) return;
    setSelectedHeadingSno(item.HeadingSno || item.StkRefNo || '');
    await handleFonoChange(item.Fono);
    if (item.Colourname) setColor(item.Colourname);
    if (item.Sizename) setSize(item.Sizename);
    if (item.StockQty !== undefined) handleQuantityChange(String(item.StockQty));
  }

  // From VB: ComboContact_SelectedIndexChanged
  async function handleContactChange(newContact: string) {
    setContact(newContact);
    if (!newContact || newContact === 'Select') return;
    try {
      const data = await fetchContactMobile(newContact);
      setMobile(data.mobile || '');
    } catch {
      // VB uses On Error Resume Next
    }
  }

  // From VB: comboFono_SelectedIndexChanged
  async function handleFonoChange(newFono: string) {
    setFono(newFono);
    setDimRows((prev) => prev.map((r, i) => (i === 0 ? { ...r, error: '*' } : r)));
    setSpError('*');
    setDryGradeIdx(0);
    setDryRes(PASS_FAIL_OPTIONS[0]);
    setWetDarkIdx(0);
    setWetDarkRes(PASS_FAIL_OPTIONS[0]);

    if (!newFono || newFono === 'Select') return;
    try {
      const data = await fetchFonoDetails(newFono);
      setBuyer(data.buyer);
      setStyle(data.style);
      setEndUse(data.endUse);

      const conds = [''];
      if (data.buyer === 'TOMMY') conds.push('CPL Program');
      else if (data.buyer === 'DESIGUAL') conds.push('Viscose');
      setConditions(conds);
      setCondition('');

      setColors(data.colors);
      setColor(data.colors[0] || '');
      setSizes(data.sizes);
      setSize(data.sizes[0] || '');
    } catch {
      // VB uses On Error Resume Next
    }
  }

  // From VB: TextQuantity_TextChanged
  function handleQuantityChange(val: string) {
    setQuantity(val);
    setQtyError(isValidNumber(val) ? '' : 'Enter valid data..');
  }

  // From VB: BtnCalculate_Click
  function handleCalculate() {
    if (buyer === '') {
      window.alert('Select FoNo for buyer detail..');
      return;
    }

    const rowLabels = ['Length 1', 'Length 2', 'Length 3', 'Width 1', 'Width 2'];
    setDimRows((prev) =>
      prev.map((r, idx) => {
        const valid = isValidNumber(r.bw) && isValidNumber(r.aw) && isValidNumber(r.buyReq);
        const error = valid ? '' : `Enter valid data in ${rowLabels[idx]}..`;
        const bwNum = Number(r.bw) || 0;
        const awNum = Number(r.aw) || 0;
        const percNum = bwNum === 0 ? 0 : Math.round(((awNum - bwNum) / bwNum) * 100 * 10) / 10;
        const result = checkDimResult(percNum);
        return {
          ...r,
          error,
          perc: String(percNum),
          result,
        };
      })
    );
  }

  // From VB: TextLength_TextChanged & TextDeviation_TextChanged
  function updateSpirality(newLen: string, newDev: string) {
    const valid = isValidNumber(newLen) && isValidNumber(newDev);
    setSpError(valid ? '' : 'Enter valid data..');
    if (newDev === '' || newLen === '') return;
    if (buyer === '') {
      window.alert('Select FoNo for buyer detail..');
      return;
    }
    const lenNum = Number(newLen) || 0;
    const devNum = Number(newDev) || 0;
    const percNum = lenNum === 0 ? 0 : Math.round((devNum / lenNum) * 100 * 100) / 100;
    setSpPercent(String(percNum));
    setSpResult(spiralityResult(percNum, buyer));
  }

  // From VB: comboColorChange_SelectedIndexChanged
  function handleColorChangeIdx(idx: number) {
    setColorChangeIdx(idx);
    if (idx < 2) setColorRes('FAIL');
    else if (idx === 2) setColorRes('MARGINAL PASS');
    else setColorRes('PASS');
  }

  // From VB: ComboDryGrade_SelectedIndexChanged & comboWetDark_SelectedIndexChanged
  function handleDryGradeChange(idx: number) {
    setDryGradeIdx(idx);
    setDryRes(idx < getRubbingPassIndex(buyer, 'Dry') ? 'FAIL' : 'PASS');
  }

  function handleWetDarkChange(idx: number) {
    setWetDarkIdx(idx);
    setWetDarkRes(idx < getRubbingPassIndex(buyer, 'Wet') ? 'FAIL' : 'PASS');
  }

  function toggleCareLabel(pictureId: number) {
    setSelectedCareIds((prev) =>
      prev.includes(pictureId) ? prev.filter((id) => id !== pictureId) : [...prev, pictureId]
    );
  }

  // From VB: BtnSubmit_Click
  async function handleSubmit() {
    if (washCategory === 'Bulk' && !selectedHeadingSno) {
      window.alert('Select Lab Bin Stock (HeadingSno)..');
      return;
    }
    if (unit.toUpperCase() === 'SELECT' || fono.toUpperCase() === 'SELECT') {
      window.alert('Select Unit and Fono');
      return;
    }
    if (color === '' || fono === '' || unit === '' || size === '' || buyer === '') {
      window.alert('Fields should not left blank..');
      return;
    }
    if (!isValidDate(subDate) || !isValidDate(compDate) || !isValidDate(prdnDate)) {
      window.alert('Enter valid date ..');
      return;
    }
    if (quantity === '') {
      window.alert('Quantity is blank, please check..');
      return;
    }

    const today = toDayStart(new Date());
    const subD = toDayStart(new Date(subDate));
    const compD = toDayStart(new Date(compDate));
    if (subD > today || compD > today || subD > compD) {
      window.alert('Select valid date ..');
      return;
    }

    if (
      dimRows.some((r) => r.error !== '') ||
      qtyError !== '' ||
      spError !== ''
    ) {
      window.alert('Clear all Error');
      return;
    }

    if (
      contact.toUpperCase() === 'SELECT' ||
      checkedBy.toUpperCase() === 'SELECT' ||
      verifiedBy.toUpperCase() === 'SELECT'
    ) {
      window.alert('Select Person.');
      return;
    }

    if (checkedBy === verifiedBy) {
      window.alert('Checker and verifier should not be same..');
      return;
    }

    if (!imageFile) {
      window.alert('Browse Image ( size < 100kb )..');
      return;
    }
    if (imageFile.size / 1024 > 100) {
      window.alert('Image size should be less than 100kb..');
      return;
    }

    setSubmitDisabled(true);

    try {
      const fd = new FormData();
      fd.append('userId', String(userId));
      fd.append('unit', unit);
      fd.append('contact', contact);
      fd.append('mobile', mobile);
      fd.append('fono', fono);
      fd.append('color', color);
      fd.append('size', size);
      fd.append('subDate', subDate);
      fd.append('compDate', compDate);
      fd.append('prdnDate', prdnDate);
      fd.append('quantity', quantity);
      fd.append('condition', condition);
      fd.append('dimTest', lblDimen);
      fd.append('spTest', lblSpiral);
      fd.append('rubTest', lblRub);
      fd.append('dimRows', JSON.stringify(dimRows));
      fd.append('oneWashText', oneWashText);
      fd.append('oneWashRemark', oneWashRemark);
      fd.append('wash1', wash1);
      fd.append('wash2', wash2);
      fd.append('wash3', wash3);
      fd.append('wash4', wash4);
      fd.append('wash5', wash5);
      fd.append('spWL', spLength);
      fd.append('spDev', spDeviation);
      fd.append('spPerc', spPercent);
      fd.append('spRes', spResult);
      fd.append('colorChange', COLOR_CHANGE_OPTIONS[colorChangeIdx]);
      fd.append('colorRes', colorRes);
      fd.append('dryGrade', RUBBING_GRADES[dryGradeIdx]);
      fd.append('dryRes', dryRes);
      fd.append('wetDarkGrade', RUBBING_GRADES[wetDarkIdx]);
      fd.append('wetDarkRes', wetDarkRes);
      fd.append('wetLightGrade', '');
      fd.append('wetLightRes', '');
      fd.append(
        'comments',
        washCategory === 'Bulk' ? `Bulk:${selectedHeadingSno}` : 'Sizeset'
      );
      fd.append('checkedBy', checkedBy);
      fd.append('verifiedBy', verifiedBy);
      fd.append('careIds', JSON.stringify(selectedCareIds));
      fd.append('image', imageFile);

      const res = await submitWashTestEntry(fd);
      setBuyer('');
      setCompDate('');
      setSpDeviation('');
      setEndUse('');
      setSpLength('');
      setSpPercent('');
      setQuantity('');
      setStyle('');
      setDimRows((prev) =>
        prev.map((r) => ({ ...r, buyReq: '', bw: '', aw: '', perc: '' }))
      );
      window.alert(res.message);
    } catch (err: any) {
      window.alert(err.message);
    }
  }

  const rowTypeOptions = [
    LENGTH1_OPTIONS,
    LENGTH2_OPTIONS,
    LENGTH3_OPTIONS,
    WIDTH1_OPTIONS,
    WIDTH2_OPTIONS,
  ];
  const rowLabels = ['Length 1', 'Length 2', 'Length 3', 'Width 1', 'Width 2'];

  return (
    <div className="erp-card" style={{ backgroundColor: '#D6F8DD' }}>
      <h3 style={{ margin: '0 0 10px 0', fontFamily: 'Verdana, sans-serif', color: '#1b4d2e' }}>
        WASH TEST REPORT ENTRY
      </h3>
      <table style={{ width: '100%' }}>
      <tbody>
        <tr>
          <td style={{ verticalAlign: 'top' }}>
            <div>
              <table>
                <tbody>
                  <tr>
                    <td>
                      <button
                        type="button"
                        onClick={handleNewEntry}
                        style={{ backgroundColor: '#A9E5E7' }}
                      >
                        NEW Entry
                      </button>
                    </td>
                    <td>
                      <select
                        value={washCategory}
                        onChange={(e) => handleWashCategoryChange(e.target.value as 'Sizeset' | 'Bulk')}
                      >
                        <option value="Sizeset">Sizeset Wash Test</option>
                        <option value="Bulk">Bulk Production Wash Test</option>
                      </select>
                    </td>
                    <td colSpan={2}>
                      {washCategory === 'Bulk' && (
                        <>
                          <select
                            value={selectedLabStockIdx}
                            onChange={(e) => handleSelectLabStock(e.target.value)}
                          >
                            <option value="">Select Lab Bin Stock (HeadingSno)... *</option>
                            {labStock.map((s, i) => (
                              <option key={i} value={String(i)}>
                                {s.HeadingSno || s.StkRefNo} | {s.Fono} | {s.Colourname} | {s.Sizename} ({s.StockQty})
                              </option>
                            ))}
                          </select>
                          <span style={{ color: 'Red', marginLeft: 4 }}>*</span>
                        </>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td>
                      Sample Drawn From <span style={{ color: 'Red' }}>*</span>:
                    </td>
                    <td>
                      <select value={unit} onChange={(e) => handleUnitChange(e.target.value)}>
                        {units.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td align="right">
                      Sample submission Date <span style={{ color: 'Red' }}>*</span>:
                    </td>
                    <td>
                      <input
                        type="date"
                        value={subDate}
                        onChange={(e) => setSubDate(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td>
                      Test Given By <span style={{ color: 'Red' }}>*</span>:
                    </td>
                    <td>
                      <select value={contact} onChange={(e) => handleContactChange(e.target.value)}>
                        {contacts.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td align="right">
                      Test Completion Date <span style={{ color: 'Red' }}>*</span>:
                    </td>
                    <td>
                      <input
                        type="date"
                        value={compDate}
                        onChange={(e) => setCompDate(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td>Mobile No:</td>
                    <td>
                      <input
                        type="text"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                      />
                    </td>
                    <td align="right">
                      Production Date <span style={{ color: 'Red' }}>*</span>:
                    </td>
                    <td>
                      <input
                        type="date"
                        value={prdnDate}
                        onChange={(e) => setPrdnDate(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td>
                      Fo No <span style={{ color: 'Red' }}>*</span>:
                    </td>
                    <td>
                      <select
                        value={fono}
                        disabled={washCategory === 'Bulk' && Boolean(selectedHeadingSno)}
                        style={{ width: 150 }}
                        onChange={(e) => handleFonoChange(e.target.value)}
                      >
                        {fonos.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td align="right">Style Name:</td>
                    <td>
                      <input type="text" value={style} readOnly />
                    </td>
                  </tr>
                  <tr>
                    <td>
                      Color <span style={{ color: 'Red' }}>*</span>:
                    </td>
                    <td>
                      <select
                        value={color}
                        disabled={washCategory === 'Bulk' && Boolean(selectedHeadingSno)}
                        style={{ width: 150 }}
                        onChange={(e) => setColor(e.target.value)}
                      >
                        {colors.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td align="right">Buyer Name:</td>
                    <td>
                      <input type="text" value={buyer} readOnly />
                    </td>
                  </tr>
                  <tr>
                    <td>
                      Size <span style={{ color: 'Red' }}>*</span>:
                    </td>
                    <td>
                      <select
                        value={size}
                        disabled={washCategory === 'Bulk' && Boolean(selectedHeadingSno)}
                        style={{ width: 150 }}
                        onChange={(e) => setSize(e.target.value)}
                      >
                        {sizes.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td align="right">&nbsp;Condition (if Any)</td>
                    <td>
                      <select value={condition} onChange={(e) => setCondition(e.target.value)}>
                        {conditions.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                  <tr>
                    <td>End Use:</td>
                    <td>
                      <input type="text" value={endUse} readOnly />
                    </td>
                  </tr>
                  <tr>
                    <td>
                      Output Quantity <span style={{ color: 'Red' }}>*</span>:
                    </td>
                    <td>
                      <input
                        type="text"
                        value={quantity}
                        onChange={(e) => handleQuantityChange(e.target.value)}
                      />
                    </td>
                    <td>
                      <span style={{ color: 'Red' }}>{qtyError}</span>
                    </td>
                  </tr>
                </tbody>
              </table>

              <table>
                <tbody>
                  <tr>
                    <td style={{ width: 275 }}>1.Dimensional stability to Washing</td>
                    <td align="right" style={{ width: 220 }}>
                      Req: <span>{lblDimen}</span>&nbsp;&nbsp;
                    </td>
                  </tr>
                </tbody>
              </table>

              <table border={1} cellPadding={4} cellSpacing={0} style={{ borderCollapse: 'collapse', borderColor: '#cbd5e1', backgroundColor: '#ffffff' }}>
                <tbody>
                  <tr>
                    <td></td>
                    <td></td>
                    <td>Buyer Req.</td>
                    <td align="center">B / W (in cm)</td>
                    <td align="center">A/1st Wash</td>
                    <td align="center">%</td>
                    <td align="center">Result</td>
                    <td></td>
                  </tr>
                  {dimRows.map((row, idx) => (
                    <tr key={rowLabels[idx]}>
                      <td>{rowLabels[idx]}</td>
                      <td>
                        <select
                          value={row.headType}
                          onChange={(e) =>
                            setDimRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, headType: e.target.value } : r))
                            )
                          }
                        >
                          {rowTypeOptions[idx].map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="text"
                          style={{ width: 100 }}
                          value={row.buyReq}
                          onChange={(e) =>
                            setDimRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, buyReq: e.target.value } : r))
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          style={{ width: 100 }}
                          value={row.bw}
                          onChange={(e) =>
                            setDimRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, bw: e.target.value } : r))
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          style={{ width: 100 }}
                          value={row.aw}
                          onChange={(e) =>
                            setDimRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, aw: e.target.value } : r))
                            )
                          }
                        />
                      </td>
                      <td>
                        <input type="text" style={{ width: 80 }} value={row.perc} readOnly />
                      </td>
                      <td>
                        <select value={row.result} disabled>
                          {RESULT_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <span style={{ color: 'Red' }}>{row.error}</span>
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td colSpan={6} align="right">
                      <button
                        type="button"
                        onClick={handleCalculate}
                        style={{ fontSize: 'smaller', height: 21 }}
                      >
                        CALCULATE
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>

              <table>
                <tbody>
                  <tr>
                    <td>2. Appearance After Wash&nbsp; :&nbsp;</td>
                    <td>Wash-1</td>
                    <td>Wash-2</td>
                    <td>Wash-3</td>
                    <td>Wash-4</td>
                    <td>Wash-5</td>
                  </tr>
                  <tr>
                    <td>
                      <input
                        type="text"
                        style={{ width: 100 }}
                        value={oneWashText}
                        onChange={(e) => setOneWashText(e.target.value)}
                      />{' '}
                      <select
                        value={oneWashRemark}
                        onChange={(e) => setOneWashRemark(e.target.value)}
                      >
                        {ONE_WASH_REMARK_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        style={{ width: 70 }}
                        value={wash1}
                        onChange={(e) => setWash1(e.target.value)}
                      >
                        {RESULT_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                    {[
                      [wash2, setWash2],
                      [wash3, setWash3],
                      [wash4, setWash4],
                      [wash5, setWash5],
                    ].map(([val, setter], i) => (
                      <td key={i}>
                        <select
                          style={{ width: 70 }}
                          value={val as string}
                          onChange={(e) => (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)}
                        >
                          {WASH_RESULT_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>

              <table border={1} cellPadding={4} style={{ borderCollapse: 'collapse', borderColor: '#cbd5e1', backgroundColor: '#ffffff' }}>
                <tbody>
                  <tr>
                    <td>3.Spirality</td>
                    <td>&nbsp;Width/Length</td>
                    <td align="center">Deviatoin</td>
                    <td align="center">%</td>
                    <td>
                      Req:<span>{lblSpiral}</span>
                    </td>
                  </tr>
                  <tr>
                    <td></td>
                    <td>
                      <input
                        type="text"
                        style={{ width: 100 }}
                        value={spLength}
                        onChange={(e) => {
                          setSpLength(e.target.value);
                          updateSpirality(e.target.value, spDeviation);
                        }}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        style={{ width: 100 }}
                        value={spDeviation}
                        onChange={(e) => {
                          setSpDeviation(e.target.value);
                          updateSpirality(spLength, e.target.value);
                        }}
                      />
                    </td>
                    <td>
                      <input type="text" style={{ width: 80 }} value={spPercent} readOnly />
                    </td>
                    <td>
                      <select value={spResult} disabled style={{ width: 120 }}>
                        {RESULT_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td style={{ borderStyle: 'none' }}>
                      <span style={{ color: 'Red' }}>{spError}</span>
                    </td>
                  </tr>
                </tbody>
              </table>

              <table>
                <tbody>
                  <tr>
                    <td>4. Color Change Staining:</td>
                    <td>
                      <select
                        value={colorChangeIdx}
                        onChange={(e) => handleColorChangeIdx(Number(e.target.value))}
                      >
                        {COLOR_CHANGE_OPTIONS.map((opt, idx) => (
                          <option key={opt} value={idx}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>Result</td>
                    <td>
                      <select value={colorRes} disabled>
                        {RESULT_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                </tbody>
              </table>

              <table border={1} cellPadding={4} style={{ borderCollapse: 'collapse', borderColor: '#cbd5e1', backgroundColor: '#ffffff' }}>
                <tbody>
                  <tr>
                    <td>5.Colour Fastness to DRY &amp; WET Rubbing :</td>
                    <td>Grade</td>
                    <td>Result:</td>
                  </tr>
                  <tr>
                    <td align="right">Dry Rubbing :</td>
                    <td>
                      <select
                        value={dryGradeIdx}
                        onChange={(e) => handleDryGradeChange(Number(e.target.value))}
                      >
                        {RUBBING_GRADES.map((g, idx) => (
                          <option key={g} value={idx}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select value={dryRes} disabled>
                        {PASS_FAIL_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                  <tr>
                    <td align="right">Wet Rubbing :</td>
                    <td>
                      <select
                        value={wetDarkIdx}
                        onChange={(e) => handleWetDarkChange(Number(e.target.value))}
                      >
                        {RUBBING_GRADES.map((g, idx) => (
                          <option key={g} value={idx}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select value={wetDarkRes} disabled>
                        {PASS_FAIL_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                </tbody>
              </table>

              <table>
                <tbody>
                  <tr>
                    <td>
                      Image <span style={{ color: 'Red' }}>*</span>: <br />
                      (Size&lt;100kb)
                    </td>
                    <td>
                      <table>
                        <tbody>
                          <tr>
                            <td>
                              <input
                                type="file"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] || null;
                                  setImageFile(f);
                                  setFileLabel(f ? f.name : '*');
                                }}
                              />
                            </td>
                          </tr>
                          <tr>
                            <td>
                              <span style={{ color: 'Red', fontSize: 'small' }}>{fileLabel}</span>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </td>
                  </tr>
                </tbody>
              </table>

              <table>
                <tbody>
                  <tr>
                    <td>
                      <select
                        style={{ width: 170 }}
                        value={checkedBy}
                        onChange={(e) => setCheckedBy(e.target.value)}
                      >
                        <option value="Select">Select</option>
                        {checkedByList.map((emp) => (
                          <option key={emp.EmployeeID} value={emp.EmployeeName}>
                            {emp.EmployeeName}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        style={{ width: 150 }}
                        value={verifiedBy}
                        onChange={(e) => setVerifiedBy(e.target.value)}
                      >
                        <option value="Select">Select</option>
                        {verifiedByList.map((emp) => (
                          <option key={emp.EmployeeID} value={emp.EmployeeName}>
                            {emp.EmployeeName}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>&nbsp;&nbsp;</td>
                    <td>
                      <button
                        type="button"
                        disabled={submitDisabled}
                        onClick={handleSubmit}
                        style={{ backgroundColor: '#669900', width: 90 }}
                      >
                        SUBMIT
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => {
                          window.location.href = `${APP_BASE}/WashTestReportMain.aspx?UserId=${userId}`;
                        }}
                        style={{ backgroundColor: '#009933', width: 90 }}
                      >
                        Main Page
                      </button>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      Checked By <span style={{ color: 'Red' }}>*</span>
                    </td>
                    <td>
                      &nbsp;Verified By <span style={{ color: 'Red' }}>*</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </td>

          <td style={{ verticalAlign: 'top' }}>
            <div style={{ height: 700, overflow: 'scroll' }}>
              <table
                border={1}
                cellPadding={3}
                style={{
                  backgroundColor: 'White',
                  borderColor: '#CCCCCC',
                  fontFamily: 'Arial',
                  borderCollapse: 'collapse',
                }}
              >
                <thead>
                  <tr style={{ color: 'White', fontWeight: 'bold', backgroundColor: '#006699' }}>
                    <th></th>
                    <th>Picture ID</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {careLabels.map((item) => (
                    <tr key={item.pictureId} style={{ color: '#000066' }}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedCareIds.includes(item.pictureId)}
                          onChange={() => toggleCareLabel(item.pictureId)}
                        />
                      </td>
                      <td align="center" valign="middle">
                        {item.pictureId}
                      </td>
                      <td>
                        <img src={`${APP_BASE}${item.pictureUrl}`} alt={String(item.pictureId)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
    </div>
  );
}
