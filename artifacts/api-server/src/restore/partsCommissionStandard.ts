export const PARTS_COMMISSION_STANDARD = {
  title: "Calculating Monthly Parts Cost & Parts Person Commission",
  source: "Standard",
  category: "Financial Reporting, Inventory Accounting & Incentive Payroll",
  groupKey: null,
  summary: "SOP-FIN-004: Monthly parts-cost reporting, account audits, and parts-person commission of $100 per percentage point below 25%, using billed physical parts cost divided by net sales after discounts and before shop fees.",
  body: `# Standard Operating Procedure: Calculating Monthly Parts Cost & Parts Person Commission

**Document ID:** SOP-FIN-004
**Category:** Financial Reporting, Inventory Accounting & Incentive Payroll

## Purpose

Standardize the procedure for calculating a shop's total monthly parts cost (Billed COGS + Work-In-Progress) and computing the Parts Person Incentive Commission based on shop parts cost efficiency. This procedure replaces previous parts-person commission statements and calculations.

## Step 1: Gather Required Monthly Reports

At the end of each billing cycle or month-end reporting period, export:

- **End of Month / End of Day Report (PDF/CSV):** Sales Summary and Profit Summary tables.
- **Parts Usage Report (CSV):** Every part line item posted to closed/collected repair orders.
- **Parts Purchased Report (CSV):** Vendor purchase orders, parts ordered per RO, inventory stock purchases, and core/return credits.
- **Accounts Receivable (A/R) Aging & National Account Remittance Statements:** Open/settled balances, fleet billing portal statements, and bank deposits.

## Step 2: Pre-Calculation Verification & Account Audits

Before compiling final parts cost and gross profit totals, perform these mandatory checks.

### Penske Fleet Maintenance / Truck ROs Audit (A/R Hold)

Review all Penske Truck repair orders currently in Accounts Receivable. Penske Truck ROs in receivables do **not** count toward finalized monthly parts sales or cost totals until negotiated pricing is fully completed and approved by Penske management. Hold these ROs out of active monthly COGS calculations until pricing negotiations are finalized. Include them only in the month pricing is settled.

### O'Bryan Auto Lease ROs Audit

Locate all internal lease and fleet repair orders for O'Bryan Auto Lease. Verify that these ROs have been properly zeroed out according to internal leasing guidelines. Double-check all parts costs and profit margins to prevent artificial skewing of total shop parts profit percentages or commission eligibility.

### National Account Tickets Audit (Billed vs. Paid Reconciliation)

Pull all National Account tickets, including third-party fleet billing portals, corporate fleet accounts, and national tire/parts networks. Match what was originally billed to what the shop actually gets paid.

Reconcile billed invoices against actual remittance stubs and settlement deposits. Record fee adjustments, parts discount concessions, and portal processing fees as financial adjustments before finalizing parts revenue and profit numbers. Never assume billed pricing equals net collected payout; reconcile processor remittance files before computing parts cost ratios.

## Step 3: Calculate Billed Physical Parts Cost (COGS) & Sales Base

Isolate physical inventory costs assigned to closed/collected repair orders during the month.

1. Locate the Profit Summary table on the End of Month / End of Day report.
2. Extract costs for all physical inventory categories:
   - General Parts Cost: standard replacement parts ($18,967.83 in September).
   - Tire Cost: tire inventory ($2,677.68 in September).
   - Battery Cost: battery inventory ($1,583.43 in September).
3. **Exclude Sublet Costs** ($3,667.01 in September). Sublets are third-party labor and outsourced services, not shop inventory.
4. Calculate:

**Billed Physical Parts Cost = General Parts Cost + Tires Cost + Batteries Cost**

September billed COGS example:

**$18,967.83 + $2,677.68 + $1,583.43 = $23,228.94**

## Step 4: Identify and Calculate Open RO Parts Cost (WIP Inventory)

Calculate the cost of parts ordered for repair orders still open/unposted at month-end.

1. Open the Parts Purchased Report.
2. Filter the Order Type column to lines assigned to specific repair orders (for example, RO #10409).
3. Cross-reference these RO numbers against the Parts Usage Report or closed invoice log.
4. Filter out ROs posted/closed during the month.
5. Sum the Total Cost of parts assigned to the remaining open ROs.

September open-RO WIP example:

- 19 open ROs identified in vendor purchases, including RO #10279, RO #10409, and RO #10379.
- Total Open RO Parts Cost = **$4,294.34** (**$4,434.34 including core charges**).

**Total Monthly Parts Cost = Billed Physical Parts Cost (COGS) + Open RO Parts Cost (WIP)**

**$23,228.94 + $4,294.34 = $27,523.28**

## Step 5: Parts Person Commission Calculation (Cost Efficiency Bonus)

Reward the Parts Department for parts-cost efficiency below 25% of overall shop net sales after discounts and before shop fees.

### Commission Rules & Formulas

- **Net Sales Base (After Discounts, Excluding Fees):** Use total net sales after discounts and before shop fees. September: **$105,715.81**, labeled **"Total w/o Fees"**.
- **Parts Cost % = (Billed Physical Parts Cost / Total Net Sales without Fees) × 100**
- The commission calculation uses **billed physical parts cost**. Open-RO WIP is included in total monthly parts-cost reporting in Step 4, but is not added to the numerator in the supplied commission formula.
- **Incentive Threshold:** The Parts Person qualifies only when Parts Cost % is **below 25.0%**.
- **Commission Bonus = (25.0 − Parts Cost %) × $100.00**, where the difference is measured in percentage points. Pay $100 for each percentage point under 25%.

### September Calculation Example

- Total Net Sales (After Discounts, Excluding Fees): **$105,715.81**
- Billed Physical Parts Cost: **$23,228.94**
- Parts Cost %: ($23,228.94 / $105,715.81) × 100 = **21.97%** (displayed).
- Points Under Threshold: 25.00 − 21.97 = **3.03 percentage points** (displayed).
- Displayed commission example: 3.03 × $100 = **$303.00**.
- The supplied procedure lists **$302.70** when using the unrounded ratio, rather than the rounded displayed 21.97% figure.

## Master Summary Table & Mapping Reference

| Metric Component | Primary Data Source | September Value | Calculation & Audit Rule |
| --- | --- | --- | --- |
| General Parts COGS | End of Month Profit Summary | $18,967.83 | Billed standard parts on posted ROs |
| Tires COGS | End of Month Profit Summary | $2,677.68 | Billed tire cost on posted ROs |
| Batteries COGS | End of Month Profit Summary | $1,583.43 | Billed battery cost on posted ROs |
| Billed Physical Parts Cost | End of Month Profit Summary | $23,228.94 | Sum of Parts + Tires + Batteries COGS |
| Total Net Sales (without Fees) | End of Month Sales Summary | $105,715.81 | Net sales after discounts, before fees |
| Parts Cost % Ratio | Derived Calculation | 21.97% | ($23,228.94 / $105,715.81) × 100 |
| Parts Person Commission | Payroll Calculation | $302.70 | $100 per point under 25%; displayed 3.03 × $100 = $303.00, unrounded-ratio result $302.70 |
| Open RO WIP Parts | Parts Purchased Report | $4,294.34 | Sum parts where RO status is Open / Unbilled |
| Penske Truck ROs | A/R Ledger & RO Status | Hold / Exclude | Exclude until negotiated pricing is finalized |
| O'Bryan Auto Lease ROs | Internal Audit Log | Audited | Ensure zeroed out and parts profits verified |
| National Account Tickets | Remittance vs. Portal Stubs | Reconciled | Match actual settlement payouts vs. billed amounts |
| TOTAL PARTS COST | Combined Report Data | $27,523.28 | Billed Parts COGS + Open RO WIP |
| Sublet Services | End of Month Profit Summary | $3,667.01 | EXCLUDE; track separately under Outsourced Services |

## Key Compliance Guidelines

- **Commission basis:** Always verify the denominator is total sales after discounts and before shop fees ($105,715.81 in September), not gross sales before discounts ($112,928.59).
- **National accounts:** Reconcile actual settlements, portal fees, and contracted discounts before computing ratios.
- **Penske A/R hold:** Exclude Penske Truck ROs while pricing is under negotiation; include only in the month pricing is settled.
- **Auto Lease audit:** Verify zeroing-out adjustments and parts profits do not distort percentages or commission eligibility.
- **Sublet segregation:** Keep Sublet costs ($3,667.01) completely separate from physical parts when evaluating inventory markup, parts cost ratios, and commission eligibility.`,
};