# Transport office guide

Start with the [deployment and account setup instructions](OPERATIONS.md). Sign in with the administrator account and add buses and ordered stops in **Add bus** before assigning students.

## Vehicle GPS

Configure a [dedicated tracker](../gps-tracker/README.md#dedicated-linux-background-tracker) with the token issued in Fleet. Drivers do not need an account.

## Register students

Open **Students → Add Student** to enter an ID, name and boarding stop. Choose a route if several routes serve that stop. **Save & Add Another** keeps the form open for the next student.

For a class list, open **Students → Bulk Import**. Download a template or paste rows with headers. Use the first sheet of an XLSX file or a CSV with up to 1,000 students and a file size up to 2 MB. Format IDs as text to preserve leading zeros. The headers are Student ID, Student Name and Boarding Stop. Route and Password are optional. Existing CSV files with id,name,password and optional route,stop still work.

Review any flagged rows. Edit a stop or apply one stop to selected rows, then choose **Review changes**. **Import Valid Students** saves groups of up to 50. Existing IDs are skipped. If interrupted, recheck the remaining rows or upload the original file again. Confirm any uncertain results in **Search Student**.

Choose **Download Student Credentials** before leaving Students. This private Excel file contains initial passwords for confirmed registrations in the current session. Distribute each password individually. Use **Clear session** when finished. If a password is lost, reset it in **Search Student**.

## Manage account access

Use **Profile > Change password** to replace an office-issued password. This signs out every session for that account. Administrators can reach their own profile from Tracking map. For a student leaving the service, choose **Students > Search Student**, find the student by name or ID and choose **Suspend access**. This revokes sessions and releases all assigned seats. The suspended account remains searchable. Reset the password before restoring access if credentials may have been disclosed. Restoring access leaves assignments empty until the office explicitly adds them.

## Review trips

In the transport office, open Trips and run a report for up to 1,000 trip starts. Dates include both selected days in IST. Expand a trip for the original stop order and GPS timestamps. Coverage divides confirmed stops by all scheduled stops across ended trips, including early closures. Active trips are excluded. The unconfirmed filter narrows the list and both UTC CSV downloads while the totals retain the whole date and bus selection. Missing GPS evidence alone cannot establish a missed pickup. Run the report again to refresh it.
