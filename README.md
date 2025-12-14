
# Monthly Expenses Website (Free, GitHub Pages)

A polished, responsive budgeting website for tracking **monthly expenses** including **House Mortgage**, **Deluxe Flat Rent**, **Studio Apartment Rent**, and other categories. Data is saved in your browser (LocalStorage). Optional: cloud sync to Google Sheets via Apps Script.

## Features
- 🗓️ Month selector with per‑month data
- 💵 Income, fixed expenses, and variable expenses
- 🧮 Auto totals: Income, Fixed, Variable, Leftover
- 📊 Charts: Category breakdown (pie) and 6‑month trend (bar)
- 📁 Export/Import JSON backup
- 🧹 Reset current month
- 🌙 Modern dark UI (responsive)

## Quick Start (GitHub Pages)
1. **Download** this folder and push it to a GitHub repo, e.g., `monthly-expenses-site`.
2. In the repo, go to **Settings → Pages**.
3. Set **Source** to `Deploy from a branch`, **Branch** to `main`, **Folder** to `/ (root)`.
4. Your site will be live at `https://<username>.github.io/monthly-expenses-site/`.

## How to Use
1. Pick a **Month** (default is current).
2. Enter **Income** and **Fixed Expenses** (mortgage, rents, etc.).
3. Add **Variable/Other** expenses as they happen.
4. Click **Save** to persist.
5. Use **Export** to back up and **Import** to restore.

## Optional: Cloud Sync to Google Sheets
You can post data to a Google Apps Script **Web App** endpoint on Save.
- In `script.js`, set `WEB_APP_URL` to your Web App URL.
- The app will POST `{ month, income, fixed, variables }` as JSON.

### Minimal Apps Script Example
```javascript
function doPost(e){
  const d = JSON.parse(e.postData.contents);
  const ss = SpreadsheetApp.openById('YOUR_SHEET_ID');
  const sh = ss.getSheetByName('Monthly') || ss.insertSheet('Monthly');
  sh.appendRow([new Date(), d.month, JSON.stringify(d)]);
  return ContentService.createTextOutput(JSON.stringify({ok:true})).setMimeType(ContentService.MimeType.JSON);
}
```
> Tip: Build a sheet‑side dashboard later with pivots and charts.

## Customize
- Add categories in the **variable expenses** select in `index.html`.
- Tweak colors and layout in `style.css`.
- Extend charts or add a yearly summary in `script.js`.

## Privacy & Limitations
- Data is stored locally in the browser; clearing site data will remove it.
- Cloud sync is optional and disabled by default.

## License
MIT
