// Small API helper functions that call the Node.js backend

export const APP_BASE = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data as T;
}

// ===== ENTRY SCREEN APIs =====

export interface CareLabelItem {
  pictureId: number;
  careIns: string;
  pictureUrl: string;
}

export interface EmployeeOption {
  EmployeeName: string;
  EmployeeID: number;
}

export async function fetchEntryInit(): Promise<{
  units: string[];
  fonos: string[];
  careLabels: CareLabelItem[];
}> {
  const res = await fetch(`${API_BASE}/entry/init`);
  return handleJson(res);
}

export async function fetchUnitDetails(
  unit: string,
  userId: number
): Promise<{
  contacts: string[];
  checkedByList: EmployeeOption[];
  verifiedByList: EmployeeOption[];
}> {
  const params = new URLSearchParams({ unit, userId: String(userId) });
  const res = await fetch(`${API_BASE}/entry/unit-details?${params}`);
  return handleJson(res);
}

export async function fetchContactMobile(contactName: string): Promise<{ mobile: string }> {
  const params = new URLSearchParams({ contactName });
  const res = await fetch(`${API_BASE}/entry/contact-mobile?${params}`);
  return handleJson(res);
}

export async function fetchFonoDetails(fono: string): Promise<{
  buyer: string;
  style: string;
  endUse: string;
  colors: string[];
  sizes: string[];
}> {
  const params = new URLSearchParams({ fono });
  const res = await fetch(`${API_BASE}/entry/fono-details?${params}`);
  return handleJson(res);
}

export async function submitWashTestEntry(formData: FormData): Promise<{
  message: string;
  testReportEnno: number;
}> {
  const res = await fetch(`${API_BASE}/entry/submit`, {
    method: 'POST',
    body: formData,
  });
  return handleJson(res);
}

// ===== MAIN SCREEN APIs =====

export interface MainTestRow {
  TestReportEnno: number;
  Dateandtime: string;
  sCode: string;
  FoNo: string;
  Buyername: string;
  Stylename: string;
  OverAllRes: string;
  Userid: number;
  AppFlag: number | null;
  Suggestion: string | null;
  Comments?: string | null;
  CheckedApproved?: boolean; // Checked stage done (or old approval)
  VerifiedApproved?: boolean; // Verified stage done (AppFlag)
  VerifiedById?: number | null; // employee chosen as Verified By on the report
}

export async function fetchMainUnits(): Promise<{
  units: Array<{ sCode: string; PartyID: number }>;
}> {
  const res = await fetch(`${API_BASE}/main/units`);
  return handleJson(res);
}

export async function fetchMainBuyers(): Promise<{ buyers: string[] }> {
  const res = await fetch(`${API_BASE}/main/buyers`);
  return handleJson(res);
}

export async function fetchMainInit(
  userId: number,
  sDate: string,
  unitId: string
): Promise<{ rows: MainTestRow[] }> {
  const params = new URLSearchParams({
    Userid: String(userId),
    sDate,
    UnitID: unitId,
  });
  const res = await fetch(`${API_BASE}/main/init?${params}`);
  return handleJson(res);
}

export async function fetchMainList(query: {
  userId: number;
  sDate: string;
  eDate: string;
  unit: string;
  result: string;
  fono: string;
  buyer: string;
  buyerSelect?: string;
}): Promise<{ rows: MainTestRow[]; testNos: number[] }> {
  const params = new URLSearchParams({
    Userid: String(query.userId),
    sDate: query.sDate,
    eDate: query.eDate,
    unit: query.unit,
    result: query.result,
    fono: query.fono,
    buyer: query.buyer,
    buyerSelect: query.buyerSelect || '',
  });
  const res = await fetch(`${API_BASE}/main/list?${params}`);
  return handleJson(res);
}

export async function deleteMainTest(testReportEnno: string): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/main/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ testReportEnno }),
  });
  return handleJson(res);
}

export async function approveMainTest(
  testReportEnno: string,
  suggestion: string,
  userId: number,
  stage: 'checked' | 'verified'
): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/main/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ testReportEnno, suggestion, userId, stage }),
  });
  return handleJson(res);
}

// Is this user a live Quality Team member (allowed to do the Checked approval)?
export async function fetchCanCheck(userId: number): Promise<{ canCheck: boolean }> {
  const res = await fetch(`${API_BASE}/main/can-check?Userid=${userId}`);
  return handleJson(res);
}

// ===== REPORT SCREEN APIs =====

export interface ReportData {
  main: Record<string, any> | null;
  careLabels: Array<{ CareInsId: number }>;
  subRows: Array<Record<string, any>>;
  imgFile: string;
  preparedBy?: string;
  checkedApproved?: boolean;
  verifiedApproved?: boolean;
}

export async function fetchReport(reportNo: string): Promise<ReportData> {
  const res = await fetch(`${API_BASE}/report/${encodeURIComponent(reportNo)}`);
  return handleJson(res);
}

// ===== LAB TEST APIs (From LabRpt.rpt) =====

export interface LabTestRow {
  LabEnno: number;
  ReceiptDate: string;
  FoNo: string;
  BuyerName: string;
  StyleName: string;
  PartyName: string;
  ProcessName: string;
  LResult: string;
  LComments: string;
}

export async function fetchLabList(query: {
  sDate?: string;
  eDate?: string;
  result?: string;
  fono?: string;
  buyer?: string;
  buyerId?: string;
  processId?: string;
  latest?: boolean;
}): Promise<{ rows: LabTestRow[] }> {
  const params = new URLSearchParams();
  if (query.sDate) params.set('sDate', query.sDate);
  if (query.eDate) params.set('eDate', query.eDate);
  if (query.result) params.set('result', query.result);
  if (query.fono) params.set('fono', query.fono);
  if (query.buyer) params.set('buyer', query.buyer);
  if (query.buyerId) params.set('buyerId', query.buyerId);
  if (query.processId) params.set('processId', query.processId);
  if (query.latest) params.set('latest', '1');
  const res = await fetch(`${API_BASE}/main/lab-list?${params}`);
  return handleJson(res);
}

export async function fetchLabDashboard(sDate: string, eDate: string): Promise<DashboardData> {
  const params = new URLSearchParams({ sDate, eDate });
  const res = await fetch(`${API_BASE}/dashboard/lab?${params}`);
  return handleJson(res);
}

// ===== STOCK TRANSFER & DELIVERY TRACKER APIs =====

export interface LabBinStockItem {
  Fono: string;
  Colourname: string;
  Sizename: string;
  StockQty: number;
  StkRefNo: string;
  BinRefname: string;
  HeadingSno: string | null;
}

export async function fetchLabBinStock(unit: string): Promise<{ rows: LabBinStockItem[] }> {
  const params = new URLSearchParams({ unit });
  const res = await fetch(`${API_BASE}/stock/lab-bin-stock?${params}`);
  return handleJson(res);
}

export async function fetchStockUnits(): Promise<{
  units: Array<{ Partyname: string; Partyid: number }>;
}> {
  const res = await fetch(`${API_BASE}/stock/units`);
  return handleJson(res);
}

export async function fetchStockFonos(): Promise<{
  fonos: Array<{ Fono: string; Foid: number }>;
}> {
  const res = await fetch(`${API_BASE}/stock/fonos`);
  return handleJson(res);
}

export async function fetchUnitBins(unitId: number): Promise<{
  labBins: Array<{ BinRefId: number; BinRefName: string }>;
  prodBins: Array<{ BinRefId: number; BinRefName: string }>;
}> {
  const params = new URLSearchParams({ unitId: String(unitId) });
  const res = await fetch(`${API_BASE}/stock/bins?${params}`);
  return handleJson(res);
}

export async function fetchStockRows(endpoint: string, paramsObj: Record<string, string>): Promise<{ rows: any[] }> {
  const params = new URLSearchParams(paramsObj);
  const res = await fetch(`${API_BASE}/stock/${endpoint}?${params}`);
  return handleJson(res);
}

export async function submitStockTransfer(
  endpoint: string,
  payload: Record<string, any>
): Promise<{ message: string; headingSno: string }> {
  const res = await fetch(`${API_BASE}/stock/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export interface TrackerItem {
  headingSno: string;
  foNo: string;
  unitName: string;
  colourName?: string;
  sizeName?: string;
  qty: number;
  steps: Array<{
    label: string;
    done: boolean;
    date: string;
    detail: string;
  }>;
}

export async function fetchDeliveryTracker(fono: string, headingSno: string): Promise<{ items: TrackerItem[] }> {
  const params = new URLSearchParams();
  if (fono) params.set('fono', fono);
  if (headingSno) params.set('headingSno', headingSno);
  const res = await fetch(`${API_BASE}/stock/tracker?${params}`);
  return handleJson(res);
}

// ===== LOGIN API =====

export async function loginUser(
  userId: string,
  password: string
): Promise<{ userId: number; empName: string; employeeCode: string }> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, password }),
  });
  return handleJson(res);
}

export async function fetchLabReport(labEnno: string): Promise<{
  row: Record<string, any> | null;
  subRows?: Array<Record<string, any>>;
}> {
  const res = await fetch(`${API_BASE}/report/lab/${encodeURIComponent(labEnno)}`);
  return handleJson(res);
}

// ===== DASHBOARD SCREEN APIs =====

export interface DashboardData {
  units: Array<{ sCode: string; PartyID: number }>;
  rows: Array<{
    dateSql: string;
    dateLabel: string;
    cells: Array<{ unitId: number; count: number | null; color: string }>;
    fail: number;
    mPass: number;
    pass: number;
    total: number;
  }>;
  unitTotals: Array<number | null>;
  grandTotals: {
    fail: number;
    mPass: number;
    pass: number;
    total: number;
  };
}

export async function fetchDashboard(sDate: string, eDate: string): Promise<DashboardData> {
  const params = new URLSearchParams({ sDate, eDate });
  const res = await fetch(`${API_BASE}/dashboard?${params}`);
  return handleJson(res);
}
