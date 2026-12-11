frappe.pages["healthcare-admin-dashboard"].on_page_load = function (wrapper) {
	new HealthcareAdminDashboard(wrapper);
};

let apexChartsPromise;

function loadApexCharts() {
	if (window.ApexCharts) return Promise.resolve(window.ApexCharts);
	if (!apexChartsPromise) {
		apexChartsPromise = new Promise((resolve, reject) => {
			const script = document.createElement("script");
			script.src = "https://cdn.jsdelivr.net/npm/apexcharts@3.49.2/dist/apexcharts.min.js";
			script.onload = () => {
				if (window.ApexCharts) {
					resolve(window.ApexCharts);
				} else {
					reject(new Error("ApexCharts loaded without exposing its constructor."));
				}
			};
			script.onerror = () => {
				script.remove();
				reject(new Error("ApexCharts could not be loaded."));
			};
			document.head.appendChild(script);
		}).catch((error) => {
			apexChartsPromise = null;
			throw error;
		});
	}
	return apexChartsPromise;
}

class HealthcareAdminDashboard {
	constructor(wrapper) {
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: __("Healthcare Admin Dashboard"),
			single_column: true,
		});
		this.startDate = null;
		this.endDate = null;
		this.footfallChart = null;
		this.footfallRenderToken = 0;
		this.addStyles();
		this.renderShell();
		this.applyWidgetVisibility(
			(localStorage.getItem(`hms-admin-widgets-${frappe.session.user}`) || "").split(",").filter(Boolean)
		);
		this.mountGlobalSearch();
		this.setDefaultDates();
		this.bindEvents();
		this.loadDashboard();
	}

	addStyles() {
		if (document.getElementById("healthcare-admin-dashboard-styles")) return;
		const style = document.createElement("style");
		style.id = "healthcare-admin-dashboard-styles";
		style.textContent = `
			.qdh-theme-toggle { display:flex; align-items:center; box-sizing:border-box; width:64px; height:34px; margin-left:8px; padding:3px; border:none; border-radius:999px; background:#cbd5e1; cursor:pointer; appearance:none; -webkit-appearance:none; transition:background-color .3s ease; }
			.qdh-theme-toggle:focus-visible { outline:2px solid #f59e0b; outline-offset:3px; }
			.qdh-theme-thumb { display:grid; place-items:center; width:28px; height:28px; flex:0 0 28px; border-radius:50%; background:#fff; color:#f59e0b; box-shadow:0 2px 4px rgba(0,0,0,.2); transition:transform .3s cubic-bezier(.4,0,.2,1),background-color .3s ease; }
			.qdh-theme-icon { width:16px; height:16px; }
			.qdh-theme-icon-moon { display:none; }
			html[data-theme="dark"] .qdh-theme-toggle { background:#334155; }
			html[data-theme="dark"] .qdh-theme-toggle:focus-visible { outline-color:#38bdf8; }
			html[data-theme="dark"] .qdh-theme-thumb { transform:translateX(30px); background:#1e293b; color:#38bdf8; }
			html[data-theme="dark"] .qdh-theme-icon-sun { display:none; }
			html[data-theme="dark"] .qdh-theme-icon-moon { display:block; }
			@media(prefers-reduced-motion:reduce) { .qdh-theme-toggle,.qdh-theme-thumb { transition:none; } }
			html { scroll-behavior:smooth; }
			@media(prefers-reduced-motion:reduce) { html { scroll-behavior:auto; } }
			.hms-dashboard { --hms-primary:#51448f; --hms-theme:var(--primary,var(--hms-primary)); --hms-ink:#26243a; --hms-muted:#77758a; --hms-line:#ecebf2; color:var(--hms-ink); padding:22px 26px 36px; background:#f7f7fb; min-height:calc(100vh - 120px); }
			.hms-dashboard * { box-sizing:border-box; }
			.hms-topbar,.hms-brand,.hms-top-actions,.hms-user,.hms-search-wrap,.hms-filter-row,.hms-presets,.hms-section-heading,.hms-action,.hms-alert { display:flex; align-items:center; }
			.hms-topbar { justify-content:space-between; gap:20px; margin-bottom:30px; }
			.hms-brand { gap:10px; font-size:17px; font-weight:750; letter-spacing:-.3px; white-space:nowrap; }
			.hms-brand-mark { display:grid; place-items:center; width:36px; height:36px; color:white; border-radius:11px; background:linear-gradient(105deg,#453D89,#C8499A); font-size:20px; font-weight:800; }
			.hms-search-wrap { display:flex; align-items:center; flex:1; max-width:490px; gap:9px; padding:0 13px; height:30px; border:1px solid var(--hms-line); border-radius:12px; background:white; color:#8d8a9c; cursor:pointer; font:inherit; text-align:left; }
			.hms-search-wrap { --hms-line:#ecebf2; --hms-ink:#26243a; }
			.page-head .hms-dashboard-header { display:grid; grid-template-columns:minmax(15px,1fr) minmax(0,min(460px,calc(100% - 30px))) minmax(15px,1fr); gap:14px; padding-block:0!important; align-items:center; }
			.hms-dashboard-header .page-title .title-area { display:none; }
			.hms-header-search { grid-column:2; justify-self:center; width:100%; min-width:0; max-width:460px; height:38px; margin:0; }
			.hms-dashboard-header .standard-items-section { grid-column:3; justify-self:end; }
			.hms-user-trigger { display:grid; place-items:center; width:40px; height:40px; margin-left:8px; padding:0; border:0; border-radius:50%; background:transparent; cursor:pointer; }
			.hms-user-trigger.dropdown-toggle::after { display:none; }
			.hms-user-dropdown .dropdown-menu { width:160px; min-width:160px; }
			.hms-user-dropdown .dropdown-menu .hms-user-menu-item { display:grid!important; grid-template-columns:16px minmax(0,1fr); align-items:center; justify-content:start!important; gap:8px; text-align:left!important; }
			.hms-search-placeholder { flex:1; color:#8d8a9c; font-size:13px; }
			.hms-top-actions { gap:18px; }
			.hms-icon-button { display:grid; place-items:center; position:relative; width:38px; height:38px; border:1px solid var(--hms-line); border-radius:50%; color:#56536b; background:white; cursor:pointer; }
			.hms-notification-dot { position:absolute; right:8px; top:7px; width:7px; height:7px; border-radius:50%; background:#db4f83; box-shadow:0 0 0 2px white; }
			.hms-user { gap:9px; white-space:nowrap; font-size:13px; font-weight:650; }
			.hms-user-avatar { display:grid; place-items:center; width:35px; height:35px; overflow:hidden; border-radius:50%; color:#fff; background:linear-gradient(135deg,#8274c9,#d475a9); font-weight:700; }
			.hms-user-avatar img { width:100%; height:100%; object-fit:cover; }
			.hms-greeting { display:flex; align-items:flex-end; justify-content:space-between; gap:20px; margin-bottom:21px; }
			.hms-greeting h1 { margin:0 0 7px; font-size:25px; letter-spacing:-.8px; font-weight:750; }
			.hms-greeting p { margin:0; color:var(--hms-muted); font-size:13px; }
			.hms-range { color:#716e81; font-size:12px; font-weight:650; white-space:nowrap; }
			.hms-filter-card,.hms-card { border:1px solid #eeedf3; border-radius:15px; background:white; box-shadow:0 3px 14px #27233d08; }
			.hms-filter-card { padding:15px 17px; margin-bottom:22px; }
			.hms-filter-row { flex-wrap:wrap; gap:10px; }
			.hms-filter-row label { display:grid; gap:5px; color:#77758a; font-size:11px; font-weight:650; }
			.hms-filter-row input { height:36px; min-width:145px; padding:0 9px; border:1px solid var(--hms-line); border-radius:8px; color:var(--hms-ink); font-size:12px; }
			.hms-filter-row>.hms-button { transform:translateY(7px); }
			.hms-button { height:36px; padding:0 14px; border:1px solid var(--hms-line); border-radius:8px; color:#56536b; background:white; font-size:12px; font-weight:650; cursor:pointer; }
			.hms-button:hover { border-color:#cfc9e3; color:var(--hms-primary); }
			.hms-button-primary { border-color:transparent; color:white; background:linear-gradient(105deg,#453D89,#C8499A); }
			.hms-button.hms-button-primary:hover { color:white; }
			.hms-presets { flex-wrap:wrap; gap:6px; margin-left:auto; transform:translateY(7px); }
			.hms-preset { height:30px; padding:0 10px; border:1px solid transparent; border-radius:7px; color:#77758a; background:#f7f6fa; font-size:11px; cursor:pointer; }
			.hms-preset:hover,.hms-preset.active { border-color:#ddd7f0; color:#51448f; background:#f2effa; }
			.hms-kpis { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:15px; margin-bottom:22px; }
			.hms-kpi { --hms-kpi-shadow:rgba(69,61,137,.12); display:flex; align-items:flex-start; justify-content:space-between; min-height:122px; padding:18px; border:1px solid transparent; background:linear-gradient(#fff,#fff) padding-box,linear-gradient(105deg,rgba(69,61,137,.42),rgba(200,73,154,.26)) border-box; box-shadow:0 5px 16px var(--hms-kpi-shadow); color:inherit; text-decoration:none!important; transition:transform .16s,box-shadow .16s; }
			.hms-kpi:nth-child(even) { --hms-kpi-shadow:rgba(200,73,154,.12); background:linear-gradient(#fff,#fff) padding-box,linear-gradient(105deg,rgba(200,73,154,.26),rgba(69,61,137,.42)) border-box; }
			.hms-kpi:hover { transform:translateY(-2px); box-shadow:0 9px 22px var(--hms-kpi-shadow); }
			.hms-kpi-copy { flex:1; min-width:0; }
			.hms-kpi-label { margin-bottom:15px; color:var(--hms-muted); font-size:12px; font-weight:600; }
			.hms-kpi-value { font-size:27px; line-height:1; letter-spacing:-.8px; font-weight:750; }
			.hms-kpi-note { margin-top:8px; color:#9290a0; font-size:10px; }
			.hms-kpi-side { display:flex; flex:0 0 82px; flex-direction:column; align-items:flex-end; align-self:stretch; }
			.hms-kpi-icon { display:grid; place-items:center; width:39px; height:39px; border-radius:12px; color:#594e98; background:#f1effa; }
			.hms-kpi-trend { display:block; width:78px; height:32px; margin-top:auto; color:var(--hms-primary); }
			.hms-kpi-trend[hidden] { display:none; }
			.hms-kpi-trend svg { display:block; width:100%; height:100%; overflow:visible; }
			.hms-kpi:nth-child(2) .hms-kpi-icon { color:#ba4f8e; background:#fbf0f6; }
			.hms-kpi:nth-child(3) .hms-kpi-icon { color:#3e9a8b; background:#edf8f5; }
			.hms-kpi:nth-child(4) .hms-kpi-icon { color:#d28742; background:#fff5e9; }
			.hms-grid { display:grid; grid-template-columns:minmax(0,1.55fr) minmax(280px,.85fr); gap:16px; margin-bottom:17px; }
			.hms-card { padding:19px; min-width:0; }
			.hms-section-heading { justify-content:space-between; gap:10px; margin-bottom:15px; }
			.hms-section-heading h2 { margin:0; font-size:14px; font-weight:730; }
			.hms-section-heading span { color:#8a8799; font-size:10px; }
			.hms-chart-wrap { min-height:320px; }
			.hms-chart-wrap .apexcharts-canvas { margin-inline:auto; }
			.hms-chart-wrap .apexcharts-svg { overflow:visible; }
			.hms-chart-empty,.hms-loading,.hms-error { display:grid; place-items:center; min-height:155px; color:#8a8799; font-size:12px; text-align:center; }
			.hms-bed-numbers { display:grid; grid-template-columns:repeat(3,1fr); gap:9px; margin:23px 0 17px; text-align:center; }
			.hms-bed-number strong { display:block; margin-bottom:5px; font-size:20px; }
			.hms-bed-number small { color:#858294; font-size:10px; }
			.hms-meter { height:9px; overflow:hidden; border-radius:8px; background:#f0eff4; }
			.hms-meter-fill { height:100%; border-radius:inherit; background:linear-gradient(90deg,#51448f,#c8499a); }
			.hms-bed-caption { margin:10px 0 0; color:#838092; font-size:11px; }
			.hms-bed-board { display:grid; gap:6px; max-height:190px; margin-top:12px; overflow:auto; }
			.hms-bed-row { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:7px 9px; border:1px solid #f0eef4; border-radius:8px; color:#51448f; font-size:10px; text-decoration:none!important; }
			.hms-bed-row small { color:#858294; }
			.hms-worklists { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin-bottom:17px; }
			.hms-worklist { min-width:0; max-height:290px; overflow:auto; padding:14px; }
			.hms-worklist h2 { margin:0 0 10px; font-size:13px; }
			.hms-worklist-items { display:grid; gap:7px; }
			.hms-worklist-item { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 9px; border:1px solid #f0eef4; border-radius:9px; color:inherit; font-size:10px; text-decoration:none!important; }
			.hms-worklist-item strong { display:block; font-size:11px; }
			.hms-worklist-item small { color:#858294; }
			.hms-admin-bottom-grid { display:grid; grid-template-columns:minmax(0,1.45fr) minmax(280px,1fr); gap:16px; align-items:stretch; }
			.hms-attention,.hms-quick-actions { display:flex; flex-direction:column; height:330px; }
			.hms-alerts { display:grid; grid-auto-rows:min-content; flex:1; min-height:0; gap:9px; align-content:start; overflow-y:auto; padding-right:4px; }
			.hms-actions { display:grid; grid-auto-rows:min-content; flex:1; min-height:0; gap:9px; align-content:start; overflow-y:auto; padding-right:4px; }
			.hms-alert { gap:11px; min-height:56px; padding:10px 12px; border:1px solid #f0eef4; border-radius:10px; }
			.hms-alert-mark { display:grid; place-items:center; flex:0 0 30px; height:30px; border-radius:9px; color:#b8732f; background:#fff4e7; }
			.hms-alert.warning .hms-alert-mark { color:#bd547a; background:#fcf0f5; }
			.hms-alert.success .hms-alert-mark { color:#348b74; background:#edf8f4; }
			.hms-alert-copy { flex:1; min-width:0; }
			.hms-alert-copy strong { display:block; margin-bottom:3px; font-size:11px; }
			.hms-alert-copy small { display:block; overflow:hidden; color:#858294; font-size:10px; text-overflow:ellipsis; white-space:nowrap; }
			.hms-alert a { color:#685ba5; font-size:10px; font-weight:700; text-decoration:none; white-space:nowrap; }
			.hms-action { display:flex; align-items:center; gap:11px; min-height:56px; padding:10px 12px; border:1px solid transparent; border-radius:10px; color:#51448f; background:linear-gradient(105deg,rgba(69,61,137,.09),rgba(200,73,154,.10)) padding-box,linear-gradient(105deg,rgba(69,61,137,.30),rgba(200,73,154,.32)) border-box; box-shadow:0 3px 10px rgba(69,61,137,.08); font:inherit; text-align:left; text-decoration:none!important; cursor:pointer; transition:transform .16s,box-shadow .16s; }
			.hms-action:hover { transform:translateY(-1px); color:#453D89; box-shadow:0 6px 15px rgba(119,70,153,.15); }
			.hms-action:focus-visible { outline:2px solid var(--hms-theme); outline-offset:2px; }
			.hms-action-mark { display:grid; place-items:center; flex:0 0 30px; height:30px; border-radius:9px; color:#51448f; background:linear-gradient(105deg,rgba(69,61,137,.09),rgba(200,73,154,.10)); }
			.hms-action-mark svg { width:16px; height:16px; }
			.hms-action-copy { flex:1; min-width:0; }
			.hms-action-copy strong { display:block; margin-bottom:3px; font-size:11px; }
			.hms-action-copy small { display:block; overflow:hidden; font-size:10px; text-overflow:ellipsis; white-space:nowrap; }
			.hms-action-cta { color:#51448f; font-size:10px; font-weight:700; white-space:nowrap; }
			.hms-dashboard-status { margin:0 0 14px; color:#bd547a; font-size:12px; }
			@media(max-width:980px) { .hms-kpis { grid-template-columns:repeat(2,minmax(0,1fr)); } .hms-grid { grid-template-columns:1fr 1fr; } .hms-chart-card { grid-column:1/-1; } .hms-presets { margin-left:0; } .hms-worklists { grid-template-columns:1fr; } }
			@media(max-width:650px) { .hms-dashboard { padding:15px 12px 26px; } .hms-dashboard-header { display:grid!important; grid-template-columns:minmax(15px,1fr) minmax(0,min(460px,calc(100% - 30px))) minmax(15px,1fr); } .hms-dashboard-header .standard-items-section { grid-column:3; margin-left:0; } .hms-header-search { grid-column:2; order:0; flex:0 1 auto; width:100%; max-width:460px; min-width:0; margin:0; } .hms-greeting { align-items:flex-start; flex-direction:column; gap:9px; } .hms-greeting h1 { font-size:21px; } .hms-filter-row { align-items:stretch; } .hms-filter-row label { flex:1 1 calc(50% - 8px); } .hms-filter-row input { width:100%; min-width:0; } .hms-filter-row>.hms-button { align-self:stretch; flex:1; transform:none; } .hms-presets { flex-basis:100%; transform:none; } .hms-kpis { gap:9px; } .hms-kpi { min-height:112px; padding:13px; } .hms-kpi-label { font-size:11px; } .hms-kpi-value { font-size:23px; } .hms-kpi-icon { width:33px; height:33px; border-radius:50%; } .hms-grid { grid-template-columns:1fr; gap:11px; } .hms-chart-card { grid-column:auto; } .hms-admin-bottom-grid { grid-template-columns:1fr; } .hms-card { padding:15px; } }
			@media(max-width:650px) {
				.hms-kpi-side { flex-basis:68px; }
				.hms-kpi-trend { width:66px; height:28px; }
				.page-head .hms-dashboard-header { display:flex!important; gap:4px; }
				.hms-dashboard-header .standard-items-section { display:flex; flex:0 0 auto; align-items:center; flex-wrap:nowrap; gap:0; margin-left:0; }
				.hms-dashboard-header .standard-items-section .page-actions { flex:0 0 auto; width:auto; max-width:none; }
				.hms-header-search { flex:1 1 0; width:auto; min-width:0; max-width:none; }
				.hms-search-placeholder { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
			}
			html[data-theme="dark"] .hms-widget-customization-dialog .modal-content { color:var(--text-color,#eeeaf4); background-color:var(--modal-bg,#17141e); }
			html[data-theme="dark"] .hms-widget-customization-dialog .modal-header,
			html[data-theme="dark"] .hms-widget-customization-dialog .modal-footer { border-color:var(--border-color,#393542); }
			html[data-theme="dark"] .hms-widget-customization-dialog input[type="checkbox"] { border:1px solid #aaa4b5!important; background-color:#292633!important; }
			html[data-theme="dark"] .hms-widget-customization-dialog input[type="checkbox"]:checked {
				border-color:var(--primary,#c8499a)!important;
				background-color:var(--primary,#c8499a)!important;
				background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 7'%3E%3Cpath d='M1 4L2.67 5.8 7 1.2' fill='none' stroke='white' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")!important;
				background-position:center!important;
				background-repeat:no-repeat!important;
				background-size:70%!important;
			}
		`;
		document.head.appendChild(style);
	}

	renderShell() {
		this.page.main.addClass("hms-dashboard-host").html(`
			<div class="hms-dashboard">
				<div class="hms-greeting">
					<div><h1 class="hms-greeting-title"></h1><p>${__("Here is your healthcare operations overview.")}</p></div>
					<button type="button" class="hms-button hms-customize">${__("Customize widgets")}</button>
					<div class="hms-range"></div>
				</div>
				<div class="hms-dashboard-status" role="alert" hidden></div>
				<section class="hms-filter-card" aria-label="${__("Dashboard filters")}">
					<div class="hms-filter-row">
						<label>${__("Start Date")}<input class="hms-start-date" type="date"></label>
						<label>${__("End Date")}<input class="hms-end-date" type="date"></label>
						<button class="hms-button hms-button-primary hms-apply">${__("Apply Filter")}</button>
						<button class="hms-button hms-reset">${__("Reset")}</button>
						<div class="hms-presets">
							${["Today", "Yesterday", "This Week", "This Month"].map((preset) => `<button class="hms-preset" data-preset="${preset}">${__(preset)}</button>`).join("")}
						</div>
					</div>
				</section>
				<div class="hms-kpis" data-widget="kpis">
					${this.kpiCard("opdVisits", __("Appointments Created"), "patient-appointment", "calendar")}
					${this.kpiCard("ipdAdmissions", __("IPD Admissions"), "inpatient-record", "bed")}
					${this.kpiCard("laboratoryVisits", __("Laboratory Visits"), "lab-test", "flask")}
					${this.kpiCard("bills", __("Paid Bill Value"), "sales-invoice", "receipt")}
					${this.kpiCard("outstanding", __("Outstanding Balance"), "sales-invoice", "receipt")}
					${this.kpiCard("overdue", __("Overdue Balance"), "sales-invoice", "receipt")}
				</div>
				<div class="hms-worklists">
					${this.worklist("todayAppointments", __("Today's Appointments"))}
					${this.worklist("todayAdmissions", __("Today's Admissions"))}
					${this.worklist("todayDischarges", __("Today's Discharges"))}
				</div>
				<div class="hms-grid">
					<section class="hms-card hms-chart-card" data-widget="patientFootfall">
						<div class="hms-section-heading"><h2>${__("Patient Footfall")}</h2><span>${__("New patient registrations")}</span></div>
						<div class="hms-chart-wrap"><div class="hms-loading">${__("Loading registrations...")}</div></div>
					</section>
					<section class="hms-card hms-bed-card" data-widget="bedOccupancy">
						<div class="hms-section-heading"><h2>${__("Bed Occupancy")}</h2><span>${__("Live status")}</span></div>
						<div class="hms-bed-content"><div class="hms-loading">${__("Loading beds...")}</div></div>
					</section>
				</div>
				<div class="hms-admin-bottom-grid">
					<section class="hms-card hms-attention" data-widget="attention">
						<div class="hms-section-heading"><h2>${__("Needs Your Attention")}</h2><span>${__("Open operational items in the selected range")}</span></div>
						<div class="hms-alerts"><div class="hms-loading">${__("Loading operational alerts...")}</div></div>
					</section>
					<section class="hms-card hms-quick-actions" data-widget="quickActions">
						<div class="hms-section-heading"><h2>${__("Quick Actions")}</h2><span>${__("Common admin tasks")}</span></div>
						<div class="hms-actions">
							${this.actionLink("hr-setup", __("HRMS"), "users", __("Manage employee records"))}
							${this.actionLink("patient", __("Patients"), "patient", __("View patient records"))}
							${this.actionLink("user", __("Add Users"), "user", __("Manage user access"))}
							${frappe.model.can_create("Patient Appointment") ? this.createAction("Patient Appointment", __("New appointment"), "calendar") : ""}
							${frappe.model.can_create("Patient") ? this.createAction("Patient", __("Register patient"), "patient") : ""}
							${this.actionLink("sales-invoice", __("Invoices"), "receipt", __("Review billing records"))}
						</div>
					</section>
				</div>
			</div>
		`);
		this.setGreeting();
	}

	mountGlobalSearch() {
		const $search = $(`
			<button type="button" class="hms-search-wrap hms-header-search qdh-global-search" aria-label="${__("Open global search")}">
				${this.icon("search")}
				<span class="hms-search-placeholder">${__("Search or type a command")}</span>
				<kbd class="qdh-search-shortcut">Ctrl+K</kbd>
			</button>
		`);
		this.page.page_head.find(".page-head-content").addClass("hms-dashboard-header qdh-dashboard-header");
		this.page.page_head.find(".page-title").after($search);
		const fullName = this.fullName();
		const avatar = frappe.avatar(frappe.session?.user, "avatar-medium", fullName);
		const $userMenu = $(`
			<div class="dropdown hms-user-dropdown">
				<button type="button" class="hms-user-trigger dropdown-toggle" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" title="${frappe.utils.escape_html(fullName)}" aria-label="${__("User menu")}: ${frappe.utils.escape_html(fullName)}">${avatar}</button>
				<div class="dropdown-menu dropdown-menu-right">
					<button type="button" class="dropdown-item hms-user-menu-item" data-user-menu-action="settings">${frappe.utils.icon("settings", "sm")}<span>${__("Settings")}</span></button>
					<button type="button" class="dropdown-item hms-user-menu-item" data-user-menu-action="reload">${frappe.utils.icon("rotate-ccw", "sm")}<span>${__("Reload")}</span></button>
					<button type="button" class="dropdown-item hms-user-menu-item qdh-translator-control qdh-translator-mobile-item" data-user-menu-action="translator" ${window.__QDH_TRANSLATOR_ENABLED__ === true ? "" : "hidden"}>${frappe.utils.icon("globe", "sm")}<span class="qdh-translator-label">${__("Language")}</span></button>
					<div class="dropdown-divider"></div>
					<button type="button" class="dropdown-item hms-user-menu-item" data-user-menu-action="logout">${frappe.utils.icon("log-out", "sm")}<span>${__("Logout")}</span></button>
				</div>
			</div>
		`);
		const $translatorButton = $(`
			<button type="button" class="qdh-translator-control qdh-translator-button" aria-label="${__("Language")}" title="${__("Language")}" aria-haspopup="dialog" ${window.__QDH_TRANSLATOR_ENABLED__ === true ? "" : "hidden"}>
				<span class="qdh-translator-label">${__("Language")}</span>${frappe.utils.icon("chevron-down", "sm")}
			</button>
		`);
		const $themeToggle = $(`
			<button type="button" class="qdh-theme-toggle" aria-pressed="${document.documentElement.getAttribute("data-theme") === "dark" || document.documentElement.getAttribute("data-theme-mode") === "dark"}" aria-label="${document.documentElement.getAttribute("data-theme") === "dark" || document.documentElement.getAttribute("data-theme-mode") === "dark" ? __("Switch to light mode") : __("Switch to dark mode")}">
				<span class="qdh-theme-thumb" aria-hidden="true">
					<svg class="qdh-theme-icon qdh-theme-icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="5"></circle><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"></path></svg>
					<svg class="qdh-theme-icon qdh-theme-icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
				</span>
			</button>
		`);
		this.page.page_head.find(".standard-items-section").append($translatorButton, $themeToggle, $userMenu);
		$userMenu.find(".dropdown-toggle").dropdown();
		$userMenu.on("click", "[data-user-menu-action]", (event) => {
			const action = event.currentTarget.dataset.userMenuAction;
			if (action === "settings") {
				frappe.require("user_settings_dialog.bundle.js")
					.then(() => frappe.ui.show_user_settings("profile"))
					.catch((error) => {
						console.error("Healthcare Admin Dashboard: failed to load user settings.", error);
						frappe.ui.toast({ message: __("Could not open Settings. Please refresh the page."), type: "error" });
					});
			} else if (action === "reload") {
				frappe.ui.toolbar.clear_cache();
			} else if (action === "logout") {
				frappe.app.logout();
			}
		});
	}

	kpiCard(key, label, route, icon) {
		return `<a class="hms-card hms-kpi" href="/desk/${route}" data-route="${route}">
			<div class="hms-kpi-copy"><div class="hms-kpi-label">${label}</div><div class="hms-kpi-value" data-kpi="${key}">—</div><div class="hms-kpi-note" data-kpi-note="${key}">${__("Selected date range")}</div></div>
			<span class="hms-kpi-side"><span class="hms-kpi-icon">${this.icon(icon)}</span><span class="hms-kpi-trend" data-kpi-trend="${key}" hidden></span></span>
		</a>`;
	}

	worklist(key, title) {
		return `<section class="hms-card hms-worklist" data-widget="${key}"><h2>${title}</h2><div class="hms-worklist-items" data-worklist="${key}"><div class="hms-loading">${__("Loading...")}</div></div></section>`;
	}

	createAction(doctype, label, icon) {
		if (!frappe.model.can_create(doctype)) return "";
		return `<button type="button" class="hms-action hms-create-action" data-create-doctype="${doctype}">
			<span class="hms-action-mark">${this.icon(icon)}</span><span class="hms-action-copy"><strong>${label}</strong><small>${__("Create a new record")}</small></span>
		</button>`;
	}

	actionLink(route, label, icon, description) {
		return `<a class="hms-action" href="/desk/${route}" data-route="${route}">
			<span class="hms-action-mark">${this.icon(icon)}</span>
			<span class="hms-action-copy"><strong>${label}</strong><small>${description}</small></span>
			<span class="hms-action-cta">${__("Open")}</span>
		</a>`;
	}

	icon(name) {
		const paths = {
			search: '<circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path>',
			calendar: '<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M16 3v4M8 3v4M3 10h18"></path>',
			bed: '<path d="M3 7v14M3 17h18v4M3 12h18v5M7 12V8h5a3 3 0 0 1 3 3v1"></path><path d="M15 12V9h3a3 3 0 0 1 3 3"></path>',
			flask: '<path d="M9 3h6M10 3v7L4 20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1l-6-10V3"></path><path d="M7 16h10"></path>',
			receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2z"></path><path d="M8 8h8M8 12h8M8 16h4"></path>',
			users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="10" cy="7" r="4"></circle><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"></path>',
			patient: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0M12 14v5M9.5 16.5h5"></path>',
			user: '<circle cx="12" cy="8" r="4"></circle><path d="M5 21a7 7 0 0 1 14 0M19 8v6M16 11h6"></path>',
		};
		return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.patient}</svg>`;
	}

	setGreeting() {
		const hour = new Date().getHours();
		const greeting = hour < 12 ? __("Good Morning") : hour < 18 ? __("Good Afternoon") : __("Good Evening");
		const firstName = frappe.boot?.user?.first_name || __("there");
		this.page.main.find(".hms-greeting-title").text(`${greeting}, ${firstName}!`);
	}

	fullName() {
		const user = frappe.boot?.user || {};
		return [user.first_name, user.last_name].filter(Boolean).join(" ") || frappe.session?.user_fullname || __("User");
	}

	setUser() {
		const info = frappe.user_info?.(frappe.session?.user) || {};
		const $avatar = this.page.main.find(".hms-user-avatar");
		this.page.main.find(".hms-user-name").text(this.fullName());
		if (info.image) {
			$avatar.html(`<img src="${frappe.utils.escape_html(info.image)}" alt="">`);
		} else {
			$avatar.text(frappe.get_abbr(this.fullName()));
		}
	}

	setDefaultDates() {
		const today = this.today();
		this.setDates(today, today);
		this.page.main.find('[data-preset="Today"]').addClass("active");
	}

	today() {
		const date = new Date();
		return this.toIsoDate(date);
	}

	toIsoDate(date) {
		return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
	}

	setDates(start, end) {
		this.startDate = start;
		this.endDate = end;
		this.page.main.find(".hms-start-date").val(start);
		this.page.main.find(".hms-end-date").val(end);
		this.page.main.find(".hms-preset").removeClass("active");
	}

	bindEvents() {
		const $main = this.page.main;
		const $head = this.page.page_head;
		$main.on("click", ".hms-apply", () => this.applyDates());
		$main.on("click", ".hms-reset", () => {
			this.setDefaultDates();
			this.loadDashboard();
		});
		$main.on("click", ".hms-preset", (event) => this.applyPreset(event.currentTarget.dataset.preset));
		$main.on("click", ".hms-customize", () => this.openWidgetCustomization());
		$main.on("click", ".hms-create-action", (event) => {
			const doctype = event.currentTarget.dataset.createDoctype;
			if (doctype && frappe.model.can_create(doctype)) frappe.new_doc(doctype);
		});
		$main.on("click", ".hms-notifications", () => frappe.set_route("List", "Notification Log"));
		$head.on("click", ".hms-header-search", () => {
			const awesomeBar = frappe.app?.awesome_bar;
			if (awesomeBar?.open) {
				awesomeBar.open();
				return;
			}

			let searchDialog = frappe.searchdialog?.search;
			if (!searchDialog && frappe.search?.SearchDialog) {
				searchDialog = new frappe.search.SearchDialog();
				frappe.provide("frappe.searchdialog");
				frappe.searchdialog.search = searchDialog;
			}
			if (searchDialog?.init_search) {
				searchDialog.init_search("", "global_search");
				return;
			}
			this.showStatus(__("Frappe global search is not available."));
		});
	}

	openWidgetCustomization() {
		const widgets = [
			["kpis", __("Key metrics")],
			["todayAppointments", __("Today's appointments")],
			["todayAdmissions", __("Today's admissions")],
			["todayDischarges", __("Today's discharges")],
			["patientFootfall", __("Patient registration trend")],
			["bedOccupancy", __("Live bed board")],
			["attention", __("Needs your attention")],
			["quickActions", __("Quick actions")],
		];
		const storageKey = `hms-admin-widgets-${frappe.session.user}`;
		const hidden = new Set((localStorage.getItem(storageKey) || "").split(",").filter(Boolean));
		const dialog = new frappe.ui.Dialog({
			title: __("Customize dashboard"),
			fields: widgets.map(([name, label]) => ({
				fieldtype: "Check",
				fieldname: name,
				label,
				default: !hidden.has(name),
			})),
			primary_action_label: __("Save"),
			primary_action: (values) => {
				const hiddenWidgets = widgets.map(([name]) => name).filter((name) => !values[name]);
				localStorage.setItem(storageKey, hiddenWidgets.join(","));
				this.applyWidgetVisibility(hiddenWidgets);
				dialog.hide();
			},
		});
		dialog.$wrapper.addClass("hms-widget-customization-dialog");
		dialog.show();
	}

	applyWidgetVisibility(hiddenWidgets) {
		this.page.main.find("[data-widget]").each((_, element) => {
			$(element).prop("hidden", hiddenWidgets.includes(element.dataset.widget));
		});
	}

	applyDates() {
		const start = this.page.main.find(".hms-start-date").val();
		const end = this.page.main.find(".hms-end-date").val();
		if (!start || !end || start > end) {
			this.showStatus(__("Enter a valid date range with Start Date on or before End Date."));
			return;
		}
		this.setDates(start, end);
		this.loadDashboard();
	}

	applyPreset(preset) {
		const today = new Date();
		const todayString = this.toIsoDate(today);
		let start = todayString;
		let end = todayString;
		if (preset === "Yesterday") {
			const yesterday = new Date(today);
			yesterday.setDate(yesterday.getDate() - 1);
			start = end = this.toIsoDate(yesterday);
		} else if (preset === "This Week") {
			const mondayOffset = (today.getDay() + 6) % 7;
			const monday = new Date(today);
			monday.setDate(today.getDate() - mondayOffset);
			start = this.toIsoDate(monday);
		} else if (preset === "This Month") {
			start = `${todayString.slice(0, 7)}-01`;
		}
		this.setDates(start, end);
		this.page.main.find(`[data-preset="${preset}"]`).addClass("active");
		this.loadDashboard();
	}

	async loadDashboard() {
		this.showStatus("");
		this.clearFootfallChart();
		this.page.main.find(".hms-range").text(`${this.startDate} – ${this.endDate}`);
		this.page.main.find(".hms-kpi-value").text("…");
		this.page.main.find(".hms-kpi-trend").empty().prop("hidden", true);
		this.page.main.find(".hms-chart-wrap").html(`<div class="hms-loading">${__("Loading registrations...")}</div>`);
		this.page.main.find(".hms-bed-content").html(`<div class="hms-loading">${__("Loading beds...")}</div>`);
		this.page.main.find(".hms-alerts").html(`<div class="hms-loading">${__("Loading operational alerts...")}</div>`);
		try {
			const data = await frappe.xcall("qdynamics_hms_dashboards.api.healthcare_admin_dashboard.get_dashboard", {
				start_date: this.startDate,
				end_date: this.endDate,
			});
			this.renderDashboard(data);
		} catch (error) {
			this.showStatus(error?.message || __("Unable to load dashboard data."));
			this.page.main.find(".hms-kpi-value").text("—");
			this.page.main.find(".hms-chart-wrap,.hms-bed-content,.hms-alerts").html(`<div class="hms-error">${__("Dashboard data could not be loaded. Check access and try again.")}</div>`);
		}
	}

	renderDashboard(data) {
		const { kpis } = data;
		const trendKeys = {
			opdVisits: "appointments",
			ipdAdmissions: "admissions",
			laboratoryVisits: "laboratory",
			bills: "billing",
			outstanding: "outstanding",
			overdue: "overdue",
		};
		for (const [key, metric] of Object.entries(kpis)) {
			const displayValue = key === "bills"
				|| key === "outstanding"
				|| key === "overdue"
				? format_currency(Number(metric.value) || 0)
				: (Number(metric.value) || 0).toLocaleString();
			this.page.main.find(`[data-kpi="${key}"]`).text(metric.restricted ? "—" : displayValue);
			const note = key === "opdVisits"
				? __("Created during selected date range")
				: key === "bills"
					? __("Paid amount in selected date range")
					: key === "outstanding"
						? __("Balance on invoices posted in selected date range")
						: key === "overdue"
							? __("Overdue balance on invoices posted in selected date range")
					: __("Selected date range");
			const trend = data.trends?.[trendKeys[key]];
			const trendNote = trend
				? trend.restricted
						? __("Period comparison unavailable")
						: trend.changePercent === null
							? trend.current > 0
								? __("New activity vs previous period")
								: __("No activity in either period")
							: `${trend.changePercent > 0 ? "+" : ""}${trend.changePercent}% ${__("vs previous period")}`
				: note;
			this.page.main.find(`[data-kpi-note="${key}"]`).text(
				metric.restricted ? __("Read permission required") : trendNote
			);
			this.renderKpiTrend(key, metric, trend);
		}
		this.renderWorklists(data.operations || {});
		this.renderFootfall(data.patientFootfall);
		this.renderBeds(data.bedOccupancy);
		this.renderAttention(data.attention, data.bedOccupancy);
	}

	renderKpiTrend(key, metric, trend) {
		const $trend = this.page.main.find(`[data-kpi-trend="${key}"]`).empty();
		const series = trend?.series || [];
		if (metric.restricted || trend?.restricted || !series.length) {
			$trend.prop("hidden", true);
			return;
		}

		const values = series.map((point) => Number(point.value) || 0);
		const low = Math.min(...values);
		const high = Math.max(...values);
		const yFor = (value) => high === low ? 16 : 26 - ((value - low) / (high - low)) * 20;
		const coordinates = values.map((value, index) => ({
			x: series.length === 1 ? 42 : 4 + (index * 76) / (series.length - 1),
			y: yFor(value),
		}));
		const linePath = coordinates.map(({ x, y }, index) => `${index ? "L" : "M"}${x} ${y}`).join(" ");
		const lastCoordinate = coordinates[coordinates.length - 1];
		const lastValue = values[values.length - 1];
		const areaPath = `${linePath} L${lastCoordinate.x} 30 L${coordinates[0].x} 30 Z`;
		const direction = lastValue > values[0] ? "rising" : lastValue < values[0] ? "falling" : "steady";
		const gradientId = `hms-kpi-gradient-${key}`;
		const title = series.map(({ startDate, endDate, value }) =>
			`${startDate === endDate ? startDate : `${startDate} – ${endDate}`}: ${(Number(value) || 0).toLocaleString()}`
		).join(" · ");
		$trend
			.removeClass("rising falling steady")
			.addClass(direction)
			.attr("title", title)
			.attr("aria-label", title)
			.prop("hidden", false)
			.html(`<svg viewBox="0 0 84 32" role="img" aria-hidden="true">
				<defs><linearGradient id="${gradientId}" x1="0" x2="1"><stop offset="0%" stop-color="#453D89"></stop><stop offset="100%" stop-color="#C8499A"></stop></linearGradient></defs>
				<path d="${areaPath}" fill="url(#${gradientId})" opacity=".10"></path>
				<path d="${linePath}" fill="none" stroke="url(#${gradientId})" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>
				<circle cx="${lastCoordinate.x}" cy="${lastCoordinate.y}" r="2.5" fill="#C8499A"></circle>
			</svg>`);
	}

	renderWorklists(operations) {
		const worklists = [
			["todayAppointments", "Patient Appointment", __("Open to check in"), (record) =>
				`${record.appointment_time || ""} · ${record.status || ""}`],
			["todayAdmissions", "Inpatient Record", __("Open patient record"), (record) =>
				`${record.medical_department || ""} · ${record.status || ""}`],
			["todayDischarges", "Inpatient Record", __("Open to complete discharge"), (record) =>
				`${record.medical_department || ""} · ${record.status || ""}`],
		];
		for (const [key, doctype, action, getDetail] of worklists) {
			const $items = this.page.main.find(`[data-worklist="${key}"]`).empty();
			const operation = operations[key];
			if (operation?.items === null) {
				$items.html(`<div class="hms-chart-empty">${__("Read permission required.")}</div>`);
				continue;
			}
			if (!operation?.items?.length) {
				$items.html(`<div class="hms-chart-empty">${__("No records for today.")}</div>`);
				continue;
			}
			for (const record of operation.items) {
				const patient = frappe.utils.escape_html(record.patient_name || record.patient || record.name);
				const detail = frappe.utils.escape_html(getDetail(record).replace(/^ · | · $/g, ""));
				const route = doctype.toLowerCase().replace(/ /g, "-");
				$items.append(`<a class="hms-worklist-item" href="/desk/${route}/${encodeURIComponent(record.name)}">
					<span><strong>${patient}</strong><small>${detail}</small></span><b>${action}</b>
				</a>`);
			}
		}
	}

	renderFootfall(footfall) {
		const $chart = this.page.main.find(".hms-chart-wrap");
		this.clearFootfallChart();
		if (footfall.restricted) {
			$chart.html(`<div class="hms-chart-empty">${__("Patient read permission required.")}</div>`);
			return;
		}
		if (!footfall.points.length) {
			$chart.html(`<div class="hms-chart-empty">${__("No patient registrations in this date range.")}</div>`);
			return;
		}
		const values = footfall.points.map((point) => Number(point.count));
		const maxValue = Math.max(0, ...values);
		const yMax = Math.max(6, Math.ceil(maxValue / 6) * 6);
		const renderToken = this.footfallRenderToken;
		$chart.html('<div class="hms-footfall-apex-chart"></div>');
		const chartElement = $chart.find(".hms-footfall-apex-chart")[0];
		loadApexCharts()
			.then((ApexCharts) => {
				if (renderToken !== this.footfallRenderToken || !chartElement.isConnected) return;
				this.footfallChart = new ApexCharts(chartElement, {
					chart: {
						type: "line",
						height: 320,
						toolbar: { show: false },
						zoom: { enabled: false },
						animations: { enabled: false },
						fontFamily: "inherit",
						foreColor: "#898697",
					},
					series: [{ name: __("Patient registrations"), data: values }],
					colors: ["#67539c"],
					dataLabels: { enabled: false },
					stroke: { curve: "straight", width: 2.5 },
					markers: {
						size: 4,
						colors: ["#c8499a"],
						strokeColors: "#fff",
						strokeWidth: 2,
						hover: { size: 6 },
					},
					grid: { borderColor: "#eeedf3", strokeDashArray: 3 },
					xaxis: {
						categories: footfall.points.map((point) => this.formatChartDate(point.date)),
						labels: {
							style: { colors: "#898697", fontSize: "10px" },
							hideOverlappingLabels: true,
						},
						axisBorder: { show: true, color: "#cfcbd9" },
						axisTicks: { show: true, color: "#cfcbd9" },
					},
					yaxis: {
						min: 0,
						max: yMax,
						tickAmount: 6,
						labels: {
							style: { colors: "#898697", fontSize: "10px" },
							formatter: (value) => Math.round(value).toLocaleString(),
						},
					},
					tooltip: {
						x: { show: true },
						y: { formatter: (value) => value.toLocaleString() },
					},
				});
				return this.footfallChart.render();
			})
			.catch((error) => {
				if (renderToken !== this.footfallRenderToken || !chartElement.isConnected) return;
				this.footfallChart?.destroy();
				this.footfallChart = null;
				console.error("Patient Footfall chart failed to render.", error);
				$chart.html(`<div class="hms-error">${__("Patient Footfall chart could not be loaded. Check your connection and try again.")}</div>`);
			});
	}

	clearFootfallChart() {
		this.footfallRenderToken += 1;
		this.footfallChart?.destroy();
		this.footfallChart = null;
	}

	formatChartDate(value) {
		const date = new Date(`${value}T00:00:00`);
		return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
	}

	renderBeds(beds) {
		const $content = this.page.main.find(".hms-bed-content");
		if (beds.restricted) {
			$content.html(`<div class="hms-chart-empty">${__("Healthcare Service Unit read permission required.")}</div>`);
			return;
		}
		$content.html(`<div class="hms-bed-numbers">
			<div class="hms-bed-number"><strong>${beds.total.toLocaleString()}</strong><small>${__("Total beds")}</small></div>
			<div class="hms-bed-number"><strong>${beds.occupied.toLocaleString()}</strong><small>${__("Occupied")}</small></div>
			<div class="hms-bed-number"><strong>${beds.availableBeds.toLocaleString()}</strong><small>${__("Available")}</small></div>
		</div>
		<div class="hms-meter"><div class="hms-meter-fill" style="width:${Math.min(100, beds.occupancyPercent)}%"></div></div>
		<p class="hms-bed-caption">${beds.occupancyPercent}% ${__("occupancy")} · ${__("Live status, not date-filtered")}</p>
		${beds.beds === null ? `<div class="hms-chart-empty">${__("Inpatient Record read permission required for patient drill-through.")}</div>` : `<div class="hms-bed-board">${(beds.beds || []).map((bed) => {
			const unit = frappe.utils.escape_html(bed.healthcare_service_unit_name || bed.name);
			const ward = frappe.utils.escape_html(
				bed.service_unit_type || bed.parent_healthcare_service_unit || __("Unassigned ward")
			);
			const status = frappe.utils.escape_html(bed.occupancy_status || __("Unknown"));
			const route = bed.inpatient_record ? "inpatient-record" : "healthcare-service-unit";
			const record = bed.inpatient_record || bed.name;
			return `<a class="hms-bed-row" href="/desk/${route}/${encodeURIComponent(record)}"><span>${ward} · ${unit}</span><small>${status}</small></a>`;
		}).join("")}</div>`}`);
	}

	renderAttention(attention, beds) {
		const alerts = [];
		if (attention.pendingLabTests === null) {
			alerts.push(this.alertHtml("warning", __("Laboratory work"), __("Lab Test read permission required."), "lab-test"));
		} else if (attention.pendingLabTests.length) {
			for (const test of attention.pendingLabTests) {
				const name = test.lab_test_name || test.patient_name || test.name;
				const overdue = test.overdue_days ? __(" · Overdue {0} days", [test.overdue_days]) : "";
				const assigned = test.practitioner_name ? __(" · Assigned to {0}", [test.practitioner_name]) : "";
				alerts.push(this.alertHtml("warning", __("Pending laboratory work · {0}", [test.priority]), `${name} · ${test.status}${overdue}${assigned}`, "lab-test", test.name));
			}
		}
		if (attention.overdueBills === null) {
			alerts.push(this.alertHtml("warning", __("Overdue invoices"), __("Sales Invoice read permission required."), "sales-invoice"));
		} else if (attention.overdueBills.length) {
			for (const invoice of attention.overdueBills) {
				const customer = invoice.customer_name || invoice.name;
				alerts.push(this.alertHtml("warning", __("Overdue bill"), `${customer} · ${frappe.format(invoice.outstanding_amount, { fieldtype: "Currency" })}`, "sales-invoice", invoice.name));
			}
		}
		if (beds.restricted) {
			alerts.push(this.alertHtml("warning", __("Bed availability"), __("Healthcare Service Unit read permission required."), "healthcare-service-unit"));
		} else if (!beds.total) {
			alerts.push(this.alertHtml("warning", __("Bed availability"), __("No inpatient beds are configured."), "healthcare-service-unit"));
		} else if (!beds.availableBeds) {
			alerts.push(this.alertHtml("warning", __("Bed availability"), __("No inpatient beds are currently available."), "healthcare-service-unit"));
		} else if (beds.occupancyPercent >= 85) {
			alerts.push(this.alertHtml("warning", __("Limited bed availability"), `${beds.availableBeds} ${__("beds available")} · ${beds.occupancyPercent}% ${__("occupied")}`, "healthcare-service-unit"));
		} else {
			alerts.push(this.alertHtml("success", __("Bed availability"), `${beds.availableBeds} ${__("beds available")}`, "healthcare-service-unit"));
		}
		if (!alerts.length) {
			this.page.main.find(".hms-alerts").html(`<div class="hms-chart-empty">${__("No pending laboratory work or overdue invoices in this date range.")}</div>`);
		} else {
			this.page.main.find(".hms-alerts").html(alerts.join(""));
		}
	}

	alertHtml(type, title, detail, route, record = "") {
		const safeTitle = frappe.utils.escape_html(title);
		const safeDetail = frappe.utils.escape_html(detail);
		const safeRecord = frappe.utils.escape_html(record);
		const link = record ? `<a href="/desk/${route}/${encodeURIComponent(record)}" data-record="${safeRecord}" data-doctype="${route}">${__("Open")}</a>` : `<a href="/desk/${route}" data-route="${route}">${__("View")}</a>`;
		return `<div class="hms-alert ${type}"><span class="hms-alert-mark">${this.icon(type === "success" ? "patient" : "bell")}</span><div class="hms-alert-copy"><strong>${safeTitle}</strong><small>${safeDetail}</small></div>${link}</div>`;
	}

	showStatus(message) {
		this.page.main.find(".hms-dashboard-status").text(message).prop("hidden", !message);
	}
}
