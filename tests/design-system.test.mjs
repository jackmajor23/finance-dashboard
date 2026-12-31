/* Finance Tracker — consolidated quality pass. Loaded last to resolve legacy cascade conflicts. */
:root { --ui-control-height:42px;--ui-button-height:40px;--ui-radius:11px;--ui-shadow:0 8px 24px rgba(22,49,32,.055); }
.nav-group:has(.nav-item-settings) { padding:4px 10px 2px!important; }
.nav-item-settings { min-height:36px!important;padding:7px 10px!important; }
#page-settings > .form-box h3 { gap:0!important; }
select,.ff select { appearance:none!important;-webkit-appearance:none!important;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%2367756b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")!important;background-repeat:no-repeat!important;background-position:right 13px center!important;background-size:14px 14px!important;padding-right:38px!important; }
select::-ms-expand { display:none; }
.btn,.v2-btn,.icon-btn,.filter-btn,.tab-btn { box-sizing:border-box;font-family:var(--font)!important;font-weight:650;transition:background .18s ease,border-color .18s ease,color .18s ease,box-shadow .18s ease,transform .18s ease; }
.btn { min-height:var(--ui-button-height);padding:9px 15px;border-radius:var(--ui-radius);line-height:1.2; }
.btn-primary { color:#fff!important;background:linear-gradient(135deg,#1b7952,#145c3e)!important;border:1px solid #145c3e!important; }
.btn-secondary { color:#33483a!important;background:#f5f8f5!important;border:1px solid #d7e1d9!important; }
.btn-danger,.confirm-modal .btn-danger,#confirmModal .btn-danger { color:#fff!important;background:#b83e3e!important;border:1px solid #a93434!important;box-shadow:0 3px 9px rgba(150,38,38,.14); }
.btn-danger:hover { background:#9f3030!important; }
.btn:focus-visible,.icon-btn:focus-visible,select:focus-visible,summary:focus-visible { outline:3px solid rgba(39,128,83,.28)!important;outline-offset:2px; }
#syncStatusBadge { color:#d7e7dc!important;font-weight:650!important;opacity:1!important; }
.vault-sync-state { color:#d0dfd5!important; }
.vault-sync-indicator { background:#e2b04c;box-shadow:0 0 0 3px rgba(226,176,76,.14); }
.vault-sync-panel.is-signed-in .vault-sync-indicator { background:#52d39a; }
.user-info { min-width:0; }.user-name { overflow-wrap:anywhere; }.user-chip { gap:8px; }
.summary-grid { grid-template-columns:repeat(4,minmax(0,1fr));gap:14px; }
#summarycards .stat-card { min-width:0;min-height:132px;display:flex;flex-direction:column;justify-content:flex-start; }
#summarycards .stat-card:nth-child(2) { background:linear-gradient(145deg,#eaf5ed,#f9fcf9);border-color:#d7e9dc; }
#summarycards .stat-card:nth-child(3) { background:linear-gradient(145deg,#edf4f8,#fbfcfd);border-color:#dbe7ee; }
#summarycards .stat-card:nth-child(4) { background:linear-gradient(145deg,#fbefed,#fffafa);border-color:#f0ddda; }
#summarycards .stat-card:nth-child(n+2) .stat-val { font-size:clamp(22px,2vw,29px); }
.stat-card[role=button] { cursor:pointer; }.stat-card[role=button]:focus-visible { outline:3px solid rgba(39,128,83,.28);outline-offset:3px; }
.overview-forecast-panel { margin:-5px 0 22px;padding:19px 21px;border:1px solid #dce8df;border-radius:16px;background:radial-gradient(ellipse at 100% 0,rgba(110,169,128,.14),transparent 42%),linear-gradient(120deg,#fff,#f6faf7);box-shadow:var(--ui-shadow); }
.forecast-heading { display:flex;align-items:flex-start;justify-content:space-between;gap:18px; }
.forecast-heading .eyebrow { color:#64816e;font-size:9px;font-weight:800;letter-spacing:.15em; }
.forecast-heading h3 { margin:4px 0 3px;font-family:var(--font-display);font-size:18px;color:#20372a; }
.forecast-heading p { margin:0;color:#718077;font-size:11px; }
.forecast-total { text-align:right;flex:0 0 auto; }.forecast-total span,.forecast-metrics span { display:block;color:#748278;font-size:10px; }
.forecast-total strong { display:block;color:#175d3e;font-family:var(--font-display);font-size:25px;letter-spacing:-.7px; }
.forecast-metrics { display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:16px;padding-top:14px;border-top:1px solid #e3ece5; }
.forecast-metrics strong { display:block;margin-top:3px;color:#26392e;font-size:14px;font-variant-numeric:tabular-nums; }
.forecast-caveat { margin:12px 0 0;color:#89958c;font-size:10px;line-height:1.5; }
.form-disclosure { grid-column:1/-1;border:1px solid var(--border2);border-radius:11px;background:#f8faf8;padding:0 12px; }
.form-disclosure summary,.bill-split-details summary { cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:42px;color:#31523d;font-size:12px;font-weight:700; }
.form-disclosure summary::-webkit-details-marker,.bill-split-details summary::-webkit-details-marker { display:none; }
.form-disclosure summary::after,.bill-split-details summary::after { content:'⌄';font-size:16px;color:#708477;transition:transform .18s; }
.form-disclosure[open] summary::after,.bill-split-details[open] summary::after { transform:rotate(180deg); }
.form-disclosure .form-grid { padding:5px 0 12px; }.disclosure-hint { margin-left:auto;color:#8a978e;font-size:10px;font-weight:500; }
.bill-split-details { display:inline-block;vertical-align:middle;max-width:100%; }
.bill-split-details summary { min-height:24px;display:inline-flex;justify-content:flex-start;gap:5px;font-size:10px;color:#52705d; }
.bill-split-details summary::after { font-size:13px; }.bill-split-details > div { margin-top:5px;color:#748278;font-size:10px;line-height:1.5;white-space:normal; }
.form-modal-overlay { position:fixed;inset:0;z-index:10020;display:flex;align-items:center;justify-content:center;padding:22px;background:rgba(12,28,19,.52);backdrop-filter:blur(7px); }
.form-modal-dialog { display:flex;flex-direction:column;width:min(760px,100%);max-height:min(88vh,900px);background:#fff;border:1px solid rgba(255,255,255,.7);border-radius:18px;box-shadow:0 28px 90px rgba(7,25,14,.3);overflow:hidden; }
.form-modal-header { display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 22px;border-bottom:1px solid #e7ede8; }
.form-modal-header h2 { margin:0;color:#1d3024;font:800 18px/1.25 var(--font-display);letter-spacing:-.4px; }
.form-modal-content { min-height:0;overflow:auto;padding:20px 22px 24px; }
.form-modal-content > .form-box,.form-modal-content > .card,.form-modal-content > .bills-add-drawer { margin:0!important;max-width:none!important;border:0!important;box-shadow:none!important;padding:0!important;background:transparent!important; }
.form-modal-close { width:36px;height:36px;border:1px solid #e1e9e2;border-radius:10px;background:#f7faf7;color:#4e6255;font-size:21px;cursor:pointer; }
.modal-overlay .modal { width:min(680px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto; }
.modal-overlay .modal h3 { margin-top:0; }.confirm-modal .btn-danger { min-width:120px; }
@media(max-width:1000px) { .summary-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }.forecast-metrics { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media(max-width:620px) {
 .summary-grid { grid-template-columns:repeat(2,minmax(0,1fr));gap:9px; }#summarycards .stat-card { min-height:116px;padding:14px; }
 #summarycards .stat-card:first-child .stat-val { font-size:25px; }.overview-forecast-panel { padding:15px; }
 .forecast-heading { flex-direction:column; }.forecast-total { text-align:left; }.forecast-metrics { gap:12px; }
 .form-modal-overlay { align-items:flex-end;padding:0; }.form-modal-dialog { width:100%;max-height:92vh;border-radius:18px 18px 0 0; }
 .form-modal-header { padding:15px 17px; }.form-modal-content { padding:16px 17px 22px; }
}
@media(max-width:390px) { .summary-grid { grid-template-columns:1fr; }.forecast-metrics { grid-template-columns:1fr 1fr; } }

body.form-modal-open { overflow:hidden; }

.modal-overlay .modal { position:relative; }
.modal-overlay .modal > h3 { padding-right:38px; }
.modal-close-btn {
  position:absolute;top:14px;right:14px;z-index:2;
  display:grid;place-items:center;width:34px;height:34px;
  border:1px solid #e1e9e2;border-radius:10px;background:#f7faf7;
  color:#4e6255;font:400 22px/1 var(--font);cursor:pointer;
}
.modal-close-btn:hover { background:#edf5ef;color:#175d3e;border-color:#c6dacb; }


/* Consistent page-level actions: align with the global visibility control. */
.page-header .flex-row-between { align-items:center; }
.page-header .flex-row-between > .flex-row { align-items:center; justify-content:flex-end; margin-right:56px; flex:0 0 auto; }
.page-header .flex-row-between > .flex-row .btn { white-space:nowrap; }
@media(max-width:760px) { .page-header .flex-row-between { flex-wrap:wrap; } .page-header .flex-row-between > .flex-row { margin-right:48px; margin-left:auto; max-width:100%; } }

/* Keep the currency marker inside the input's left padding at every label height. */
.ff.money-field .currency { top:auto; bottom:10px; transform:none; line-height:1; display:block; }
.ff.money-field input { padding-left:30px!important; }


/* Final control alignment overrides (loaded after the legacy form rules). */
.ff.money-field .currency {
  top:calc(100% - 20px)!important;
  bottom:auto!important;
  transform:translateY(-50%)!important;
  line-height:1!important;
}
.events-ticker-wrapper { padding:13px 15px; }
.events-ticker-header {
  display:flex;align-items:center;gap:7px;margin-bottom:9px;
  color:#718177;font-size:10px;font-weight:750;letter-spacing:.11em;
}
.events-ticker-header::before {
  content:'';width:6px;height:6px;border-radius:50%;background:#8eaa96;
}
.events-empty-state {
  display:flex;align-items:center;gap:11px;min-height:54px;padding:10px 12px;
  border:1px dashed #dce6de;border-radius:11px;background:#f8faf8;color:#78867d;
}
.events-empty-icon {
  display:grid;place-items:center;flex:0 0 28px;width:28px;height:28px;
  border-radius:9px;background:#eaf3ec;color:#47805b;font-weight:800;
}
.events-empty-state strong { display:block;color:#52645a;font-size:12px;font-weight:700; }
.events-empty-state small { display:block;margin-top:3px;color:#89968d;font-size:11px; }

/* Employer-based salary editor: keep each role / pay revision as a selectable row. */
.salary-employer-history { padding:13px;border:1px solid #dfe9e1;border-radius:13px;background:#f8fbf8; }
.salary-employer-history-head { display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:9px; }
.salary-employer-history-head strong { display:block;color:#294333;font-size:12px; }
.salary-employer-history-head small { display:block;margin-top:3px;color:#839087;font-size:10px; }
.salary-employer-rows { display:grid;gap:6px; }
.salary-employer-row { width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto 14px;align-items:center;gap:12px;padding:10px 11px;text-align:left;border:1px solid #e1e9e2;border-radius:10px;background:#fff;color:#45564b;cursor:pointer; }
.salary-employer-row:hover,.salary-employer-row.is-current { border-color:#8db99a;background:#eff7f0; }
.salary-employer-row strong { display:block;font-size:11px;color:#304737; }
.salary-employer-row small { display:block;margin-top:3px;color:#829087;font-size:10px; }
.salary-employer-row b { font-size:11px;white-space:nowrap; }
@media(max-width:560px) { .salary-employer-history-head { align-items:flex-start;flex-direction:column; }.salary-employer-row { grid-template-columns:minmax(0,1fr) auto 10px;gap:7px; } }

/* Consistent page actions: undo sits before the primary action; all controls share a centre line. */
.page-header .undo-btn,.bills-header-actions .undo-btn,.goals-header-actions .undo-btn { order:-1; }
.page-header .flex-row-between > .flex-row,
.page-header .page-header-actions,.bills-header-actions,.goals-header-actions { align-items:center; }
.page-header .flex-row-between > .flex-row .btn,
.page-header .flex-row-between > .flex-row .icon-btn { align-self:center; }
#page-bills .page-header { position:relative;z-index:80;overflow:visible; }
#page-bills .bills-page-header { position:relative;z-index:81;overflow:visible; }
#page-bills .bills-header-actions { position:relative;z-index:82;align-items:center;gap:9px; }
#page-bills .bills-quick-add-dropdown { position:relative;z-index:83;align-self:center; }
#page-bills .bills-quick-add-dropdown > summary { min-height:40px;display:flex;align-items:center;justify-content:center;gap:8px;line-height:1; }
#page-bills .bills-quick-add-dropdown > summary::after { display:inline-flex;align-items:center;justify-content:center;height:20px;line-height:1;transform:translateY(-1px); }
#page-bills .bills-quick-add-dropdown[open] { z-index:1000; }
#page-bills .bills-quick-add-body { position:fixed;z-index:1001;right:auto;left:12px;top:100px;width:min(360px,calc(100vw - 24px));max-height:min(65vh,520px);overflow:auto;background:#fff;border:1px solid #dbe6dd;border-radius:13px;box-shadow:0 18px 48px rgba(20,35,28,.2);padding:13px; }
#page-bills .bills-header-actions .btn-primary { min-height:40px;display:inline-flex;align-items:center;justify-content:center; }
#page-bills .bills-header-actions .undo-btn { align-self:center; }
#page-bills .bills-quick-add-body #billTemplates { display:flex;flex-wrap:wrap;gap:8px; }
#page-bills .bills-quick-add-body button { white-space:normal; }
@media(max-width:760px) { #page-bills .bills-quick-add-body { max-height:70vh; } }


/* Transaction amount filter disclosure state */
.tx-amount-details > summary.tx-filter-summary::before { content:'＋';display:inline-block;margin-right:6px;font-weight:700; }
.tx-amount-details[open] > summary.tx-filter-summary::before { content:'−'; }
.tx-amount-details > summary.tx-filter-summary { font-size:0; }
.tx-amount-details > summary.tx-filter-summary::after { content:'Filter by amount';font-size:12px; }



/* Tax summary uses the same compact overview stat-card language. */
#page-tax .tax-grid { display:grid;grid-template-columns:repeat(auto-fit,minmax(205px,1fr));gap:13px;margin-top:14px; }
#page-tax .tax-grid > .stat-card { min-width:0;min-height:112px;padding:17px 18px;border:1px solid rgba(90,135,108,.22);border-radius:15px;background:linear-gradient(145deg,var(--surface,#fff) 0%,rgba(226,239,231,.78) 100%);box-shadow:0 7px 22px rgba(26,55,38,.065); }
#page-tax .tax-grid .stat-val { overflow-wrap:anywhere; }



/* Goals quick-add caret: centre it vertically alongside the label. */
.goals-quick-add-dropdown > summary::after { display:inline-flex;align-items:center;justify-content:center;line-height:1;height:18px;transform:translateY(-1px); }



#page-pension .pension-page-header { display:flex;align-items:center;justify-content:space-between;gap:14px;padding-right:56px; }
#page-pension .pension-page-header .btn { flex:0 0 auto; }
#page-pension #pensionContent > .flex-row-between:first-child { display:none!important; }
@media(max-width:620px){#page-pension .pension-page-header{padding-right:48px;align-items:flex-start;}}



#page-premium-bonds .pb-undo-btn { margin:0 0 10px; }
#page-premium-bonds #pbSummary { display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:13px;margin:0 0 18px; }



/* ISA allowance cards flow to fit available width instead of forcing two columns. */
#page-accounts .isa-grid { display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px; }
#page-accounts .isa-person-group { display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:12px; }
#page-accounts .isa-person-group > h4,#page-accounts .isa-person-group > .isa-profile-hint,#page-accounts .isa-person-group > .isa-empty-hint { grid-column:1/-1; }
.isa-legacy-isa-note { margin:0 0 10px;padding:9px 11px;border:1px solid var(--border);border-radius:9px;background:var(--surface2);font-size:11px;line-height:1.5; }
.person-isa-profile-row input[type="date"] { min-height:38px;min-width:155px;padding:8px 10px;border:1px solid var(--border2);border-radius:9px;background:var(--surface);color:var(--text);font:inherit;font-size:12px; }



/* Debts and credit score summary spacing. */
#page-debts #debtSummaryCards.summary-grid { grid-template-columns:repeat(auto-fit,minmax(210px,1fr))!important;gap:13px; }
#page-debts #creditScoreCard { padding:15px 17px!important; }
#page-debts #creditScoreCard .card-header { margin-bottom:8px; }
/* Properties page title and subtitle stay left aligned on wide screens. */
#page-properties .page-header > .flex-row-between { justify-content:flex-start; }
#page-properties .page-header > .flex-row-between > div:first-child { text-align:left; }



/* Complete the summary-card polish on Debts and Premium Bonds. */
#page-debts #debtSummaryCards.summary-grid {
  display:grid;
  grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))!important;
  gap:13px;
  margin:0 0 18px;
}
#page-debts #debtSummaryCards .stat-card {
  min-width:0;
  min-height:112px;
  padding:17px 18px;
  border:1px solid rgba(90,135,108,.22);
  border-radius:15px;
  background:linear-gradient(145deg,var(--surface,#fff) 0%,rgba(226,239,231,.72) 100%);
  box-shadow:0 7px 22px rgba(26,55,38,.065);
}
#page-debts #creditScoreCard { padding:13px 16px!important; }
#page-debts #creditScoreCard .card-header { margin-bottom:7px; }
#page-premium-bonds .pb-summary {
  display:grid;
  grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));
  gap:13px;
  margin:0 0 18px;
}
#page-premium-bonds .pb-summary > .stat-card {
  min-width:0;
  min-height:112px;
  padding:17px 18px;
  border:1px solid rgba(90,135,108,.22);
  border-radius:15px;
  background:linear-gradient(145deg,var(--surface,#fff) 0%,rgba(226,239,231,.72) 100%);
  box-shadow:0 7px 22px rgba(26,55,38,.065);
}
/* Native date controls: consistent, larger targets and visible calendar affordance. */
.page input[type="date"] {
  min-height:42px;
  min-width:0;
  padding:9px 11px;
  border:1px solid var(--border2);
  border-radius:10px;
  background:var(--surface);
  color:var(--text);
  font:inherit;
  font-size:13px;
}
.page input[type="date"]:focus-visible {
  outline:2px solid var(--accent);
  outline-offset:2px;
}
.page input[type="date"]::-webkit-calendar-picker-indicator {
  width:19px;
  height:19px;
  padding:2px;
  cursor:pointer;
  opacity:.8;
}
/* Properties heading is intentionally left aligned, including its subtitle. */
#page-properties .page-header > .flex-row-between {
  justify-content:flex-start;
  align-items:flex-start;
}
#page-properties .page-header > .flex-row-between > div:first-child {
  text-align:left;
  margin-right:auto;
}
@media(max-width:620px) {
  #page-debts #debtSummaryCards.summary-grid,
  #page-premium-bonds .pb-summary { grid-template-columns:repeat(2,minmax(0,1fr)); }
}



/* Pension add action lives in the page header beside the global eye control. */
#page-pension .pension-page-header { padding-right:58px; }
#page-pension #pensionContent > .flex-row-between:first-child { display:none!important; }
@media(max-width:620px) { #page-pension .pension-page-header { padding-right:50px; } }



/* Follow-up: prevent ISA profile controls overflowing at intermediate widths. */
.person-isa-profile { min-width:0;max-width:100%;box-sizing:border-box; }
.person-isa-profile-row { display:flex;flex-wrap:wrap;min-width:0; }
.person-isa-profile-row input[type="date"] { flex:1 1 145px;min-width:0;max-width:100%; }
.person-isa-profile-row select { flex:1 1 150px;min-width:0;max-width:100%; }
.person-isa-profile-row .btn { flex:0 0 auto; }
#page-properties .page-header { text-align:left!important; }
#page-properties .page-header > .flex-row-between { width:100%;justify-content:space-between!important;align-items:flex-start!important; }
#page-properties .page-header > .flex-row-between > div:first-child { flex:1 1 auto;text-align:left!important;margin:0 auto 0 0!important; }
#page-properties .page-header h2,#page-properties .page-header p { text-align:left!important;margin-left:0!important; }
#page-premium-bonds .pb-wins-title { margin:0 0 12px;font-size:15px;font-weight:700;color:var(--text); }
@media(max-width:520px) { .person-isa-profile-row > * { flex:1 1 100%; } }


/* Property portfolio overview and page-level quick actions. */
#page-properties .page-header { padding-right:58px; }
#page-properties .property-header-actions { display:flex;align-items:center;justify-content:flex-end;gap:8px;flex:0 0 auto; }
#page-properties .property-header-actions .btn { white-space:nowrap; }
#page-properties #propertiesContent .property-content-actions { display:none!important; }
#page-properties .property-summary-grid { grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:13px;margin:0 0 16px; }
#page-properties .property-summary-grid .stat-card { min-width:0;min-height:108px;padding:16px 17px;border:1px solid rgba(90,135,108,.22);border-radius:15px;background:linear-gradient(145deg,var(--surface,#fff) 0%,rgba(226,239,231,.72) 100%);box-shadow:0 7px 22px rgba(26,55,38,.065); }
#page-properties .property-rent-overview { display:flex;flex-direction:column;gap:10px;padding:15px 17px;margin:0 0 18px; }
#page-properties .property-rent-metrics { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px; }
#page-properties .property-rent-metrics span { display:flex;flex-direction:column;gap:4px; }
#page-properties .property-rent-metrics small { color:var(--muted);font-size:11px; }
#page-properties .property-rent-metrics strong { font-size:18px; }
#page-properties .property-rent-overview p { margin:0; }
@media(max-width:720px) {
  #page-properties .page-header { padding-right:48px; }
  #page-properties .page-header > .flex-row-between { flex-wrap:wrap; }
  #page-properties .property-header-actions { width:100%;justify-content:flex-start;flex-wrap:wrap;margin-top:8px; }
  #page-properties .property-rent-metrics { grid-template-columns:1fr;gap:9px; }
}

#page-properties #propertiesContent > .sal-breakdown-grid { display:none!important; }
#page-properties #propertiesContent .property-empty-actions { display:none!important; }

#page-properties .property-value-history { margin:0 0 16px;padding:13px 15px;border:1px solid var(--border);border-radius:12px;background:var(--surface); }
#page-properties .property-value-history-chart { position:relative;height:165px;max-width:100%; }


/* Premium Bonds summary mirrors the overview summary-card colour language. */
#page-premium-bonds #pbSummary .stat-card:nth-child(1) { background:linear-gradient(145deg,#edf4f8,#fbfcfd);border-color:#dbe7ee; }
#page-premium-bonds #pbSummary .stat-card:nth-child(2) { background:linear-gradient(145deg,#eaf5ed,#f9fcf9);border-color:#d7e9dc; }
#page-premium-bonds #pbSummary .stat-card:nth-child(3) { background:linear-gradient(145deg,#fbefed,#fffafa);border-color:#f0ddda; }
#page-premium-bonds #pbHistorySection:empty { display:none; }
#page-premium-bonds #pbHistorySection:not(:empty) { margin-bottom:7px; }
#page-premium-bonds .pb-wins-section { margin-top:7px!important;padding-top:10px!important; }
#page-premium-bonds .pb-wins-title { margin-top:0!important;margin-bottom:7px!important; }

/* Account cards support a saved user-selected tint and clear balance semantics. */
#page-accounts .acc-card { position:relative;background:linear-gradient(145deg,color-mix(in srgb,var(--account-card-color,#dcebe2) 44%,var(--surface) 56%),var(--surface) 78%);border:1px solid color-mix(in srgb,var(--account-card-color,#dcebe2) 58%,var(--border));border-radius:18px;box-shadow:inset 0 1px 0 rgba(255,255,255,.72),0 10px 24px rgba(20,45,32,.08);padding:20px; }
#page-accounts .acc-card .acc-bal { font-size:27px;font-weight:750;letter-spacing:-.035em;margin-top:15px; }
#page-accounts .acc-card .acc-top { align-items:flex-start; }
#page-accounts .acc-card .acc-top .btn { flex-shrink:0; }
#page-accounts .account-remove-link { margin-top:14px;padding:0;border:0;background:none;color:var(--muted3);font-size:11px;cursor:pointer; }
.investment-account-options { display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:7px;margin-top:6px; }
.investment-account-option { display:flex;align-items:center;gap:8px;padding:9px 10px;border:1px solid var(--border);border-radius:9px;background:var(--surface2);font-size:12px; }
.investment-account-option input { accent-color:var(--accent); }
#pbWinsPagination { margin-top:12px; }
#pbWinsPagination .pb-pagination { display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 2px; }
#pbWinsPagination .pb-pagination > div { display:flex;align-items:center;gap:10px; }
#editAccountModal .modal-body { max-height:65vh;overflow:auto; }
#page-accounts .acc-bal.pos { color:var(--green)!important; }
#page-accounts .acc-bal.neg { color:var(--red)!important; }
#page-accounts .acc-card-color-control { display:inline-flex;align-items:center;cursor:pointer; }
#page-accounts .acc-card-color-control input[type=color] { width:25px;height:25px;padding:2px;border:1px solid var(--border);border-radius:7px;background:var(--surface);cursor:pointer; }
#page-accounts #accCardColor { width:100%;height:42px;padding:3px;border:1px solid var(--border2);border-radius:9px;background:var(--surface);cursor:pointer; }
#_goalEditModal .modal-section-title { color:var(--text)!important; }

#page-premium-bonds .pb-wins-section { margin-bottom:8px!important; }
#page-premium-bonds .pb-wins-section .table-wrap { margin-bottom:0!important; }


/* Keep card surfaces calm by default; make gradients an explicit Appearance option. */
.page .summary-grid:not(#summarycards) > .stat-card,
.page .stat-grid > .stat-card,
.page .stat-cards > .stat-card,
.page .sal-breakdown-grid > .sal-card,
.page .investment-stat-row > .stat-card,
.page .pb-summary > .stat-card,
.page .portfolio-snapshot > .stat-card,
.summary-grid:not(#summarycards) .stat-card,
#page-tax .tax-grid > .stat-card,
#page-bills .stat-card,
#page-debts .stat-card,
#page-salary .sal-card {
  background:var(--surface,#fff)!important;
  background-image:none!important;
}


/* Preserve the original Overview card palette: a deep-green lead card,
   followed by soft green, blue and red summary cards. */
#summarycards .stat-card:first-child {
  background:radial-gradient(ellipse at 90% 0%,rgba(139,195,157,.22),transparent 44%),linear-gradient(135deg,#153c2b 0%,#1b6041 100%)!important;
  border:1px solid #1d6244!important;
  box-shadow:0 12px 28px rgba(21,75,49,.17)!important;
}
#summarycards .stat-card:nth-child(2) {
  background:linear-gradient(145deg,#fff,rgba(226,245,235,.96))!important;
  border:1px solid #d7e9dc!important;
}
#summarycards .stat-card:nth-child(3) {
  background:linear-gradient(145deg,#fff,rgba(229,240,250,.97))!important;
  border:1px solid #dbe7ee!important;
}
#summarycards .stat-card:nth-child(4) {
  background:linear-gradient(145deg,#fff,rgba(250,232,232,.95))!important;
  border:1px solid #f0ddda!important;
}

/* A more premium, softly layered finish for account cards, while respecting
   each account's saved colour choice. */
#page-accounts .acc-card {
  position:relative;
  overflow:hidden;
  background:
    radial-gradient(ellipse at 100% 0, color-mix(in srgb,var(--account-card-color,#e8f1eb) 42%,transparent), transparent 58%),
    linear-gradient(145deg,color-mix(in srgb,var(--account-card-color,#e8f1eb) 35%,var(--surface) 65%),var(--surface) 78%)!important;
  border:1px solid color-mix(in srgb,var(--account-card-color,#e8f1eb) 55%,var(--border))!important;
  box-shadow:0 9px 26px rgba(25,48,35,.075),inset 0 1px 0 rgba(255,255,255,.72);
  transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease;
}
#page-accounts .acc-card:hover {
  transform:translateY(-2px);
  box-shadow:0 14px 32px rgba(25,48,35,.11),inset 0 1px 0 rgba(255,255,255,.8);
}
#page-accounts .acc-card::before {
  content:"";
  position:absolute;
  inset:0 0 auto;
  height:3px;
  background:linear-gradient(90deg,color-mix(in srgb,var(--account-card-color,#e8f1eb) 88%,#fff),color-mix(in srgb,var(--account-card-color,#e8f1eb) 35%,transparent));
  pointer-events:none;
}

/* Goals are true modal workflows; presets no longer occupy page layout. */
.goal-form-modal,.goal-quick-modal { max-width:620px; }
#goalAddFormBox .modal-body { padding:0 20px 20px; }
#goalAddFormBox .modal-body > .form-box { padding:0;border:0;background:transparent;box-shadow:none;margin:0; }
#goalAddFormBox .form-grid { margin-top:2px; }
.goal-template-grid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px; }
.goal-template-grid .btn { justify-content:flex-start;min-height:44px;white-space:normal;text-align:left; }
#goalAddFormBox .ff.money-field { position:relative; }
#goalAddFormBox .ff.money-field input { box-sizing:border-box;width:100%;padding-left:36px!important; }
#goalAddFormBox .ff.money-field .currency {
  position:absolute!important;
  left:13px!important;
  top:auto!important;
  bottom:18px!important;
  transform:none!important;
  line-height:16px!important;
  height:16px;
  z-index:2;
  pointer-events:none;
}
#goalAddFormBox .form-actions { justify-content:flex-end;margin-top:18px; }
@media(max-width:560px) {
  .goal-template-grid { grid-template-columns:1fr; }
  #goalAddFormBox .modal-body { padding:0 14px 16px; }
}

/* Expandable cash forecast chart on Overview. */
.forecast-chart-toggle {
  display:inline-flex;align-items:center;gap:9px;margin-top:13px;padding:8px 12px;
  border:1px solid #d5e5d9;border-radius:999px;background:rgba(255,255,255,.72);
  color:#286342;font:inherit;font-size:11px;font-weight:700;cursor:pointer;
  transition:background .18s,border-color .18s,transform .18s;
}
.forecast-chart-toggle:hover { background:#fff;border-color:#9fc7aa;transform:translateY(-1px); }
.forecast-chart-toggle-icon { display:grid;place-items:center;width:21px;height:21px;border-radius:50%;background:#e7f3e9;font-size:18px;line-height:1; }
.forecast-chart-toggle-arrow { font-size:15px;margin-left:3px; }
.forecast-chart-wrap { margin-top:14px;padding:15px 14px 8px;border:1px solid #e0ebe2;border-radius:12px;background:rgba(255,255,255,.78); }
.forecast-chart-title { display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:5px; }
.forecast-chart-title > div strong,.forecast-chart-title > strong { display:block;color:#274332;font-size:13px; }
.forecast-chart-title > div span { display:block;margin-top:2px;color:#7c8b80;font-size:10px; }
.forecast-chart-title > strong { font-size:17px; }
.cash-forecast-svg { display:block;width:100%;height:auto;overflow:visible; }
.forecast-chart-note { margin:0 0 5px;color:#87938a;font-size:10px;line-height:1.5; }


/* Overview palette: target semantic accent classes so later generic card rules
   cannot flatten the four dashboard cards, regardless of Appearance setting. */
#summarycards > .stat-card.sc-accent {
  background:linear-gradient(145deg,#fff 0%,#e2eeff 100%)!important;
  border:1px solid #d7e4f5!important;
  box-shadow:0 7px 22px rgba(35,66,105,.075)!important;
}
#summarycards > .stat-card.sc-green {
  background:linear-gradient(145deg,#fff 0%,#e2f5eb 100%)!important;
  border:1px solid #d2e9dc!important;
  box-shadow:0 7px 22px rgba(34,88,56,.07)!important;
}
#summarycards > .stat-card.sc-blue {
  background:linear-gradient(145deg,#fff 0%,#e5f0fa 100%)!important;
  border:1px solid #d8e6f1!important;
  box-shadow:0 7px 22px rgba(39,78,112,.07)!important;
}
#summarycards > .stat-card.sc-red {
  background:linear-gradient(145deg,#fff 0%,#fae8e8 100%)!important;
  border:1px solid #f0d9d9!important;
  box-shadow:0 7px 22px rgba(120,49,49,.065)!important;
}


/* The lead Overview card is the deep-green cash card. Keep this semantic
   selector more specific than the general .sc-accent palette below. */
#summarycards > .stat-card.sc-accent:first-child {
  background:radial-gradient(ellipse at 90% 0%,rgba(139,195,157,.22),transparent 44%),linear-gradient(135deg,#153c2b 0%,#1b6041 100%)!important;
  border:1px solid #1d6244!important;
  box-shadow:0 12px 28px rgba(21,75,49,.17)!important;
}
#summarycards > .stat-card.sc-accent:first-child .stat-label,
#summarycards > .stat-card.sc-accent:first-child .stat-val,
#summarycards > .stat-card.sc-accent:first-child .stat-sub,
#summarycards > .stat-card.sc-accent:first-child .card-expand-hint {
  color:#fff!important;
}


/* Cash card identity: keep the Overview lead tile emerald, not the generic accent blue. */
#summarycards > .stat-card.sc-accent:first-child {
  background-color:#153c2b!important;
  background-image:linear-gradient(135deg,#153c2b 0%,#1b6041 100%)!important;
  border-color:#1d6244!important;
  color:#fff!important;
}
#summarycards > .stat-card.sc-accent:first-child :is(.stat-label,.stat-val,.stat-sub,.card-expand-hint) { color:#fff!important; }
#page-premium-bonds .page-header .pb-undo-btn { order:0; }
#page-premium-bonds .page-header .btn-secondary { order:1; }
#page-premium-bonds .page-header .btn-primary { order:2; }
#page-premium-bonds .pb-undo-btn { flex:0 0 auto; }
#page-premium-bonds #pbHistorySection { padding-top:0!important; }
#page-premium-bonds .page-header .flex-row-between > .flex-row { margin-right:0!important; }
#page-premium-bonds #pbSummary > .stat-card { background:linear-gradient(145deg,#fff 0%,rgba(226,245,235,.96) 100%)!important;border:1px solid rgba(90,135,108,.24)!important;box-shadow:0 8px 24px rgba(26,55,38,.075)!important;border-radius:15px!important; }
#page-premium-bonds #pbSummary > .stat-card.sc-accent { background:linear-gradient(135deg,#153c2b 0%,#1b6041 100%)!important;border-color:#1d6244!important;color:#fff!important; }
#page-premium-bonds #pbSummary > .stat-card.sc-accent :is(.stat-label,.stat-val,.stat-sub) { color:#fff!important; }
#page-premium-bonds #pbSummary > .stat-card:nth-child(2) { background:linear-gradient(145deg,#fff,rgba(226,245,235,.96))!important;border-color:#d7e9dc!important; }
#page-premium-bonds #pbSummary > .stat-card:nth-child(3) { background:linear-gradient(145deg,#fff,rgba(229,240,250,.97))!important;border-color:#dbe7ee!important; }
.pb-pagination { display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 12px;color:var(--muted);font-size:11px; }
.pb-pagination > div { display:flex;align-items:center;gap:10px; }
#page-investments .table-toolbar { border-radius:14px 14px 0 0;overflow:hidden; }
#page-investments .table-wrap { border-radius:0 0 14px 14px;overflow:hidden; }
#page-investments .table-toolbar + .table-wrap { border-top:0; }
#_goalEditModal .modal-header { display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px; }
#_goalEditModal .modal-header h3 { margin:0; }
#_goalEditModal .money-field { position:relative; }
#_goalEditModal .money-field .currency { position:absolute;left:11px;top:50%;bottom:auto;transform:translateY(-50%);z-index:2;pointer-events:none; }
#_goalEditModal .money-field input { padding-left:30px!important; }
#page-accounts .acc-card-color-control { position:relative;display:grid;place-items:center;width:31px;height:31px;border:1px solid color-mix(in srgb,var(--account-card-color,#e8f1eb) 60%,#64746a);border-radius:10px;background:linear-gradient(145deg,rgba(255,255,255,.95),rgba(224,233,226,.8));box-shadow:inset 0 1px 2px rgba(255,255,255,.9),0 2px 5px rgba(20,40,28,.12);overflow:hidden; }
#page-accounts .acc-card-settings-icon { font-size:15px;color:#52685a;line-height:1;pointer-events:none; }
#page-accounts .acc-card-color-control input[type=color] { position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer; }
.bills-history-section { margin-top:24px; }
.bills-history-section .table-wrap { overflow-x:auto;border:1px solid var(--border);border-radius:14px;background:var(--surface); }
.bills-history-section table { min-width:480px; }
.goal-funding-allocations { display:grid;gap:8px;margin:6px 0; }
.goal-funding-row { display:grid;grid-template-columns:minmax(0,1fr) minmax(120px,.7fr) auto;align-items:center;gap:8px; }
.goal-funding-row select,.goal-funding-row input { min-width:0;width:100%; }
.goal-funding-row .money-field { position:relative; }
.goal-funding-row .money-field .currency { position:absolute;left:10px;top:50%;transform:translateY(-50%);pointer-events:none; }
.goal-funding-row .money-field input { padding-left:28px!important; }
.goal-funding-chip { display:inline-flex;align-items:center;margin:2px 4px 2px 0;padding:3px 8px;border:1px solid var(--border);border-radius:999px;background:var(--surface2);font-size:11px;color:var(--muted2); }
.freelance-form > label.ff { display:flex;flex-direction:column;gap:4px;min-width:0;font-size:11px;color:var(--muted2); }
.freelance-form > label.ff input,.freelance-form > label.ff select { width:100%;min-width:0; }
@media(max-width:520px){.goal-funding-row{grid-template-columns:minmax(0,1fr) auto}.goal-funding-row .money-field{grid-column:1}.goal-funding-row .icon-btn{grid-column:2;grid-row:1/3}}#page-investments .inline-ingest-row input[id$="Invested"],#page-investments .inline-ingest-row input[id$="Current"] { min-width:0; }
#page-investments .inv-table thead th:nth-child(3),#page-investments .inv-table thead th:nth-child(5),#page-investments .inv-table thead th:nth-child(6),#page-investments .inv-table thead th:nth-child(7) { white-space:nowrap; }


/* Accounts & ISAs: replace the old single-tint strip with a full two-colour gradient. */
#page-accounts .acc-card.premium-account-card {
  background: linear-gradient(135deg,var(--account-card-color-1,#dcebe2) 0%,var(--account-card-color-2,#b9d7c5) 100%) !important;
  border: 1px solid color-mix(in srgb,var(--account-card-color-1,#dcebe2) 48%,var(--border)) !important;
  box-shadow: 0 9px 26px rgba(25,48,35,.075) !important;
  color: #20352b;
  cursor: default;
  user-select: text;
}
#page-accounts .acc-card.premium-account-card::before { display:none !important; content:none !important; }
#page-accounts .acc-card.premium-account-card .acc-type-lbl,
#page-accounts .acc-card.premium-account-card .text-xs { color:rgba(32,53,43,.72) !important; }
#page-accounts .acc-card.premium-account-card .account-card-actions { display:flex;align-items:center;gap:7px;flex-shrink:0; }
#page-accounts .acc-card.premium-account-card .account-drag-handle {
  display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 7px;
  border:1px solid rgba(32,53,43,.2);border-radius:7px;background:rgba(255,255,255,.42);
  color:#284638;cursor:grab;touch-action:none;
}
#page-accounts .acc-card.premium-account-card .account-drag-handle:active { cursor:grabbing; }
#page-accounts .acc-card.premium-account-card.is-dragging { opacity:.48; }
#page-accounts .acc-card.premium-account-card.drop-target { outline:2px dashed var(--accent);outline-offset:3px; }
#editAccountModal .modal-overlay { -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px); }
#editAccountModal.modal-overlay { background:rgba(15,23,42,.34);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px); }
#editAccountModal .account-edit-actions { justify-content:space-between;align-items:center; }
#editAccountModal .account-edit-actions-right { display:flex;gap:8px; }
#editAccountModal .account-sync-note { margin-top:14px;padding:10px 12px;border-radius:8px;background:var(--accent-dim);color:var(--muted2);font-size:12px; }
#editAccountModal .btn-danger { background:var(--red);color:#fff;border:1px solid var(--red); }
@media(max-width:520px) {
  #page-accounts .acc-card.premium-account-card .account-card-actions { gap:4px; }
  #editAccountModal .account-edit-actions { align-items:stretch;flex-direction:column-reverse; }
  #editAccountModal .account-edit-actions-right { justify-content:flex-end; }
}


/* ISA tracker: distinguish account balances from lifetime deposits. */
.isa-linked-accounts{margin-top:12px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--surface2,rgba(120,130,140,.05))}
.isa-linked-heading{margin-bottom:7px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted2)}
.isa-linked-account{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:5px 0;font-size:12px}
.isa-linked-name{font-weight:600;color:var(--text)}
.isa-linked-balance{color:var(--muted2);white-space:nowrap}
.isa-linked-total{display:flex;justify-content:space-between;gap:10px;border-top:1px solid var(--border);margin-top:5px;padding-top:8px;font-size:12px;color:var(--muted2)}
.isa-contribution-warning{padding:9px 11px;border-radius:8px;background:rgba(217,145,38,.09);border:1px solid rgba(217,145,38,.24)}
@media(max-width:520px){.isa-linked-account,.isa-linked-total{align-items:flex-start;flex-direction:column;gap:3px}}


/* Premium Bonds amber card follows the soft semantic accent-card gradient. */
#page-premium-bonds #pbSummary .stat-card.sc-amber {
  background:linear-gradient(145deg,#fff 0%,rgba(185,132,60,.16) 100%)!important;
  border:1px solid rgba(185,132,60,.32)!important;
  box-shadow:0 7px 22px rgba(115,77,30,.065)!important;
  color:#4b351b!important;
}
#page-premium-bonds #pbSummary .stat-card.sc-amber .stat-label,
#page-premium-bonds #pbSummary .stat-card.sc-amber .stat-val,
#page-premium-bonds #pbSummary .stat-card.sc-amber .stat-sub { color:#4b351b!important; }

/* The forecast arrow is one chevron in both states; open state rotates it. */
.forecast-chart-toggle-arrow {
  display:inline-block;
  width:8px;
  height:8px;
  margin:0 3px 3px 7px;
  border-right:1.8px solid currentColor;
  border-bottom:1.8px solid currentColor;
  transform:rotate(45deg);
  transition:transform .2s ease;
}
.forecast-chart-toggle[aria-expanded="true"] .forecast-chart-toggle-arrow { transform:rotate(225deg); }

/* Quiet drag grip and a clear insertion marker while reordering account cards. */
#page-accounts .acc-card.premium-account-card .account-drag-handle {
  min-width:26px!important;
  width:26px!important;
  height:30px!important;
  padding:0!important;
  border:0!important;
  border-radius:6px!important;
  background:transparent!important;
  color:rgba(32,53,43,.58)!important;
  font-size:18px;
  opacity:.72;
  cursor:grab;
}
#page-accounts .acc-card.premium-account-card .account-drag-handle:hover,
#page-accounts .acc-card.premium-account-card .account-drag-handle:focus-visible {
  opacity:1;
  background:rgba(255,255,255,.38)!important;
  outline:2px solid rgba(32,53,43,.18);
  outline-offset:1px;
}
#page-accounts .acc-card.premium-account-card.drop-target { outline:0!important; }
#page-accounts .acc-card.premium-account-card.drop-before::after,
#page-accounts .acc-card.premium-account-card.drop-after::after {
  content:"";
  position:absolute;
  z-index:3;
  left:12px;
  right:12px;
  height:4px;
  border-radius:4px;
  background:#287a55;
  box-shadow:0 0 0 3px rgba(255,255,255,.82),0 2px 7px rgba(20,60,40,.2);
  pointer-events:none;
}
#page-accounts .acc-card.premium-account-card.drop-before::after { top:-5px; }
#page-accounts .acc-card.premium-account-card.drop-after::after { bottom:-5px; }
#page-accounts .acc-card.premium-account-card.is-dragging { opacity:.38;transform:scale(.985); }

/* The monthly take-home estimate is the salary page's primary figure. */
#page-salary .sal-breakdown-grid > .take-home-primary { background:linear-gradient(145deg,#e5f5e9 0%,#d1eedb 100%)!important; background-image:linear-gradient(145deg,#e5f5e9 0%,#d1eedb 100%)!important; border:1px solid #9ed2ad!important; box-shadow:0 5px 18px rgba(10,143,92,.12); }
#page-salary .take-home-primary .sal-label { color:#24633c!important; }
#page-salary .take-home-primary .sal-val { color:#176b3b!important; font-size:30px; }


/* Bills: keep the Quick Add control compact and its template menu inside the viewport. */
#page-bills .bills-page-header {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:16px;
  width:100%;
  min-width:0;
}
#page-bills .bills-page-header > div:first-child { flex:1 1 auto;min-width:0; }
#page-bills .bills-header-actions {
  display:flex;
  align-items:center;
  justify-content:flex-end;
  gap:8px;
  flex:0 1 auto;
  min-width:0;
  max-width:calc(100% - 100px);
  margin:0 58px 0 auto;
}
#page-bills .bills-header-actions > * { flex:0 0 auto; }
#page-bills .bills-quick-add-dropdown {
  display:block;
  flex:0 0 auto;
  min-width:0;
  width:auto;
  margin:0;
  padding:0 11px;
  border:1px solid var(--border2);
  border-radius:10px;
  background:var(--surface);
  box-shadow:none;
}
#page-bills .bills-quick-add-dropdown > summary {
  min-height:40px;
  padding:0;
  white-space:nowrap;
  line-height:1;
}
#page-bills .bills-quick-add-dropdown > summary::after,
#page-bills .form-disclosure > summary::after,
#page-bills .bill-split-details > summary::after {
  content:"";
  display:inline-block;
  flex:0 0 7px;
  width:7px;
  height:7px;
  margin:0 2px 3px 5px;
  border-right:1.7px solid currentColor;
  border-bottom:1.7px solid currentColor;
  transform:rotate(45deg);
  transition:transform .18s ease;
}
#page-bills .bills-quick-add-dropdown[open] > summary::after,
#page-bills .form-disclosure[open] > summary::after,
#page-bills .bill-split-details[open] > summary::after {
  transform:rotate(225deg);
}
#page-bills .form-disclosure > summary { justify-content:space-between; }
#page-bills .form-disclosure > summary::after { margin-left:auto; }
#page-bills .bills-quick-add-body {
  position:fixed;
  z-index:1001;
  width:min(360px,calc(100vw - 24px));
  max-width:calc(100vw - 24px);
  box-sizing:border-box;
  overflow-x:hidden;
}
#page-bills .bills-quick-add-body #billTemplates {
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  align-items:stretch;
  gap:8px;
  min-width:0;
}
#page-bills .bills-quick-add-body #billTemplates > button {
  display:flex;
  align-items:center;
  justify-content:flex-start;
  min-width:0;
  min-height:38px;
  height:auto;
  max-width:100%;
  padding:8px 10px;
  white-space:normal;
  overflow-wrap:anywhere;
  line-height:1.3;
}
@media(max-width:760px) {
  #page-bills .bills-header-actions { max-width:calc(100% - 70px);margin-right:48px; }
  #page-bills .bills-quick-add-body #billTemplates { grid-template-columns:1fr; }
}
@media(min-width:761px) {
  #page-bills .bills-header-actions { margin-right:58px; }
}


/* Overview upcoming events: wrap every expected event without hiding later chips. */
#eventsTickerWrapper { min-width:0; }
#eventsTicker { min-width:0;overflow:visible; }
#eventsTicker .events-ticker-chips {
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  gap:7px;
  width:100%;
}
#eventsTicker .events-ticker-chip {
  display:inline-flex;
  align-items:center;
  gap:7px;
  min-width:0;
  max-width:100%;
  padding:7px 10px;
  border:1px solid #e0e9e2;
  border-radius:10px;
  background:#f8faf8;
  color:var(--text);
  font-size:11px;
  line-height:1.35;
}
#eventsTicker .events-ticker-chip.is-urgent {
  border-color:rgba(196,137,53,.3);
  background:rgba(223,156,55,.08);
}
#eventsTicker .events-ticker-label { min-width:0;overflow-wrap:anywhere;color:var(--muted2); }
#eventsTicker .events-ticker-amount { color:var(--text);font-weight:700;white-space:nowrap; }
#eventsTicker .events-ticker-chip strong { color:#286342;font-size:10px;white-space:nowrap; }
#eventsTicker .events-ticker-chip.is-urgent strong { color:#a56b1d; }


/* Bills cards: denser grid and less vertical padding. */
#page-bills #billsGridV2.bills-grid-v2 {
  grid-template-columns:repeat(auto-fill,minmax(min(100%,225px),1fr));
  gap:10px;
}
#page-bills #billsGridV2 .bill-card-v2 {
  min-width:0;
  padding:12px!important;
  border-radius:12px;
}
#page-bills #billsGridV2 .bill-card-v2 .bill-mark-paid-btn {
  min-height:30px;
  margin-top:7px;
  padding:5px 9px;
  font-size:10px;
}

/* The Bills Quick Add popover is viewport-positioned to avoid clipping by page containers. */
#page-bills .bills-quick-add-dropdown { position:relative;z-index:1002; }
#page-bills .bills-quick-add-dropdown[open] { z-index:1003; }
#page-bills .bills-quick-add-dropdown .bills-quick-add-body {
  position:fixed!important;
  z-index:1004!important;
  box-sizing:border-box!important;
  margin:0!important;
  inset:auto auto auto auto;
  width:min(360px,calc(100vw - 24px))!important;
  max-width:calc(100vw - 24px)!important;
  max-height:min(520px,calc(100vh - 24px))!important;
  overflow:auto!important;
  padding:12px!important;
  background:var(--surface,#fff)!important;
  border:1px solid var(--border2)!important;
  border-radius:12px!important;
  box-shadow:0 16px 42px rgba(20,30,25,.18)!important;
}
#page-bills .bills-quick-add-dropdown .bills-quick-add-body #billTemplates {
  display:grid!important;
  grid-template-columns:repeat(2,minmax(0,1fr))!important;
  gap:7px!important;
  min-width:0!important;
}
#page-bills .bills-quick-add-dropdown .bills-quick-add-body #billTemplates > button {
  min-width:0!important;
  max-width:100%!important;
  min-height:36px!important;
  height:auto!important;
  white-space:normal!important;
  overflow-wrap:anywhere!important;
}
@media(max-width:480px) {
  #page-bills #billsGridV2.bills-grid-v2 { grid-template-columns:minmax(0,1fr); }
  #page-bills .bills-quick-add-dropdown .bills-quick-add-body #billTemplates { grid-template-columns:minmax(0,1fr)!important; }
}


/* Rental cards and tenancy editor: readable hierarchy and consistent responsive form layout. */
#page-properties .rented-home-card { overflow:hidden;min-width:0; }
#page-properties .rented-home-card-head,#page-properties .rented-home-form-head,#page-properties .rented-home-edit-head { display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:15px 17px;border-bottom:1px solid var(--border); }
#page-properties .rented-home-identity { display:flex;flex-direction:column;gap:4px;min-width:0; }
#page-properties .rented-home-identity strong,#page-properties .rented-home-form-head strong,#page-properties .rented-home-edit-head strong { font-size:15px;color:var(--text);overflow-wrap:anywhere; }
#page-properties .rented-home-kicker { display:block;font-size:9px;font-weight:800;letter-spacing:.12em;color:var(--muted2); }
#page-properties .rented-home-head-actions { display:flex;gap:6px;flex-shrink:0; }
#page-properties .rented-home-rent-summary { display:flex;justify-content:space-between;align-items:center;gap:12px;padding:15px 17px;background:linear-gradient(135deg,rgba(26,137,91,.09),rgba(26,137,91,.025)); }
#page-properties .rented-home-rent-summary>div { display:flex;flex-direction:column;gap:3px; }
#page-properties .rented-home-rent-value { font-size:25px;line-height:1.15;color:var(--green);font-variant-numeric:tabular-nums; }
#page-properties .rented-home-due { text-align:right; }
#page-properties .rented-home-due strong { font-size:18px;color:var(--text); }
#page-properties .rented-home-due>span:last-child { font-size:10px;color:var(--muted2); }
#page-properties .rented-home-facts { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px 14px;padding:15px 17px; }
#page-properties .rented-home-facts>div { display:flex;flex-direction:column;gap:3px;min-width:0; }
#page-properties .rented-home-facts span { font-size:10px;color:var(--muted2); }
#page-properties .rented-home-facts strong { font-size:11px;color:var(--text);overflow-wrap:anywhere; }
#page-properties .rented-home-history { margin:0 17px;padding:12px 0;border-top:1px solid var(--border); }
#page-properties .rented-home-history-title,#page-properties .rented-home-history-row { display:flex;justify-content:space-between;align-items:center;gap:10px; }
#page-properties .rented-home-history-title { margin-bottom:6px;font-size:11px;color:var(--text); }
#page-properties .rented-home-history-title span { color:var(--muted2);font-size:10px;font-weight:400; }
#page-properties .rented-home-history-row { padding:5px 0;font-size:11px;border-bottom:1px solid var(--border2); }
#page-properties .rented-home-history-row strong { font-variant-numeric:tabular-nums;white-space:nowrap; }
#page-properties .rented-home-form,#page-properties .rented-home-card { margin-top:14px; }
#page-properties .rented-home-form-grid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;padding:16px; }
#page-properties .rented-form-field { display:flex;flex-direction:column;gap:5px;min-width:0;font-size:11px;color:var(--muted2); }
#page-properties .rented-form-field .form-input { width:100%;min-width:0;box-sizing:border-box; }
#page-properties .rented-form-wide { grid-column:1/-1; }
#page-properties .rented-form-check { flex-direction:row;align-items:center;gap:8px; }
#page-properties .rented-home-form-note { margin:0 16px; }
#page-properties .rented-home-form-actions,#page-properties .rented-home-edit-actions { display:flex;justify-content:flex-end;gap:8px;padding:14px 16px 16px; }
#page-properties .rented-home-notes { margin:0 17px 14px;padding:9px 11px;border-radius:8px;background:var(--surface2);font-size:11px;color:var(--muted2);white-space:pre-wrap; }
@media(max-width:560px) { #page-properties .rented-home-form-grid,#page-properties .rented-home-facts { grid-template-columns:minmax(0,1fr); } #page-properties .rented-form-wide { grid-column:auto; } }


/* Rental tenancy forms: polished sectioning, stronger field focus and compact split control. */
#page-properties .rented-home-form,#page-properties .rented-home-card {
  border:1px solid color-mix(in srgb,var(--border) 72%,var(--accent));
  border-radius:15px;
  background:var(--surface);
  box-shadow:0 8px 24px rgba(25,45,34,.055);
}
#page-properties .rented-home-form-head,#page-properties .rented-home-edit-head {
  padding:17px 19px;
  background:linear-gradient(120deg,color-mix(in srgb,var(--accent) 9%,var(--surface)),var(--surface) 72%);
}
#page-properties .rented-home-form-grid {
  gap:15px 17px;
  padding:19px;
}
#page-properties .rented-form-field {
  gap:7px;
  color:var(--text);
  font-size:11px;
  font-weight:650;
}
#page-properties .rented-form-field .form-input {
  min-height:41px;
  padding:9px 11px;
  border:1px solid var(--border2);
  border-radius:9px;
  background:var(--surface2,var(--surface));
  color:var(--text);
  font:inherit;
  font-weight:450;
  transition:border-color .16s,box-shadow .16s,background .16s;
}
#page-properties .rented-form-field textarea.form-input { min-height:84px;resize:vertical; }
#page-properties .rented-form-field .form-input:focus {
  outline:none;
  border-color:var(--accent);
  background:var(--surface);
  box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 14%,transparent);
}
#page-properties .rented-form-check {
  align-self:end;
  min-height:41px;
  padding:9px 11px;
  border:1px solid var(--border);
  border-radius:9px;
  background:var(--surface2);
}
#page-properties .rented-form-check input,#page-properties .rented-split-toggle input {
  width:16px;height:16px;accent-color:var(--accent);flex:0 0 auto;
}
#page-properties .rented-home-form-note {
  margin:0 19px;
  padding:10px 12px;
  border-radius:9px;
  background:var(--surface2);
  line-height:1.5;
}
#page-properties .rented-home-form-actions,#page-properties .rented-home-edit-actions {
  padding:16px 19px 19px;
}
#page-properties .rented-home-form-actions .icon-btn.edit,
#page-properties .rented-home-edit-actions .icon-btn.edit {
  min-height:39px;padding:8px 15px;border-radius:9px;
}
#page-properties .rented-split-control {
  display:grid;gap:10px;
  padding:12px 13px;
  border:1px solid color-mix(in srgb,var(--accent) 24%,var(--border));
  border-radius:11px;
  background:color-mix(in srgb,var(--accent) 4%,var(--surface));
}
#page-properties .rented-split-toggle {
  display:flex;align-items:center;gap:10px;cursor:pointer;
}
#page-properties .rented-split-toggle span { display:flex;flex-direction:column;gap:2px; }
#page-properties .rented-split-toggle strong { color:var(--text);font-size:11px; }
#page-properties .rented-split-toggle small { color:var(--muted2);font-size:10px;font-weight:400; }
#page-properties .rented-split-count {
  display:flex;align-items:end;gap:13px;flex-wrap:wrap;
  padding-top:10px;border-top:1px solid var(--border);
}
#page-properties .rented-split-count[hidden] { display:none!important; }
#page-properties .rented-split-count .rented-form-field { width:min(150px,100%); }
#page-properties .rented-split-hint { padding:0 0 11px;color:var(--green);font-size:11px;font-weight:700; }
#page-properties .rented-home-split-pill {
  display:inline-flex!important;align-self:flex-start;margin-top:5px;padding:4px 8px;
  border:1px solid rgba(26,137,91,.2);border-radius:999px;
  background:rgba(26,137,91,.08);color:var(--green);font-size:10px;font-weight:700;
}
#page-properties .rented-home-rent-summary { align-items:flex-start; }
@media(max-width:560px) {
  #page-properties .rented-home-form-grid { gap:12px;padding:14px; }
  #page-properties .rented-home-form-head,#page-properties .rented-home-edit-head { padding:14px; }
  #page-properties .rented-home-form-note { margin:0 14px; }
  #page-properties .rented-home-form-actions,#page-properties .rented-home-edit-actions { padding:13px 14px 15px; }
  #page-properties .rented-split-count { align-items:stretch;flex-direction:column;gap:7px; }
  #page-properties .rented-split-count .rented-form-field { width:100%; }
  #page-properties .rented-split-hint { padding:0; }
}


/* Consistent goal form layout for both the add modal and dynamically-built edit modal. */
#goalAddFormBox .goal-form-modal,
#_goalEditModal .goal-edit-modal {
  width:min(620px,calc(100vw - 28px)); max-width:620px;
  max-height:min(88vh,900px); overflow-y:auto; box-sizing:border-box; padding:0;
}
#goalAddFormBox .goal-form-modal .modal-header,
#_goalEditModal .goal-edit-modal .modal-header {
  display:flex;align-items:center;justify-content:space-between;gap:14px;
  padding:18px 22px;margin:0;border-bottom:1px solid var(--border);
}
#goalAddFormBox .goal-form-modal .modal-body { padding:18px 22px 22px; }
#goalAddFormBox .goal-form-modal .form-box { width:100%;box-sizing:border-box; }
#goalAddFormBox .goal-form-modal .form-grid,
#_goalEditModal .goal-edit-modal .form-grid {
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 16px;
  align-items:start;width:100%;margin:0;
}
#_goalEditModal .goal-edit-modal { padding:0 22px 22px; }
#_goalEditModal .goal-edit-modal > .modal-header { margin:0 -22px 16px; }
#_goalEditModal .goal-edit-modal .ff,
#goalAddFormBox .goal-form-modal .ff { display:flex;flex-direction:column;gap:6px;min-width:0; }
#_goalEditModal .goal-edit-modal .ff label,
#goalAddFormBox .goal-form-modal .ff label { display:block;margin:0;font-size:12px;font-weight:650;color:var(--text); }
#_goalEditModal .goal-edit-modal input,
#_goalEditModal .goal-edit-modal select,
#goalAddFormBox .goal-form-modal input,
#goalAddFormBox .goal-form-modal select {
  width:100%;min-width:0;min-height:42px;box-sizing:border-box;
  border:1px solid var(--border2);border-radius:9px;padding:9px 11px;
  background:var(--surface);color:var(--text);font:inherit;font-size:13px;
}
#_goalEditModal .goal-edit-modal .money-field,
#goalAddFormBox .goal-form-modal .money-field { position:relative;display:block;width:100%; }
#_goalEditModal .goal-edit-modal .money-field input,
#goalAddFormBox .goal-form-modal .money-field input { padding-left:30px!important; }
#_goalEditModal .goal-edit-modal .money-field .currency,
#goalAddFormBox .goal-form-modal .money-field .currency {
  position:absolute;left:12px;top:50%;bottom:auto;transform:translateY(-50%);
  height:auto;line-height:1;color:var(--muted);pointer-events:none;z-index:1;
}
#_goalEditModal .goal-edit-modal .full-col,
#goalAddFormBox .goal-form-modal .full-col { grid-column:1/-1; }
#_goalEditModal .goal-edit-modal .goal-funding-allocations,
#goalAddFormBox .goal-form-modal .goal-funding-allocations { display:grid;gap:9px;width:100%; }
#_goalEditModal .goal-edit-modal .field-hint,
#goalAddFormBox .goal-form-modal .field-hint { margin:5px 0 0;font-size:11px;line-height:1.5;color:var(--muted2); }
#_goalEditModal .goal-edit-modal .modal-section { margin-top:20px;padding-top:16px;border-top:1px solid var(--border); }
#_goalEditModal .goal-edit-modal .modal-actions,
#goalAddFormBox .goal-form-modal .form-actions { display:flex;justify-content:flex-end;gap:9px;flex-wrap:wrap;margin-top:20px; }
#_goalEditModal .goal-edit-modal .modal-section-title { margin-bottom:12px;font-size:13px;font-weight:700; }
@media(max-width:560px) {
  #goalAddFormBox .goal-form-modal .modal-header,
  #_goalEditModal .goal-edit-modal .modal-header { padding:15px 16px; }
  #goalAddFormBox .goal-form-modal .modal-body { padding:15px 16px 18px; }
  #_goalEditModal .goal-edit-modal { padding:0 16px 18px; }
  #_goalEditModal .goal-edit-modal > .modal-header { margin:0 -16px 15px; }
  #goalAddFormBox .goal-form-modal .form-grid,
  #_goalEditModal .goal-edit-modal .form-grid { grid-template-columns:minmax(0,1fr);gap:12px; }
  #_goalEditModal .goal-edit-modal .full-col,
  #goalAddFormBox .goal-form-modal .full-col { grid-column:1; }
}

/* Pencil-only inline balance editing on account and pension cards. */
#page-accounts .account-balance-inline,
#page-pension .pen-row > div:last-child { display:inline-flex;align-items:center;gap:7px; }
#page-accounts .account-balance-edit-trigger,
#page-pension .pension-balance-edit-trigger {
  display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;
  width:22px;height:22px;padding:0;border:0;border-radius:5px;
  background:transparent;color:var(--muted);font-size:14px;line-height:1;
  cursor:pointer;text-decoration:none;
}
#page-accounts .account-balance-edit-trigger:hover,
#page-pension .pension-balance-edit-trigger:hover { color:var(--accent);background:var(--surface2); }
#page-accounts .account-balance-inline-input,
#page-pension .pension-balance-inline-input {
  width:145px;min-height:34px;box-sizing:border-box;padding:5px 8px;
  border:1px solid var(--border2);border-radius:7px;background:var(--surface);color:var(--text);
}


/* Account settings control: quiet cog anchored to each card corner. */
#page-accounts .acc-card { padding-top:48px; }
#page-accounts .acc-card .acc-top { min-height:30px; }
#page-accounts .acc-card .account-card-actions {
  position:absolute;top:10px;right:12px;z-index:2;
  display:flex;align-items:center;gap:5px;
}
#page-accounts .acc-card .account-settings-trigger {
  display:inline-flex;align-items:center;justify-content:center;
  width:28px;height:28px;padding:0;border:0;border-radius:7px;
  background:transparent;color:rgba(32,53,43,.58);font-size:17px;line-height:1;
  cursor:pointer;transition:background .15s ease,color .15s ease;
}
#page-accounts .acc-card .account-settings-trigger:hover {
  background:rgba(255,255,255,.5);color:#20352b;
}
#page-accounts .account-balance-edit-trigger,
#page-pension .pension-balance-edit-trigger {
  text-decoration:none!important;box-shadow:none!important;
}
#page-accounts .account-balance-edit-trigger:focus,
#page-pension .pension-balance-edit-trigger:focus { outline:2px solid var(--accent);outline-offset:2px; }


/* Overview summary cards: deep-green bases with distinct gradient accents. */
#summarycards > .stat-card.sc-red {
  position:relative;
  background-color:#153c2b!important;
  background-image:linear-gradient(135deg,#153c2b 0%,#b44141 100%)!important;
  border-color:#b44141!important;color:#fff!important;
}
#summarycards > .stat-card.sc-green {
  background-color:#153c2b!important;
  background-image:linear-gradient(135deg,#153c2b 0%,#278943 100%)!important;
  border-color:#278943!important;color:#fff!important;
}
#summarycards > .stat-card.sc-blue {
  background-color:#153c2b!important;
  background-image:linear-gradient(135deg,#153c2b 0%,#274489 100%)!important;
  border-color:#274489!important;color:#fff!important;
}
#summarycards > .stat-card.sc-red :is(.stat-label,.stat-val,.stat-sub,.card-expand-hint),
#summarycards > .stat-card.sc-green :is(.stat-label,.stat-val,.stat-sub,.card-expand-hint),
#summarycards > .stat-card.sc-blue :is(.stat-label,.stat-val,.stat-sub,.card-expand-hint) { color:#fff!important; }
#summarycards > .stat-card.sc-red .student-debt-toggle {
 position:absolute;top:9px;right:10px;z-index:3;padding:4px 7px;
 border:1px solid rgba(255,255,255,.2);border-radius:7px;background:rgba(8,25,17,.18);
 color:rgba(255,255,255,.82);font:600 10px/1.2 var(--font);cursor:pointer;opacity:.78;
}
#summarycards > .stat-card.sc-red .student-debt-toggle:hover,
#summarycards > .stat-card.sc-red .student-debt-toggle:focus-visible { opacity:1;background:rgba(8,25,17,.3);outline:2px solid rgba(255,255,255,.55);outline-offset:2px; }

#goalAddFormBox:not(.hidden) {
 position:fixed;inset:0;z-index:10020;display:flex!important;align-items:center;justify-content:center;
 padding:16px;background:rgba(12,28,19,.38);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);
}
#goalAddFormBox:not(.hidden) > .goal-form-modal { width:min(620px,calc(100vw - 32px));max-height:88vh;overflow:auto; }
#goalAddFormBox.hidden { display:none!important; }
#goalAddFormBox .goal-form-modal { margin:auto; }
#goalTemplates .btn { display:inline-flex;align-items:center;gap:7px; }

@media(max-width:620px) {
 #page-transactions > .table-toolbar { align-items:center;align-content:flex-start;row-gap:8px;min-height:0;height:auto;padding:10px 12px; }
 #page-transactions > .table-toolbar .search-wrapper { flex:1 1 100%;width:100%;min-width:0;height:36px;min-height:36px;max-height:36px; }
 #page-transactions > .table-toolbar .search-wrapper .search-box { height:36px;box-sizing:border-box; }
}
@media(max-width:600px) {
 #page-salary .salary-income-tabs { display:flex;width:100%;max-width:100%;min-width:0;gap:4px;overflow:hidden; }
 #page-salary .salary-income-tab { flex:1 1 0;min-width:0;max-width:50%;padding:9px 5px;font-size:clamp(10px,3.1vw,12px);white-space:normal;overflow-wrap:anywhere;text-align:center; }
}
@media(max-width:760px) {
 #page-salary .page-header .flex-row-between,#page-debts .page-header .flex-row-between,
 #page-goals .page-header .flex-row-between,#page-accounts .page-header .flex-row-between,
 #page-premium-bonds .page-header .flex-row-between,#page-properties .page-header .flex-row-between {
  display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-right:0;
 }
 #page-salary .page-header h2,#page-debts .page-header h2,#page-goals .page-header h2,
 #page-accounts .page-header h2,#page-premium-bonds .page-header h2,#page-properties .page-header h2 {
  margin:0;font-size:clamp(18px,5vw,22px);line-height:1.2;
 }
 #page-salary .page-header .flex-row-between > .flex-row,#page-debts .page-header .flex-row-between > .flex-row,
 #page-goals .goals-header-actions,#page-accounts .page-header .flex-row-between > .flex-row,
 #page-premium-bonds .page-header .flex-row-between > .flex-row,#page-properties .property-header-actions {
  display:flex;align-items:center;justify-content:flex-end;gap:6px;flex:0 1 auto;min-width:0;margin:0;max-width:100%;
 }
 #page-salary .page-header .btn,#page-debts .page-header .btn,#page-goals .page-header .btn,
 #page-accounts .page-header .btn,#page-premium-bonds .page-header .btn,#page-properties .page-header .btn {
  min-height:36px;padding:8px 10px;font-size:11px;white-space:nowrap;
 }
 #page-properties .page-header,#page-premium-bonds .page-header { padding-right:48px; }
 #page-goals .goals-header-actions { gap:5px; }
 #page-goals .goals-header-actions .btn { padding-inline:8px; }
}


/* Premium Bonds summary gradients and readable card text. */
#page-premium-bonds #pbSummary .stat-card.sc-amber{background-color:#0a1711!important;background-image:linear-gradient(135deg,#0a1711 0%,#b9843c 100%)!important;border-color:#b9843c!important;color:#fff!important;}
#page-premium-bonds #pbSummary .stat-card.sc-amber .stat-label,#page-premium-bonds #pbSummary .stat-card.sc-amber .stat-val,#page-premium-bonds #pbSummary .stat-card.sc-amber .stat-sub{color:#fff!important;}
#page-premium-bonds #pbSummary > .stat-card:nth-child(2){background-color:#153c2b!important;background-image:linear-gradient(135deg,#153c2b 0%,#278943 100%)!important;border-color:#278943!important;color:#fff!important;}
#page-premium-bonds #pbSummary > .stat-card:nth-child(2) .stat-label,#page-premium-bonds #pbSummary > .stat-card:nth-child(2) .stat-val,#page-premium-bonds #pbSummary > .stat-card:nth-child(2) .stat-sub{color:#fff!important;}
#page-accounts .acc-card.premium-account-card .account-settings-trigger{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border:1px solid rgba(255,255,255,.24);border-radius:8px;background:rgba(255,255,255,.12);color:#fff;cursor:pointer;}
#page-accounts .acc-card.premium-account-card .acc-type-lbl,#page-accounts .acc-card.premium-account-card .text-xs,#page-accounts .acc-card.premium-account-card .text-sm,#page-accounts .acc-card.premium-account-card .acc-bal{color:rgba(255,255,255,.88)!important;}
#page-accounts .account-drag-handle{display:inline-flex;align-items:center;justify-content:center;min-width:34px!important;width:34px!important;height:34px!important;padding:0!important;border:1px solid rgba(70,100,80,.22)!important;border-radius:9px!important;background:rgba(255,255,255,.7)!important;color:#365c43!important;cursor:grab!important;touch-action:pan-y!important;user-select:none;}

#page-accounts .isa-detail-disclosure{margin-top:8px;padding:0 9px;border:1px solid var(--border);border-radius:9px;background:transparent;}
#page-accounts .isa-detail-disclosure>summary{min-height:34px;padding:5px 0;font-size:11px;font-weight:650;color:var(--muted2);}
#page-accounts .isa-detail-disclosure>.isa-allowance-note{margin:0 0 7px;padding:7px 8px;font-size:10px;line-height:1.4;}
#page-accounts .isa-linked-accounts{margin:5px 0 7px;padding:7px 9px;border:0;border-radius:7px;background:rgba(90,120,100,.055);}
#page-accounts .isa-linked-heading{margin-bottom:3px;font-size:9px;letter-spacing:.045em;}
#page-accounts .isa-linked-account{padding:2px 0;font-size:11px;}
#page-accounts .isa-linked-total{margin-top:3px;padding-top:5px;font-size:10px;}
#page-bills .bills-quick-add-dropdown[open]{background:transparent!important;border-color:transparent!important;}
#page-bills .bills-quick-add-dropdown[open]::before{content:'';position:fixed;inset:0;z-index:999;background:rgba(9,22,14,.28);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);}
#page-bills .bills-quick-add-body{position:fixed!important;z-index:1001!important;top:50%!important;left:50%!important;right:auto!important;transform:translate(-50%,-50%);width:min(560px,calc(100vw - 28px))!important;max-width:calc(100vw - 28px)!important;max-height:min(76vh,620px)!important;overflow:auto!important;padding:16px!important;border:1px solid var(--border2)!important;border-radius:16px!important;background:var(--surface)!important;box-shadow:0 24px 70px rgba(8,25,14,.28)!important;}
#page-bills .bills-quick-add-body #billTemplates{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px!important;}
#page-bills .bills-quick-add-body .bill-template-btn{display:inline-flex;align-items:center;justify-content:flex-start;gap:8px;min-width:0;padding:8px 10px;white-space:normal;text-align:left;}
#page-bills .bills-add-drawer .form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}
#page-bills .bills-add-drawer .form-grid>.full-col{grid-column:1/-1;}
#page-bills .bills-add-drawer{padding:16px;}
@media(max-width:560px){#page-bills .bills-quick-add-body #billTemplates{grid-template-columns:repeat(2,minmax(0,1fr));}#page-bills .bills-add-drawer .form-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}#page-bills .bills-add-drawer .form-grid>.ff{min-width:0;}}
@media(max-width:380px){#page-bills .bills-add-drawer .form-grid{grid-template-columns:1fr;}}
@media(max-width:620px){#page-transactions .table-toolbar,#page-transactions .tx-filter-row,#page-transactions .filter-row{display:flex;flex-wrap:wrap;align-items:center;gap:7px;}#page-transactions .table-toolbar .btn,#page-transactions .table-toolbar .v2-btn,#page-transactions .table-toolbar .icon-btn,#page-transactions .table-toolbar .filter-btn,#page-transactions .table-toolbar .tab-btn{flex:0 1 auto;width:auto;min-width:0;max-width:100%;white-space:normal;}#page-transactions .table-toolbar .search-wrapper{flex:1 1 100%;}}
#page-tax .tax-grid .prog-outer{flex:1 1 100%;width:100%;min-width:0;order:2;}
#page-tax .tax-grid .prog-fill{display:block;min-width:0;}

/* Account cards use the deep-green default palette with light foregrounds; custom colours remain editable. */
#page-accounts .acc-card.premium-account-card .acc-name,#page-accounts .acc-card.premium-account-card .acc-bal,#page-accounts .acc-card.premium-account-card .acc-type-lbl,#page-accounts .acc-card.premium-account-card .text-xs,#page-accounts .acc-card.premium-account-card .text-sm,#page-accounts .acc-card.premium-account-card .val{color:rgba(255,255,255,.94)!important;}
#page-accounts .rented-property-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));align-items:stretch;}


/* Finance tracker refinement pass */
.account-drag-handle,#page-accounts .account-balance-edit-trigger{color:#fff!important;}
.account-drag-handle{font-size:0!important;touch-action:none;cursor:grab!important;user-select:none;-webkit-user-select:none;}
.account-drag-handle::before{content:'⠿';font-size:22px;line-height:1;color:#fff;}
.acc-bar-lbl,.acc-bar-lbl *{color:#fff!important;}
#page-accounts .acc-bar{background:rgba(255,255,255,.2)!important;border:1px solid rgba(255,255,255,.34)!important;}
#page-accounts .acc-bar .acc-bar-fill{background:linear-gradient(90deg,#72e0a0,#d6ffe4)!important;box-shadow:0 0 8px rgba(114,224,160,.35);}
#page-accounts .accounts-grid,#page-properties .rented-property-grid{gap:10px!important;}
#page-accounts .accounts-grid .acc-card{padding:13px!important;min-height:0!important;border:1px solid rgba(255,255,255,.16)!important;box-shadow:0 3px 12px rgba(0,0,0,.12)!important;}
#page-properties .rented-property-grid .card{padding:13px!important;min-height:0!important;border:0!important;background:var(--surface)!important;box-shadow:0 3px 12px rgba(0,0,0,.055)!important;}
#page-accounts .acc-card .acc-bal{margin-top:9px!important;font-size:24px!important;}
#page-debts #debtSummaryCards .stat-card{position:relative;min-height:105px;padding:15px 16px;border:1px solid var(--border);border-radius:14px;background:var(--surface)!important;box-shadow:0 4px 14px rgba(0,0,0,.045);}
#page-debts #debtSummaryCards .stat-card.sc-red{border-left:3px solid #d85b5b;}
#page-debts #debtSummaryCards .stat-card.sc-amber{border-left:3px solid #d69a35;}
#page-debts #debtSummaryCards .stat-card.sc-blue{border-left:3px solid #4c8ecb;}
#page-debts #debtSummaryCards .stat-sub{line-height:1.4;}
#page-debts #debtSummaryCards .clickable-card{cursor:pointer;}
#page-debts #debtSummaryCards .card-expand-hint{margin-top:8px;font-size:10px;color:var(--muted2);}
#page-salary .salary-income-tabs{width:100%;max-width:100%;min-width:0;display:flex;flex-wrap:wrap;gap:5px;box-sizing:border-box;}
#page-salary .salary-income-tab{flex:1 1 145px;min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere;line-height:1.25;padding:9px 8px;}
@media(max-width:520px){#page-salary .salary-income-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));}#page-salary .salary-income-tab{width:100%;font-size:11px;padding:9px 5px;}}


/* Rental property cards: compact editorial layout */
#page-properties .rented-property-grid .card{display:flex;flex-direction:column;gap:10px;border-radius:14px!important;min-height:0;}
#page-properties .rented-property-grid .card > div:first-child{align-items:flex-start;gap:12px;}
#page-properties .rented-property-grid .card > div:first-child strong{display:block;font-size:15px;line-height:1.3;color:var(--text);}
#page-properties .rented-property-grid .card > div:first-child > span{flex:0 0 auto;font-size:16px;color:var(--green);}
#page-properties .rented-property-grid .card > div:nth-child(2){padding-top:9px;border-top:1px solid var(--border);font-size:11px;}
#page-properties .rented-property-grid .card > p{margin:0!important;padding:8px 10px;border-radius:9px;background:var(--surface2);font-size:11px;}
#page-properties .rented-property-grid .card > div:last-child{margin-top:auto!important;padding-top:3px;}
.investment-empty-skeleton{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:155px;padding:18px;border:1px dashed var(--border2);border-radius:12px;background:repeating-linear-gradient(135deg,transparent,transparent 8px,rgba(120,140,125,.035) 8px,rgba(120,140,125,.035) 16px);text-align:center;color:var(--muted2);}
.investment-skeleton-icon{display:grid;place-items:center;width:36px;height:36px;border:1px dashed var(--border2);border-radius:10px;color:var(--muted3);font-size:20px;}
.investment-empty-skeleton strong{font-size:12px;color:var(--text);}
.investment-empty-skeleton span{font-size:11px;}
.investment-skeleton-line{width:min(190px,70%);height:6px;border-radius:8px;background:var(--border);opacity:.65;}
.investment-skeleton-line.short{width:min(115px,42%);}
#page-debts #creditScoreCard .card-header .btn{font-size:10px!important;padding:4px 8px!important;white-space:nowrap;}


/* Compact account headers: actions stay inside the existing top row. */
#page-accounts .acc-card .acc-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin:0!important;}
#page-accounts .acc-card .account-card-title{min-width:0;flex:1;}
#page-accounts .acc-card .account-card-actions{display:flex;align-items:center;gap:6px;flex:0 0 auto;}
#page-accounts .acc-card .account-card-actions button{width:30px;height:30px;min-width:30px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:8px;}

/* Rented homes: clear hierarchy, visible edit actions and responsive layout. */
#page-properties .rented-property-list{margin-top:22px;}
#page-properties .rented-property-heading{margin:0 0 11px!important;}
#page-properties .rented-property-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:12px;align-items:stretch;}
#page-properties .rented-home-card{display:flex;flex-direction:column;gap:11px;min-width:0;padding:16px!important;border:1px solid var(--border)!important;border-radius:15px!important;background:linear-gradient(145deg,var(--surface,#fff),var(--surface2, #f7faf8))!important;box-shadow:0 5px 18px rgba(25,55,38,.06)!important;}
#page-properties .rented-home-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;}
#page-properties .rented-home-identity{min-width:0;}
#page-properties .rented-home-name{display:block;color:var(--text);font-size:15px;line-height:1.35;overflow-wrap:anywhere;}
#page-properties .rented-home-landlord{margin-top:4px;color:var(--muted2);font-size:11px;}
#page-properties .rented-home-rent{flex:0 0 auto;color:var(--green);font-size:17px;font-weight:750;letter-spacing:-.02em;text-align:right;}
#page-properties .rented-home-rent small{display:block;margin-top:1px;color:var(--muted2);font-size:10px;font-weight:600;letter-spacing:0;}
#page-properties .rented-home-dates{padding-top:9px;border-top:1px solid var(--border);color:var(--muted2);font-size:11px;line-height:1.5;}
#page-properties .rented-home-contact{color:var(--text);font-size:12px;overflow-wrap:anywhere;}
#page-properties .rented-home-notes{margin:0!important;padding:10px 11px;border:1px solid var(--border);border-radius:10px;background:var(--surface2);color:var(--muted2);font-size:11px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere;}
#page-properties .rented-home-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:auto;padding-top:3px;}
#page-properties .rented-home-actions .icon-btn{min-height:34px;padding:7px 12px;border-radius:9px;font-size:11px;font-weight:650;}
#page-properties .rented-home-actions .edit{background:var(--accent-dim);color:var(--accent);border:1px solid color-mix(in srgb,var(--accent) 20%,transparent);}
#page-properties .rented-home-actions .del{background:rgba(190,55,55,.06);}

/* Goal add modal uses the same centred, softened overlay as the other dialogs. */
#goalAddFormBox.modal-overlay{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(13,25,19,.38);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);}
#goalAddFormBox.modal-overlay.hidden{display:none!important;}
#goalAddFormBox .goal-form-modal{width:min(620px,100%);max-height:min(88vh,820px);margin:auto;overflow:hidden;border:1px solid rgba(255,255,255,.55);border-radius:18px;box-shadow:0 24px 70px rgba(10,25,16,.24);}
#goalAddFormBox .modal-body{max-height:calc(88vh - 72px);overflow-y:auto;overscroll-behavior:contain;}

/* On narrow screens, progress tracks occupy a full row beneath card copy. */
@media(max-width:600px){
  #page-tax .tax-grid .prog-outer,
  #page-tax .tax-grid .stat-card .prog-outer,
  .stat-card .prog-outer[style*="flex:1"],
  .sal-card .prog-outer[style*="flex:1"]{display:block;flex:0 0 100%!important;width:100%!important;max-width:100%;order:5;margin-top:8px;}
  #page-accounts .acc-card .acc-top{gap:7px;}
  #page-properties .rented-home-card{padding:14px!important;}
  #goalAddFormBox.modal-overlay{padding:12px;}
  #goalAddFormBox .goal-form-modal{max-height:92vh;border-radius:15px;}
  #goalAddFormBox .modal-body{max-height:calc(92vh - 66px);}
}


/* Global overlay stacking and visible validation states. */
#toast,.toast { z-index:2147483000!important;position:fixed!important; }
.modal-overlay,.form-modal-overlay { z-index:200000!important; }
.ff.is-invalid input,.ff.is-invalid select,.ff.is-invalid textarea,
input[aria-invalid="true"],select[aria-invalid="true"],textarea[aria-invalid="true"] {
  border-color:#c83d3d!important;box-shadow:0 0 0 3px rgba(200,61,61,.13)!important;
}
.ff.is-invalid label,.ff.is-invalid .field-label { color:#a52f2f!important; }
.field-error { display:block;margin-top:5px;color:#b52f2f;font-size:11px;font-weight:650;line-height:1.4; }
.info-icon[data-tooltip],.info-tooltip[data-tooltip] { z-index:200100!important;cursor:pointer; }
.info-icon[data-tooltip]::after,.info-tooltip[data-tooltip]::after { z-index:200101!important; }
.info-icon[data-tooltip]:focus::after,.info-icon[data-tooltip].tooltip-open::after,
.info-tooltip[data-tooltip]:focus::after,.info-tooltip[data-tooltip].tooltip-open::after {
  opacity:1!important;visibility:visible!important;transform:translate(-50%,-8px)!important;
}
@media(min-width:761px) {
  .info-icon[data-tooltip],.info-tooltip[data-tooltip] { isolation:isolate; }
}

/* Investment snapshot palette. */
#page-investments #portfolioSnapshot .snap-card.snap-accent {
  background-color:#153c2b!important;
  background-image:linear-gradient(135deg,#153c2b 0%,#1b6041 100%)!important;
  border-color:#1d6244!important;color:#fff!important;
}
#page-investments #portfolioSnapshot .snap-card.snap-blue {
  background-color:#153c2b!important;
  background-image:linear-gradient(135deg,#153c2b 0%,#274489 100%)!important;
  border-color:#274489!important;color:#fff!important;
}
#page-investments .snap-card {
  background-color:#153c2b!important;
  background-image:linear-gradient(135deg,#153c2b 0%,#278943 100%)!important;
  border-color:#278943!important;color:#fff!important;
}
#page-investments .snap-card .snap-label,
#page-investments .snap-card .snap-val,
#page-investments .snap-card .snap-sub { color:#fff!important; }

/* Salary timeline endpoints and tab treatment. */
#page-salary .salary-timeline-marker { justify-content:space-between!important;align-items:center!important; }
#page-salary .salary-timeline-marker .salary-timeline-marker-end { order:-1; }
#page-salary .salary-timeline-marker > span:not(.salary-timeline-marker-end) { order:2; }
#page-salary .salary-income-tabs {
  display:flex;gap:6px;flex-wrap:wrap;margin:0 0 15px;padding:4px;
  border:1px solid var(--border);border-radius:12px;background:var(--surface2);
}
#page-salary .salary-income-tab {
  flex:1 1 0;min-width:120px;padding:9px 14px;border:1px solid transparent;border-radius:9px;
  background:transparent;color:var(--muted);font:inherit;font-size:12px;font-weight:700;cursor:pointer;
}
#page-salary .salary-income-tab.active {
  background:var(--surface);border-color:var(--border);color:var(--text);
  box-shadow:0 2px 7px rgba(20,42,29,.07);
}

/* Bills quick-add opens as a centred, modal-like chooser. */
#page-bills .bills-quick-add-dropdown[open] { z-index:200010!important; }
#page-bills .bills-quick-add-body {
  position:fixed!important;left:50%!important;top:50%!important;right:auto!important;
  transform:translate(-50%,-50%)!important;z-index:200011!important;
  width:min(460px,calc(100vw - 32px))!important;max-height:min(78vh,620px)!important;
  border-radius:18px!important;padding:20px!important;
}
#editBillModalV2 .modal { position:relative; }
#editBillModalV2 .modal-close-btn { position:absolute;top:12px;right:12px;z-index:5; }
#editBillModalV2 .modal h3 { padding-right:42px; }
@media(max-width:600px) {
  #page-bills .bills-quick-add-body { width:calc(100vw - 28px)!important;max-height:75vh!important; }
}


/* Ensure every modal backdrop blurs the complete page behind the dialog. */
.modal-overlay:not(.hidden),.form-modal-overlay {
  background:rgba(10,25,16,.52)!important;
  -webkit-backdrop-filter:blur(9px)!important;
  backdrop-filter:blur(9px)!important;
}
#goalAddFormBox:not(.hidden),#_goalEditModal:not(.hidden) {
  background:rgba(10,25,16,.52)!important;
  -webkit-backdrop-filter:blur(9px)!important;
  backdrop-filter:blur(9px)!important;
}
#goalAddFormBox .goal-form-modal .modal-header,
#_goalEditModal .goal-edit-modal .modal-header {
  position:relative;z-index:1;background:transparent!important;
}


.global-data-tooltip {
  position:fixed!important;z-index:2147482500!important;max-width:calc(100vw - 24px);
  padding:9px 12px;border:1px solid var(--border2,#d9e3db);border-radius:10px;
  background:var(--surface,#fff);color:var(--text,#24372b);
  box-shadow:0 14px 38px rgba(5,20,11,.24);font-size:12px;line-height:1.5;
  white-space:normal;overflow-wrap:anywhere;pointer-events:none;
}

.bills-quick-add-backdrop {
  position:fixed!important;inset:0!important;z-index:2147482000!important;
  background:rgba(10,25,16,.52)!important;
  -webkit-backdrop-filter:blur(9px)!important;backdrop-filter:blur(9px)!important;
}


/* Unified compact segmented filters, matching the Bills page controls. */
.tab-row,.person-tab,.bills-tabs-row,.investment-filter-row {
  display:flex;align-items:center;flex-wrap:wrap;gap:6px;
  width:max-content;max-width:100%;margin:0 0 15px;padding:5px;
  border:1px solid var(--border);border-radius:12px;background:#edf2ee;
}
.tab-row .tab-btn,.person-tab button,.bills-tabs-row .bills-tab-btn,.investment-filter-row .filter-btn {
  display:inline-flex;align-items:center;justify-content:center;gap:6px;
  min-height:34px;padding:8px 12px;border:1px solid transparent!important;
  border-radius:8px;background:transparent;color:#66766b;
  font:inherit;font-size:11px;font-weight:650;line-height:1.2;
  border-bottom:1px solid transparent!important;cursor:pointer;
}
.tab-row .tab-btn.active,.person-tab button.active,.bills-tabs-row .bills-tab-btn.active,.investment-filter-row .filter-btn.active {
  color:#175d3e!important;background:#fff!important;border-color:#dce7de!important;
  box-shadow:0 2px 7px rgba(20,42,29,.08);font-weight:750;
}
#page-investments .tab-row { width:max-content; }
#page-investments .investment-filter-row { width:max-content; }

/* Debt summary cards use clear semantic fills, without decorative pseudo accents. */
#page-debts #debtSummaryCards .stat-card:nth-child(1) {
  background:linear-gradient(145deg,#fff0ef 0%,#fff9f8 100%)!important;
  border-color:#f0ceca!important;color:#8f302c;
}
#page-debts #debtSummaryCards .stat-card:nth-child(2) {
  background:linear-gradient(145deg,#fff6e6 0%,#fffcf5 100%)!important;
  border-color:#f0dfbd!important;color:#865914;
}
#page-debts #debtSummaryCards .stat-card:nth-child(3) {
  background:linear-gradient(145deg,#edf5ff 0%,#f9fbff 100%)!important;
  border-color:#d3e2f5!important;color:#285b91;
}
#page-debts #debtSummaryCards .stat-card .stat-val { color:inherit; }

/* The Goals and Bills quick-add overlays sit at body level and blur the full app. */
#goalAddFormBox.modal-overlay,#goalQuickAddModal.modal-overlay,#billQuickAddModal.modal-overlay {
  position:fixed!important;inset:0!important;z-index:2147481000!important;
  -webkit-backdrop-filter:blur(9px)!important;backdrop-filter:blur(9px)!important;
  background:rgba(10,25,16,.52)!important;
}
.bill-quick-modal { max-width:620px; }
.bill-quick-modal .modal-body { padding:0 20px 20px; }
.bill-template-grid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px; }
.bill-template-grid .bill-template-btn { display:flex;align-items:center;justify-content:flex-start;gap:10px;min-height:44px;white-space:normal;text-align:left; }
.bill-template-icon { display:grid;place-items:center;flex:0 0 28px;width:28px;height:28px;border-radius:8px;background:#edf4ee;font-size:17px; }
@media(max-width:560px) {
  .bill-quick-modal .modal-body { padding:0 14px 16px; }
  .bill-template-grid { grid-template-columns:1fr; }
}

/* Keep Premium Bonds title/actions compact without extra vertical padding. */
#page-premium-bonds .page-header { margin-bottom:14px!important;padding-block:0!important; }
#page-premium-bonds .page-header > .flex-row-between { margin:0!important;padding:0!important;align-items:center; }
#page-premium-bonds .page-header > .flex-row-between h2 { margin:0!important; }

/* Keep the no-holdings placeholder within the actual chart frame. */
.bar-wrap { position:relative; }
.bar-wrap > .investment-empty-skeleton {
  position:absolute;inset:0;min-height:0;padding:14px;z-index:1;
}
.market-refresh-status { max-width:250px;color:var(--muted2);font-size:10px;line-height:1.35; }
#marketRefreshBtn:disabled { opacity:.65;cursor:wait; }


/* Tooltips are rendered in the global body layer by form-modals.js. */
.info-icon[data-tooltip]::after,.info-tooltip[data-tooltip]::after { content:none!important; }
.global-data-tooltip { z-index:2147483647!important; }


/* Latest refinements: card colour borders, debt palette and compact page controls. */
#page-accounts .accounts-grid .acc-card {
  border:1px solid var(--account-card-color-2,var(--gradient-end,#1b6041))!important;
}
#page-properties .rented-property-grid .card {
  border:1px solid var(--gradient-end,#1b6041)!important;
}
#page-debts #debtSummaryCards.summary-grid {
  grid-template-columns:repeat(3,minmax(0,1fr))!important;
  gap:12px!important;
}
#page-debts #debtSummaryCards .stat-card {
  min-width:0!important;
  min-height:112px!important;
  padding:16px 17px!important;
  border:1px solid transparent!important;
  border-radius:14px!important;
  border-left-width:1px!important;
  background-image:none!important;
  box-shadow:0 5px 16px rgba(25,35,45,.055)!important;
}
#page-debts #debtSummaryCards .stat-card::before,
#page-debts #debtSummaryCards .stat-card::after { display:none!important;content:none!important; }
#page-debts #debtSummaryCards .stat-card.sc-red {
  background:#fff0ef!important;border-color:#f0cbc8!important;
}
#page-debts #debtSummaryCards .stat-card.sc-amber {
  background:#fff6e6!important;border-color:#efdfbd!important;
}
#page-debts #debtSummaryCards .stat-card.sc-blue {
  background:#edf5ff!important;border-color:#d0e0f3!important;
}
#page-debts #debtSummaryCards .sc-red .stat-label,
#page-debts #debtSummaryCards .sc-red .stat-sub { color:#8f4542!important; }
#page-debts #debtSummaryCards .sc-red .stat-val { color:#a93636!important; }
#page-debts #debtSummaryCards .sc-amber .stat-label,
#page-debts #debtSummaryCards .sc-amber .stat-sub { color:#886022!important; }
#page-debts #debtSummaryCards .sc-amber .stat-val { color:#9a6718!important; }
#page-debts #debtSummaryCards .sc-blue .stat-label,
#page-debts #debtSummaryCards .sc-blue .stat-sub { color:#46627f!important; }
#page-debts #debtSummaryCards .sc-blue .stat-val { color:#285e96!important; }
.goal-funding-chip { min-width:94px;justify-content:center;padding:4px 11px!important; }
#toast { transition:opacity .18s ease,transform .18s ease; }
#page-investments[data-inv-tab="all"] #investmentStats { display:none!important; }
#page-premium-bonds .page-header > .flex-row-between {
  padding-right:64px!important;
  box-sizing:border-box;
  min-width:0;
}
#page-premium-bonds .page-header .flex-row-between > .flex-row {
  min-width:0;max-width:100%;flex-wrap:wrap;justify-content:flex-end;
}
#page-salary .sal-breakdown-grid > .take-home-primary {
  background-color:#153c2b!important;
  background-image:linear-gradient(135deg,#153c2b 0%,#1b6041 100%)!important;
  border-color:#1d6244!important;
  color:#fff!important;
}
#page-salary .sal-breakdown-grid > .take-home-primary :is(.sal-label,.sal-val,.sal-sub) { color:#fff!important; }
.freelance-kpi-grid { display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 15px; }
.freelance-kpi-grid .sal-card { min-width:0;padding:13px 14px; }
.freelance-kpi-grid .sal-val { font-size:19px;overflow-wrap:anywhere; }
.freelance-form-actions { display:flex;align-items:center;gap:7px;flex-wrap:wrap; }
.freelance-cost-help { margin:9px 0 13px;color:var(--muted2);font-size:11px;line-height:1.5; }
.freelance-tax-details { margin:0 0 15px;border:1px solid var(--border);border-radius:11px;background:var(--surface2);overflow:hidden; }
.freelance-tax-details > summary { cursor:pointer;list-style:none;padding:11px 13px;font-size:12px;font-weight:650;color:var(--text); }
.freelance-tax-details > summary::-webkit-details-marker { display:none; }
.freelance-tax-details > summary::after { content:'＋';float:right;color:var(--muted2); }
.freelance-tax-details[open] > summary::after { content:'−'; }
.freelance-tax-details > summary span { color:var(--muted2);font-weight:400; }
.freelance-tax-details .freelance-tax-summary { display:grid;gap:8px;margin:0;padding:0 13px 13px;border:0;background:transparent; }
.freelance-tax-details .freelance-tax-summary > div { display:flex;justify-content:space-between;gap:14px;font-size:12px; }
.freelance-tax-details .freelance-tax-summary > div span { color:var(--muted2); }
.freelance-tax-details .freelance-tax-summary small { color:var(--muted2);font-size:10px;line-height:1.5; }
.stock-trend-cell { min-width:126px; }
.stock-trend-wrap { display:inline-flex;align-items:center;gap:5px;white-space:nowrap; }
.stock-trend-chart { display:block;width:116px;height:32px;overflow:visible; }
.stock-trend-wrap small { color:var(--muted2);font-size:9px;font-weight:650; }
.stock-trend-empty { color:var(--muted2);font-size:10px;white-space:nowrap; }
@media(max-width:760px) {
  #page-debts #debtSummaryCards.summary-grid { grid-template-columns:1fr!important; }
  #page-premium-bonds .page-header > .flex-row-between { padding-right:54px!important;align-items:flex-start; }
  .freelance-kpi-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .freelance-tax-details .freelance-tax-summary > div { align-items:flex-start; }
}
@media(max-width:420px) {
  .freelance-kpi-grid .sal-card { padding:10px; }
  .freelance-kpi-grid .sal-val { font-size:16px; }
}


/* Final targeted refinements: keep the debt summary as three independent cards. */
#page-debts #debtSummaryCards.summary-grid {
  display:grid!important;position:static!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;
  gap:12px!important;margin:0 0 18px!important;padding:0!important;border:0!important;border-radius:0!important;
  background:transparent!important;background-image:none!important;box-shadow:none!important;color:inherit!important;
}
#page-debts #debtSummaryCards > .stat-card {
  position:relative!important;min-width:0!important;min-height:112px!important;padding:17px 18px!important;
  border:1px solid #e2e9e3!important;border-radius:14px!important;box-shadow:0 4px 14px rgba(20,42,29,.045)!important;
  background:#f8faf8!important;background-image:none!important;color:#25372c!important;
}
#page-debts #debtSummaryCards > .stat-card.sc-red {background:#fbefef!important;border-color:#efd1d1!important;}
#page-debts #debtSummaryCards > .stat-card.sc-amber {background:#fbf5e9!important;border-color:#efdfbd!important;}
#page-debts #debtSummaryCards > .stat-card.sc-blue {background:#edf4fb!important;border-color:#d4e3f2!important;}
#page-debts #debtSummaryCards > .stat-card :is(.stat-label,.stat-val,.stat-sub) {color:#25372c!important;}
#page-debts #debtSummaryCards > .stat-card .stat-val.neg {color:#b44141!important;}
#page-debts #debtSummaryCards > .stat-card::before,#page-debts #debtSummaryCards > .stat-card::after {content:none!important;display:none!important;}
@media(max-width:680px){#page-debts #debtSummaryCards.summary-grid{grid-template-columns:1fr!important;}}

/* Today's move uses green only for a strictly positive daily result. */
#page-investments #portfolioSnapshot .snap-card.snap-green {
  background-color:#153c2b!important;background-image:linear-gradient(135deg,#153c2b 0%,#278943 100%)!important;
  border-color:#278943!important;color:#fff!important;
}
#page-investments #portfolioSnapshot .snap-card.snap-red {
  background-color:#153c2b!important;background-image:linear-gradient(135deg,#153c2b 0%,#b44141 100%)!important;
  border-color:#b44141!important;color:#fff!important;
}
#page-investments #portfolioSnapshot .snap-card :is(.snap-label,.snap-val,.snap-sub){color:#fff!important;}

/* Bills monthly total: deep green-to-red tile with white copy. */
#page-bills .bills-stats-grid > .stat-card.sc-accent {
  position:relative;background-color:#153c2b!important;background-image:linear-gradient(135deg,#153c2b 0%,#b44141 100%)!important;
  border-color:#b44141!important;color:#fff!important;
}
#page-bills .bills-stats-grid > .stat-card.sc-accent :is(.stat-label,.stat-val,.stat-sub){color:#fff!important;}

/* Replace native disclosure triangles with a consistent chevron. */
#editBillModalV2 details > summary,#page-bills details.form-disclosure > summary {
  list-style:none;display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;
}
#editBillModalV2 details > summary::-webkit-details-marker,#page-bills details.form-disclosure > summary::-webkit-details-marker {display:none;}
#editBillModalV2 details > summary::after,#page-bills details.form-disclosure > summary::after {
  content:"⌄";font-size:18px;line-height:1;color:var(--muted2);transition:transform .16s ease;
}
#editBillModalV2 details[open] > summary::after,#page-bills details.form-disclosure[open] > summary::after {transform:rotate(180deg);}
#editBillModalV2 .modal-actions {display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;}


test('Bills end dates retain historical transactions and the edit modal uses clear split controls', () => {
 const bills=readFileSync(new URL('../js/bills.js',import.meta.url),'utf8');
 const transactions=readFileSync(new URL('../js/transactions.js',import.meta.url),'utf8');
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(bills,/id="eb-end-date"/);
 assert.match(bills,/endDate: document\.getElementById\('eb-end-date'\)\?\.value \|\| ''/);
 assert.match(bills,/Ended \$\{fmtDate\(b\.endDate\)\}/);
 assert.match(transactions,/bill\.occurrence \|\| 'monthly'/);
 assert.match(transactions,/const billEndDate = _parseLocalDate\(item\.endDate\)/);
 assert.doesNotMatch(transactions,/billOccurrenceOf\(/);
 assert.match(bills,/Amounts per person/);
 assert.match(bills,/Split payment between people/);
 assert.doesNotMatch(html,/id="editBillModal"/);
 assert.doesNotMatch(html,/id="billCostSummary"/);
});

test('Investment snapshot zero and negative daily moves use the red treatment', () => {
 const investments=readFileSync(new URL('../js/investments.js',import.meta.url),'utf8');
 assert.match(investments,/dayPL > 0 \? 'snap-green' : 'snap-red'/);
 assert.match(qualityCss,/#page-investments #portfolioSnapshot \.snap-card\.snap-red[\s\S]*?#b44141/);
});

test('Bills monthly total uses the requested dark-green to red gradient and white text', () => {
 assert.match(qualityCss,/#page-bills \.bills-stats-grid > \.stat-card\.sc-accent[\s\S]*?linear-gradient\(135deg,#153c2b 0%,#b44141 100%\)!important/);
});
