# PTIT Focus DMF: project notes for Claude

## Sales page design preferences (executive summary)

- The user likes the **first Sales page mockup** best because it **presents the data in many different ways**.
  - It is the design-canvas mockup: monthly view for Dec 2568 and annual view for 2568.
  - Local copies: `Main.dc.html` and `Annual.dc.html`.
  - Live page: `frontend/src/components/SalesExecutiveView.tsx`, built to match it.
- Monthly view, in order:
  1. Headline and summary sentence written from the numbers.
  2. 5 KPI cards (value, royalty, gas, condensate, crude) with month-on-month and year-on-year change.
  3. 24-month value chart by product, next to the "where the value comes from" card.
  4. Gas card (top fields plus wellhead price line), next to the crude card (domestic vs export plus exporting fields).
  5. Field table split Onshore / Offshore, with a national total bar.
- Annual view, in order:
  1. Headline and 5 KPI cards.
  2. 20-year value chart next to the crude export share chart.
  3. SALE VOLUME table comparing 3 years.
  4. 12-month field table.
- Keep that first mockup as the base of the page.
- Later mockups are proposals the user has not chosen yet:
  - field tables A, B, C (`reports/Sales_field_table_redesign_mockup.html`);
  - extra insights such as why the value changed (price vs volume), wellhead price by field, and sales vs production (`reports/Sales_executive_mockup_v4.html`).
  - Do not add any of these to the page without asking.
- Build pages to match the approved mockup exactly. Ask before changing the design or columns, or before adding data.
- Make mockups as local HTML files in `reports/`, not as artifacts, unless the user asks for an artifact.
- LPG is left out of every total on the executive Sales page.
- Wellhead price: report it **per field**, as the field's own value ÷ volume.
  - Do not group fields by the "Well Head Name" groups in the PTIT workbook (`4.Sale'25.xlsx`, sheet Detail1) for now.
  - Grouping or matching fields is a later phase, after the main work is done.
