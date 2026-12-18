// Business rules and calculation logic for Wash Test Report
// Migrated from WashTestReportEntry.aspx.vb, WashTestReport.aspx.vb, WashTestDashBoard.aspx.vb

// ===== STATIC DROPDOWN OPTIONS (From VB: WashTestReportEntry.form1_Init) =====

export const COLOR_CHANGE_OPTIONS = [
  '1 Severe',
  '2 Considerable',
  '3 Noticeable',
  '4 Slight',
  '5 Negligible',
];

export const LENGTH1_OPTIONS = ['Front Length HPS', 'In-Seam'];
export const LENGTH2_OPTIONS = ['Back Length HPS', 'Out-Seam'];
export const LENGTH3_OPTIONS = ['Sleeve Length', '½ Waist'];
export const WIDTH1_OPTIONS = ['½ Chest', 'Seat'];
export const WIDTH2_OPTIONS = ['Bottom', 'Leg-open'];

export const ONE_WASH_REMARK_OPTIONS = [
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

export const RUBBING_GRADES = ['1', '1-2', '2', '2-3', '3', '3-4', '4', '4-5', '5', 'NA'];
export const PASS_FAIL_OPTIONS = ['FAIL', 'PASS'];
export const RESULT_OPTIONS = ['FAIL', 'PASS', 'MARGINAL PASS'];

// ===== CORE RESULT CALCULATION (From VB: WashTestReportEntry.CalResult) =====

// Compares a percentage value against positive/negative tolerance limits with a 0.5 marginal band.
export function calResult(pern: number, valPlus: number, valMinus: number): string {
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

// ===== DIMENSIONAL STABILITY (From VB: WashTestReportEntry.BtnCalculate_Click & CheckResult) =====

// Computes dimensional stability percentage rounded to 1 decimal place: Math.Round((AW - BW) / BW * 100, 1)
export function calcDimPercent(bw: number, aw: number): number {
  if (bw === 0) return 0;
  return Math.round(((aw - bw) / bw) * 100 * 10) / 10;
}

// Evaluates dimensional stability result.
// Note: In VB CheckResult, all buyer-specific branches are commented out and it always calls CalResult(perc, 1, 5).
export function checkDimResult(perc: number, _buyer?: string, _condition?: string): string {
  /* Commented out in VB WashTestReportEntry.CheckResult:
  if (buyer === 'H&M') return calResult(perc, 5, 5);
  if (buyer === 'BEST SELLER') return calResult(perc, 5, 5);
  if (buyer === 'TOM TAILOR') return calResult(perc, 4, 4);
  if (buyer === 'TOMMY') return condition?.toUpperCase() === 'CPL PROGRAM' ? calResult(perc, 3, 3) : calResult(perc, 3, 6);
  if (buyer === 'DESIGUAL') return condition?.toUpperCase() === 'VISCOSE' ? calResult(perc, 5, 5) : calResult(perc, 3, 3);
  if (buyer === 'OVIESSE') return calResult(perc, 2, 4);
  if (buyer === 'ORIGINAL MARINES') return calResult(perc, 0, 3);
  return calResult(perc, 1, 3);
  */
  return calResult(perc, 1, 5);
}

// ===== SPIRALITY (From VB: WashTestReportEntry.TextDeviation_TextChanged, TextLength_TextChanged, SpiralityResult) =====

// Computes spirality percentage rounded to 2 decimal places: Math.Round((Deviation / Length) * 100, 2)
export function calcSpiralityPercent(deviation: number, length: number): number {
  if (length === 0) return 0;
  return Math.round((deviation / length) * 100 * 100) / 100;
}

// Evaluates spirality result using buyer-wise limits.
export function spiralityResult(perc: number, buyer: string): string {
  const b = buyer.toUpperCase();
  if (b === 'H&M') return calResult(perc, 5, 5);
  if (b === 'BEST SELLER') return calResult(perc, 4, 4);
  if (b === 'TOM TAILOR') return calResult(perc, 2, 2);
  if (b === 'TOMMY') return calResult(perc, 5, 5);
  if (b === 'DESIGUAL') return calResult(perc, 3, 3);
  if (b === 'OVIESSE') return calResult(perc, 3, 3);
  return calResult(perc, 3, 3);
}

// ===== RUBBING GRADE PASS INDEX (From VB: WashTestReportEntry.RubbingRes) =====

// Returns the minimum passing index in RUBBING_GRADES for Dry or Wet rubbing per buyer.
export function getRubbingPassIndex(buyer: string, type: 'Dry' | 'Wet'): number {
  const b = buyer.toUpperCase();
  if (b === 'H&M') return type === 'Dry' ? 6 : 3;
  if (b === 'BEST SELLER') return type === 'Dry' ? 5 : 5;
  if (b === 'TOM TAILOR') return type === 'Dry' ? 5 : 3;
  if (b === 'TOMMY') return type === 'Dry' ? 6 : 4;
  if (b === 'DESIGUAL') return type === 'Dry' ? 6 : 5;
  if (b === 'OVIESSE') return type === 'Dry' ? 6 : 5;
  return type === 'Dry' ? 6 : 5;
}

// From VB: ComboDryGrade_SelectedIndexChanged & comboWetDark_SelectedIndexChanged
export function rubbingResult(gradeIndex: number, buyer: string, type: 'Dry' | 'Wet'): string {
  return gradeIndex < getRubbingPassIndex(buyer, type) ? 'FAIL' : 'PASS';
}

// ===== COLOR CHANGE RESULT (From VB: WashTestReportEntry.comboColorChange_SelectedIndexChanged) =====

export function colorChangeResult(selectedIndex: number): string {
  if (selectedIndex < 2) return 'FAIL';
  if (selectedIndex === 2) return 'MARGINAL PASS';
  return 'PASS';
}

// ===== OVERALL RESULT AGGREGATION (From VB: WashTestReportEntry.BtnSubmit_Click) =====

export interface OverallResultInput {
  dimResults: string[];     // comboResult1, comboResult2, comboResult3, comboWidth1Result, comboWidth2Result
  dryRes: string;           // ComboDryRes
  wetDarkRes: string;       // comboWetDarkRes
  washResults: string[];    // comboWash1..comboWash5
  colorRes: string;         // comboColorRes
  spRes: string;            // comboResult (Spirality)
}

export interface OverallResultOutput {
  dRes: string;
  cRes: string;
  wash: string;
  pill: string;
  pillRes: string;
  overRes: string;
}

function aggregateStatuses(statuses: string[]): string {
  if (statuses.some((s) => s === 'FAIL')) return 'FAIL';
  if (statuses.some((s) => s === 'MARGINAL PASS')) return 'MARGINAL PASS';
  return 'PASS';
}

// Computes dRes, cRes, wash, pillRes, and overallRes identically to BtnSubmit_Click.
export function computeOverallResults(input: OverallResultInput): OverallResultOutput {
  const dRes = aggregateStatuses(input.dimResults);
  const cRes = aggregateStatuses([input.dryRes, input.wetDarkRes]);
  const wash = aggregateStatuses(input.washResults);
  const pill = '5 : No Pilling';
  const pillRes = 'PASS';
  const overRes = aggregateStatuses([dRes, cRes, pillRes, input.colorRes, input.spRes, wash]);

  return { dRes, cRes, wash, pill, pillRes, overRes };
}

// ===== RESULT CELL COLOR (From VB: WashTestReport.ColorSec & WashTestDashBoard.WashReportDash) =====

export function getResultColor(res: string): string {
  const upper = (res || '').toUpperCase();
  if (upper === 'PASS') return '#33CC33';
  if (upper === 'MARGINAL PASS') return 'Yellow';
  if (upper === 'FAIL') return '#FF9999';
  return 'White';
}
