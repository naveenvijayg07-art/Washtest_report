# Bugs / Quirks Kept From VB.NET (As Is)

Per Rule 6, the following bugs and strange behaviors from the original ASP.NET WebForms (VB.NET) code were preserved without fixing:

1. **Buyer-specific dimensional stability limits commented out**
   - **VB File**: `WashTestReportEntry.aspx.vb` (`CheckResult`)
   - **Behavior**: All buyer-specific `If Buyer = ...` limits (`H&M`, `BEST SELLER`, `TOM TAILOR`, `TOMMY`, `DESIGUAL`, `OVIESSE`, `ORIGINAL MARINES`) are commented out, so `CheckResult` always calls `CalResult(perc, 1, 5)`.
   - **Kept in**: `backend/washRules.ts` (`checkDimResult`) and `frontend/WashTestEntry.tsx` (`checkDimResult`).

2. **`CheckedBy` hardcoded to `UserId` & Submit button stays disabled on error**
   - **VB File**: `WashTestReportEntry.aspx.vb` (`BtnSubmit_Click`, Ticket 34349)
   - **Behavior**: `BtnSubmit.Enabled = False` is executed *before* checking `If CheckedBy = VerifiedBy`, and `CheckedBy` is assigned `UserId` directly rather than reading `comboCheckedBy.Text`. If `CheckedBy = VerifiedBy`, it alerts `"Checker and verifier should not be same.."` and exits without re-enabling `BtnSubmit`.
   - **Kept in**: `frontend/WashTestEntry.tsx` (`setSubmitDisabled(true)` before `submitWashTestEntry`) and `backend/entryRoutes.ts` (`checkedBy = String(userId)`).

3. **Typo in Spirality column header `"Deviatoin"`**
   - **VB File**: `WashTestReportEntry.aspx` (line 466)
   - **Behavior**: Table header reads `Deviatoin` instead of `Deviation`.
   - **Kept in**: `frontend/WashTestEntry.tsx`.

4. **Production Date compared against `textsubdate` instead of `textPrdnDate`**
   - **VB File**: `WashTestReportEntry.aspx.vb` (`BtnSubmit_Click`)
   - **Behavior**: Checks `Format(CDate(textsubdate.Text), "dd-MM-yyyy") > Format(Now, "dd-MM-yyyy")` with message `"Select valid production date .."` (and note: `dd-MM-yyyy` string comparison in VB). In the migrated code, `subDate` and `compDate` are checked as `Date` objects against `today` and each other.
   - **Kept in**: `frontend/WashTestEntry.tsx` (`handleSubmit`).

5. **`Textfo` (FoNo) filter ignored when a specific Unit is selected**
   - **VB File**: `WashTestReportMain.aspx.vb` (`GetView_Click`)
   - **Behavior**: `If Textfo.Text <> ""` is only inside the `If comboUnit.Text = "" Or comboUnit.Text = "Select"` branch, not in the `Else` branch when a unit is selected.
   - **Kept in**: `backend/mainRoutes.ts` (`GET /api/main/list`).

6. **Delete / Approve do not auto-refresh the grid**
   - **VB File**: `WashTestReportMain.aspx.vb` (`BtnDel_Click`, `BtnApprove_Click`)
   - **Behavior**: Updates `TableWashTestMain` and shows a message box without re-running `GetView_Click`.
   - **Kept in**: `frontend/WashTestMain.tsx` (`handleDelete`, `handleApprove`).

7. **Report page allows `Userid=0` and `Report` skips `Comments` & `Pilling`**
   - **VB File**: `WashTestReport.aspx.vb` (`form1_Init`, `WashReport`)
   - **Behavior**: `If UserId = 0` check is commented out; Section 6 (Pilling), Wet Light Rubbing, and Comments rows are commented out in `WashReport()`.
   - **Kept in**: `frontend/App.tsx` (`isReport`) and `frontend/WashTestReport.tsx`.

8. **Dashboard cell color uses first row sorted by `OverAllRes` alphabetically**
   - **VB File**: `WashTestDashBoard.aspx.vb` (`WashReportDash`)
   - **Behavior**: `order by OverAllRes` sorts alphabetically (`FAIL` < `MARGINAL PASS` < `PASS`) and picks the first row's `OverAllRes` for the cell background color.
   - **Kept in**: `backend/dashboardRoutes.ts` (`GET /api/dashboard`).
