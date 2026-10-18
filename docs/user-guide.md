# Munsi user guide

Source text for the in-app guide (Settings → Help → User guide,
`src/app/setting/guide.tsx`). The app copy lives in the locale files under
`guide.*` (`en.json`, `hi.json`); keep this file and `en.json` in step.

Munsi keeps your books in three places: **Personal** (your own spending and
income), **People** (money you lend and borrow) and **Hisaab** (income
sources such as salary or a business). Everything syncs to your account.

---

## Getting started

**Sign in.** Tap *Continue with Google*. Your data is private to your Google
account and synced securely, so signing in on a new phone brings it back.

**Add your accounts.** Settings → Accounts → *Add account*. Pick a type
(cash, bank, credit, wallet, investment, other), give it a name and an
optional opening balance. A credit account can carry a credit limit.
Balances are worked out live: opening balance + income − expenses.

**Choose your currency.** Settings → Configuration → Currency. Amounts across
the app are shown in it. It is saved on this device and applied immediately.

**Language and theme.** Settings → Configuration → Language switches between
English and हिन्दी. Appearance sets Light, Dark or System.

## Recording money

**Add an expense or income.** On the Personal tab tap **+**. Choose Expense
or Income, enter the amount, pick a category and an account, and optionally
change the date and time or add a note. Tap *Save Transaction*.

**Move money between accounts.** Tap **+** and choose Transfer. Pick the
*From* and *To* accounts (use *Swap* to flip them) and the amount. A transfer
is not counted as spending or income.

**Categories.** Pick one from the category sheet, or tap *Manage* there (or
Settings → Configuration → Categories) to add, rename, reorder or remove your
own categories and subcategories.

**Attach a receipt.** In the form, tap *Attach a photo*, then *Take photo* or
*Choose photo*. Long-press a photo to remove it. Photos are stored privately
with your account.

**Edit or delete.** Tap a transaction in the list to open it. Change it and
tap *Save Changes*, or use the delete button. A transfer can't be edited:
delete it and add a new one.

**Find things.** Use the search bar on the Personal tab, the month switcher
to move between months, and the chart button for Insights (spending by
category, cash flow, net worth).

## People

**Add a person.** People tab → *Add person*. A phone number is optional but
enables the call button and reminders. You can also set a monthly interest
rate.

**Lend or borrow.** Open the person. Tap *Send* when you give money (or pay
them back) and *Receive* when you get money. Add a note or tap a quick note
(Loan, Refund, Shared expense…). The balance bar shows *They owe you*,
*You owe them* or *All settled*.

**Interest.** With a monthly rate set, tap *Accrue interest for this month*
on the person's screen to add that month's interest on the current balance.
Interest entries are tagged in the history.

**Send a reminder.** On the person's screen tap the reminder button, then
WhatsApp or SMS. Munsi writes a polite message with the amount; you review it
before sending.

**Download a khata.** Tap the download button on the person's screen, pick a
period (or *All time*) and share the PDF. It lists every entry with a running
balance, totals and interest.

## Hisaab

**Add an income source.** Hisaab tab → *Add source*. Give it a name (e.g.
Primary Salary) and a type: salary, business, freelance, investment, rental
or other.

**Record entries.** Open a source and use *Add income* / *Add expense*. Switch
months at the top; *By category* breaks the month down.

**Download a statement.** Tap the download button and choose This month,
Last month, This week or a custom range. Munsi makes a PDF statement with
income, spending, net and every entry, ready to share.

## Backup & export

**Back up.** Settings → Backup → *Back up now* saves everything to a JSON
file. Keep it somewhere safe and share it only with yourself.

**Restore.** *Restore from file* and pick a Munsi backup. You see a preview
first. Records are matched by id: new ones are added, matching ones replaced,
and nothing else is touched. If anything fails, nothing changes.

**Excel.** *Export to Excel* creates a workbook with transactions, accounts,
people and Hisaab. *Import from Excel* adds transactions from the
Transactions sheet of a Munsi export (other sheets are ignored). Imports
always add rows, so importing the same file twice makes copies. Rows with
problems are listed with their row number.

## Security

**Passcode.** Settings → Passcode → *Enable passcode* and choose 4 to 6
digits. Munsi asks for it when you open the app and after it has been in the
background for more than a minute. You can change or turn it off there.
It is stored on the device as a salted hash, never the digits.

**Forgot the passcode?** Tap *Forgot passcode?* on the lock screen and sign
out. Your data is safe in your account; sign back in to continue.

## Troubleshooting

**Something didn't load.** Check your connection and tap *Try again*. If it
keeps failing, close and reopen the app.

**Receipt photos didn't save.** The transaction is saved. Open it and attach
the photos again. Photos over 10 MB are rejected.

**WhatsApp or SMS won't open.** Make sure the person has a full phone number
(with country code if outside India) and that WhatsApp is installed.

**Excel import skipped rows.** Fix the rows listed (date, type, amount,
account must be valid) and import just those rows again.

**Still stuck?** Settings → Help → Live chat or Email support. You can also
send feedback from Settings → Feedback.
