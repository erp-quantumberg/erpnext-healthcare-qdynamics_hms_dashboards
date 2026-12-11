frappe.pages["laboratory-dashboard"].on_page_load = function (wrapper) {
	new LaboratoryDashboard(wrapper);
};

class LaboratoryDashboard {
	constructor(wrapper) {
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: __("Laboratory Dashboard"),
			single_column: true,
		});
		this.startDate = null;
		this.endDate = null;
		this.requestToken = 0;
		this.addStyles();
		this.renderShell();
		this.mountHeader();
		this.setDefaultDates();
		this.bindEvents();
		this.loadDashboard();
	}

	addStyles() {
		if (document.getElementById("laboratory-dashboard-styles")) return;
		const style = document.createElement("style");
		style.id = "laboratory-dashboard-styles";
		style.textContent = `
			.laboratory-dashboard { --lab-ink:#26243a; --lab-muted:#77758a; --lab-line:#ecebf2; --lab-chart-completed:#453d89; --lab-chart-pending:#c8499a; --lab-chart-other:#b9b3c5; color:var(--lab-ink); padding:22px 26px 36px; background:#f7f7fb; min-height:calc(100vh - 120px); }
			.laboratory-dashboard * { box-sizing:border-box; }
			.page-head .lab-page-header { display:grid; grid-template-columns:minmax(15px,1fr) minmax(0,min(460px,calc(100% - 30px))) minmax(15px,1fr); gap:14px; padding-block:0!important; align-items:center; }
			.lab-page-header .page-title .title-area { display:none; }
			.lab-global-search { display:flex; align-items:center; grid-column:2; justify-self:center; width:100%; min-width:0; max-width:460px; height:38px; gap:9px; padding:0 13px; border:1px solid #ecebf2; border-radius:12px; background:#fff; color:#8d8a9c; cursor:pointer; font:inherit; text-align:left; }
			.lab-global-search svg { flex:none; }
			.lab-search-placeholder { flex:1; font-size:13px; }
			.lab-page-header .standard-items-section { grid-column:3; justify-self:end; }
			.lab-user-trigger { display:grid; place-items:center; width:40px; height:40px; margin-left:8px; padding:0; border:0; border-radius:50%; background:transparent; cursor:pointer; }
			.lab-user-trigger.dropdown-toggle::after { display:none; }
			.lab-user-dropdown .dropdown-menu { width:160px; min-width:160px; }
			.lab-user-dropdown .dropdown-menu .lab-user-menu-item { display:grid!important; grid-template-columns:16px minmax(0,1fr); align-items:center; justify-content:start!important; gap:8px; text-align:left!important; }
			.lab-greeting { display:flex; align-items:flex-end; justify-content:space-between; gap:20px; margin-bottom:21px; }
			.lab-greeting h1 { margin:0 0 7px; font-size:25px; letter-spacing:-.8px; font-weight:750; }
			.lab-greeting p { margin:0; color:var(--lab-muted); font-size:13px; }
			.lab-range { color:#716e81; font-size:12px; font-weight:650; white-space:nowrap; }
			.lab-card { min-width:0; border:1px solid #eeedf3; border-radius:15px; background:#fff; box-shadow:0 3px 14px #27233d08; }
			.lab-filter-card { margin-bottom:22px; padding:15px 17px; }
			.lab-filter-row { display:flex; align-items:center; flex-wrap:wrap; gap:10px; }
			.lab-filter-row label { display:grid; gap:5px; color:#77758a; font-size:11px; font-weight:650; }
			.lab-filter-row input { height:36px; min-width:145px; padding:0 9px; border:1px solid var(--lab-line); border-radius:8px; color:var(--lab-ink); font-size:12px; }
			.lab-filter-row>.lab-filter-button { transform:translateY(7px); }
			.lab-filter-button { height:36px; padding:0 14px; border:1px solid var(--lab-line); border-radius:8px; color:#56536b; background:#fff; font-size:12px; font-weight:650; cursor:pointer; }
			.lab-filter-apply { border-color:transparent; color:#fff; background:linear-gradient(105deg,#453D89,#C8499A); }
			.lab-presets { display:flex; flex-wrap:wrap; gap:6px; margin-left:auto; transform:translateY(7px); }
			.lab-preset { height:30px; padding:0 10px; border:1px solid transparent; border-radius:7px; color:#77758a; background:#f7f6fa; font-size:11px; cursor:pointer; }
			.lab-preset:hover,.lab-preset.active { border-color:#ddd7f0; color:#51448f; background:#f2effa; }
			.lab-kpis { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:15px; margin-bottom:18px; }
			.lab-kpi { --lab-shadow:rgba(69,61,137,.12); display:flex; align-items:flex-start; justify-content:space-between; height:118px; min-height:118px; padding:18px; border:1px solid transparent; background:linear-gradient(#fff,#fff) padding-box,linear-gradient(105deg,rgba(69,61,137,.42),rgba(200,73,154,.26)) border-box; box-shadow:0 5px 16px var(--lab-shadow); color:inherit; text-decoration:none!important; transition:transform .16s,box-shadow .16s; }
			.lab-kpi:nth-child(even) { --lab-shadow:rgba(200,73,154,.12); background:linear-gradient(#fff,#fff) padding-box,linear-gradient(105deg,rgba(200,73,154,.26),rgba(69,61,137,.42)) border-box; }
			.lab-kpi:hover { transform:translateY(-2px); box-shadow:0 9px 22px var(--lab-shadow); }
			.lab-kpi-copy { min-width:0; }
			.lab-kpi-label { margin-bottom:15px; color:var(--lab-muted); font-size:12px; font-weight:600; }
			.lab-kpi-value { font-size:27px; line-height:1; letter-spacing:-.8px; font-weight:750; }
			.lab-kpi-note { margin-top:8px; color:#9290a0; font-size:10px; }
			.lab-kpi-icon { display:grid; place-items:center; width:39px; height:39px; border-radius:12px; color:#594e98; background:#f1effa; }
			.lab-kpi:nth-child(2) .lab-kpi-icon { color:#ba4f8e; background:#fbf0f6; }
			.lab-kpi:nth-child(3) .lab-kpi-icon { color:#3e9a8b; background:#edf8f5; }
			.lab-kpi:nth-child(4) .lab-kpi-icon { color:#d28742; background:#fff5e9; }
			.lab-status-message { margin:0 0 14px; color:#bd547a; font-size:12px; }
			.lab-panels { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; align-items:stretch; }
			.lab-panel { display:flex; flex-direction:column; height:330px; min-height:0; overflow:hidden; padding:19px; }
			.lab-panel-heading { display:flex; flex:0 0 auto; align-items:center; justify-content:space-between; gap:10px; margin-bottom:15px; }
			.lab-panel-heading h2 { margin:0; font-size:14px; font-weight:730; }
			.lab-panel-heading span { color:#8a8799; font-size:11px; font-weight:650; }
			.lab-list,.lab-status-list,.lab-quick-actions { flex:1; min-height:0; overflow-y:auto; overscroll-behavior:contain; scrollbar-color:#c9c4d4 transparent; scrollbar-width:thin; }
			.lab-list::-webkit-scrollbar,.lab-status-list::-webkit-scrollbar,.lab-quick-actions::-webkit-scrollbar { width:6px; }
			.lab-list::-webkit-scrollbar-thumb,.lab-status-list::-webkit-scrollbar-thumb,.lab-quick-actions::-webkit-scrollbar-thumb { border-radius:6px; background:#c9c4d4; }
			.lab-list { display:grid; grid-auto-rows:min-content; gap:8px; align-content:start; padding-right:4px; }
			.lab-row { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:8px 12px; min-height:62px; padding:10px 12px; border:1px solid #f0eef4; border-radius:10px; background:#fff; color:inherit; text-align:left; cursor:pointer; }
			.lab-row:hover { border-color:#d9d2ec; background:#fcfbfe; }
			.lab-row-copy { min-width:0; }
			.lab-row-copy strong { display:block; overflow:hidden; font-size:12px; text-overflow:ellipsis; white-space:nowrap; }
			.lab-row-copy small { display:block; margin-top:4px; overflow:hidden; color:#858294; font-size:10px; text-overflow:ellipsis; white-space:nowrap; }
			.lab-status { justify-self:end; padding:5px 9px; border-radius:999px; color:#695b9d; background:#f2effa; font-size:10px; font-weight:650; white-space:nowrap; }
			.lab-status.completed,.lab-status.approved,.lab-status.collected { color:#348b74; background:#edf8f4; }
			.lab-status.overdue,.lab-status.rejected,.lab-status.cancelled { color:#bd547a; background:#fcf0f5; }
			.lab-status.due-today,.lab-status.partly-collected { color:#a16c2e; background:#fff5e9; }
			.lab-status.pending,.lab-status.draft { color:#695b9d; background:#f2effa; }
			.lab-empty,.lab-loading { display:grid; place-items:center; min-height:130px; color:#8a8799; font-size:12px; text-align:center; }
			.lab-status-list { display:flex; align-items:center; justify-content:center; padding:4px; }
			.lab-status-chart { display:grid; grid-template-columns:minmax(120px,1fr) minmax(0,1.2fr); align-items:center; gap:16px; width:100%; min-height:100%; }
			.lab-status-pie { width:min(100%,160px); aspect-ratio:1; place-self:center; border-radius:50%; background:conic-gradient(var(--lab-chart-completed) 0% 33%,var(--lab-chart-pending) 33% 66%,var(--lab-chart-other) 66% 100%); }
			.lab-status-pie.empty { background:#f0eff4; }
			.lab-status-legend { display:grid; gap:13px; }
			.lab-status-legend-item { display:grid; grid-template-columns:10px minmax(0,1fr) auto; align-items:center; gap:8px; font-size:11px; }
			.lab-status-swatch { width:9px; height:9px; border-radius:50%; }
			.lab-status-swatch.completed { background:var(--lab-chart-completed); }
			.lab-status-swatch.pending { background:var(--lab-chart-pending); }
			.lab-status-swatch.other { background:var(--lab-chart-other); }
			.lab-status-legend-item strong { font-size:12px; }
			.lab-status-total { display:flex; justify-content:space-between; gap:8px; padding-top:9px; border-top:1px solid #eeedf3; color:#77758a; font-size:10px; }
			.lab-status-total strong { color:var(--lab-ink); font-size:11px; }
			.lab-quick-actions { display:grid; gap:9px; align-content:start; padding:2px 4px 2px 0; }
			.lab-action { display:flex; align-items:center; width:100%; min-height:52px; gap:10px; padding:9px 11px; border:1px solid transparent; border-radius:10px; color:#51448f; background:linear-gradient(105deg,rgba(69,61,137,.09),rgba(200,73,154,.10)) padding-box,linear-gradient(105deg,rgba(69,61,137,.30),rgba(200,73,154,.32)) border-box; box-shadow:0 3px 10px rgba(69,61,137,.08); font:inherit; font-size:11px; font-weight:650; text-align:left; text-decoration:none!important; cursor:pointer; }
			.lab-action:hover { color:#453D89; box-shadow:0 6px 15px rgba(119,70,153,.15); }
			.lab-action svg { flex:none; }
			.lab-action:focus-visible { outline:2px solid #685ba5; outline-offset:2px; }
			@media(max-width:980px) { .lab-kpis { grid-template-columns:repeat(2,minmax(0,1fr)); } .lab-panels { grid-template-columns:1fr; } .lab-presets { margin-left:0; } }
			@media(max-width:700px) {
				.laboratory-dashboard { padding:15px 12px 26px; }
				.page-head .lab-page-header { display:flex!important; gap:4px; }
				.lab-page-header .standard-items-section { display:flex; flex:0 0 auto; align-items:center; flex-wrap:nowrap; gap:0; }
				.lab-page-header .standard-items-section .page-actions { flex:0 0 auto; width:auto; max-width:none; }
				.lab-global-search { flex:1 1 0; width:auto; min-width:0; max-width:none; }
				.lab-search-placeholder { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
				.lab-greeting { align-items:flex-start; flex-direction:column; gap:9px; }
				.lab-greeting h1 { font-size:21px; }
				.lab-filter-row { align-items:stretch; }
				.lab-filter-row label { flex:1 1 calc(50% - 8px); }
				.lab-filter-row input { width:100%; min-width:0; }
				.lab-filter-row>.lab-filter-button { align-self:stretch; flex:1; transform:none; }
				.lab-presets { flex-basis:100%; margin-left:0; transform:none; }
				.lab-kpis { gap:9px; }
				.lab-kpi { height:108px; min-height:108px; padding:13px; }
				.lab-kpi-label { font-size:11px; }
				.lab-kpi-value { font-size:23px; }
				.lab-kpi-icon { width:33px; height:33px; border-radius:50%; }
				.lab-panel { height:300px; padding:15px; }
			}
			@media(max-width:380px) { .lab-kpis { grid-template-columns:1fr; } }
			html[data-theme="dark"] .laboratory-dashboard { --lab-chart-completed:#8f82d5; --lab-chart-pending:#df78b5; --lab-chart-other:#766d84; background:#0f0e14; color:#f8f6fc; }
			html[data-theme="dark"] .lab-card,html[data-theme="dark"] .lab-kpi { background:#17151f!important; border-color:#2d2938!important; box-shadow:0 8px 25px rgba(0,0,0,.35)!important; color:#f8f6fc!important; }
			html[data-theme="dark"] .laboratory-dashboard h1,html[data-theme="dark"] .laboratory-dashboard h2,html[data-theme="dark"] .laboratory-dashboard strong { color:#f8f6fc; }
			html[data-theme="dark"] .lab-greeting p,html[data-theme="dark"] .lab-range,html[data-theme="dark"] .lab-filter-row label,html[data-theme="dark"] .lab-kpi-label,html[data-theme="dark"] .lab-kpi-note,html[data-theme="dark"] .lab-panel-heading span,html[data-theme="dark"] .lab-row-copy small,html[data-theme="dark"] .lab-empty,html[data-theme="dark"] .lab-loading,html[data-theme="dark"] .lab-status-number { color:#b9b3c5; }
			html[data-theme="dark"] .lab-filter-row input { background:#1c1a24; border-color:#2d2938; color:#f8f6fc; color-scheme:dark; }
			html[data-theme="dark"] .lab-filter-button:not(.lab-filter-apply),html[data-theme="dark"] .lab-preset { background:#1b1826; border-color:#2d2938; color:#c9c4d4; }
			html[data-theme="dark"] .lab-preset:hover,html[data-theme="dark"] .lab-preset.active { background:#262233; border-color:#6b5b95; color:#f8f6fc; }
			html[data-theme="dark"] .lab-row { background:#1b1826; border-color:#2d2938; color:#f8f6fc; }
			html[data-theme="dark"] .lab-status-pie.empty { background:#2d2938; }
			html[data-theme="dark"] .lab-status-total { border-color:#2d2938; color:#b9b3c5; }
			html[data-theme="dark"] .lab-status-total strong { color:#f8f6fc; }
			html[data-theme="dark"] .lab-list,html[data-theme="dark"] .lab-status-list,html[data-theme="dark"] .lab-quick-actions { scrollbar-color:#514963 transparent; }
			html[data-theme="dark"] .lab-list::-webkit-scrollbar-thumb,html[data-theme="dark"] .lab-status-list::-webkit-scrollbar-thumb,html[data-theme="dark"] .lab-quick-actions::-webkit-scrollbar-thumb { background:#514963; }
			html[data-theme="dark"] .lab-action { background:linear-gradient(105deg,rgba(69,61,137,.22),rgba(200,73,154,.18)); border-color:#3a3150; color:#e9d5ff; }
		`;
		document.head.appendChild(style);
	}

	renderShell() {
		this.page.main.addClass("laboratory-dashboard-host").html(`
			<div class="laboratory-dashboard">
				<div class="lab-greeting">
					<div><h1 class="lab-greeting-title"></h1><p>${__("Your laboratory workload and follow-up for the selected date range.")}</p></div>
					<div class="lab-range"></div>
				</div>
				<div class="lab-status-message" role="alert" hidden></div>
				<section class="lab-card lab-filter-card" aria-label="${__("Dashboard date filters")}">
					<div class="lab-filter-row">
						<label>${__("Start Date")}<input class="lab-start-date" type="date"></label>
						<label>${__("End Date")}<input class="lab-end-date" type="date"></label>
						<button type="button" class="lab-filter-button lab-filter-apply">${__("Apply Filter")}</button>
						<button type="button" class="lab-filter-button lab-filter-reset">${__("Reset")}</button>
						<div class="lab-presets">
							${["Today", "Yesterday", "This Week", "This Month"].map((preset) => `<button type="button" class="lab-preset" data-preset="${preset}">${__(preset)}</button>`).join("")}
						</div>
					</div>
				</section>
				<section class="lab-kpis" aria-label="${__("Laboratory summary")}">
					${this.kpi("labTests", __("Lab Tests in Range"), "lab-test", "flask", __("All statuses, selected date range"))}
					${this.kpi("pendingResults", __("Pending Results"), "lab-test", "clock", __("Draft tests, all dates"))}
					${this.kpi("completedReports", __("Completed Reports"), "lab-test", "check", __("Completed or approved, selected range"))}
					${this.kpi("samplesCollected", __("Samples Collected"), "sample-collection", "tube", __("Collected or partly collected, selected range"))}
				</section>
				<div class="lab-panels">
					<section class="lab-card lab-panel">
						<div class="lab-panel-heading"><h2>${__("Lab Test Status")}</h2><span>${__("Selected date range")}</span></div>
						<div class="lab-status-list" data-lab-statuses><div class="lab-loading">${__("Loading status summary...")}</div></div>
					</section>
					<section class="lab-card lab-panel">
						<div class="lab-panel-heading"><h2>${__("Results to Complete")}</h2><span data-operation-count="pendingResults">—</span></div>
						<div class="lab-list" data-operation-list="pendingResults"><div class="lab-loading">${__("Loading pending results...")}</div></div>
					</section>
					<section class="lab-card lab-panel">
						<div class="lab-panel-heading"><h2>${__("Samples Awaiting Collection")}</h2><span data-operation-count="pendingSamples">—</span></div>
						<div class="lab-list" data-operation-list="pendingSamples"><div class="lab-loading">${__("Loading sample queue...")}</div></div>
					</section>
					<section class="lab-card lab-panel">
						<div class="lab-panel-heading"><h2>${__("Quick Actions")}</h2><span>${__("Common laboratory tasks")}</span></div>
						<div class="lab-quick-actions">
							${this.createAction("Lab Test", __("New Lab Test"), "flask")}
							${this.createAction("Sample Collection", __("Collect Sample"), "tube")}
							${this.actionLink("lab-test", __("All Lab Tests"), "list")}
							${this.actionLink("sample-collection", __("Sample Collections"), "tube")}
							${this.actionLink("lab-test/view/report", __("Lab Test Report"), "report")}
						</div>
					</section>
					<section class="lab-card lab-panel">
						<div class="lab-panel-heading"><h2>${__("Recent Lab Tests")}</h2><span data-operation-count="recentTests">—</span></div>
						<div class="lab-list" data-operation-list="recentTests"><div class="lab-loading">${__("Loading recent lab tests...")}</div></div>
					</section>
				</div>
			</div>
		`);
		this.setGreeting();
	}

	kpi(key, label, route, icon, note) {
		return `<a class="lab-card lab-kpi" href="/desk/${route}" data-route="${route}">
			<div class="lab-kpi-copy"><div class="lab-kpi-label">${label}</div><div class="lab-kpi-value" data-kpi="${key}">—</div><div class="lab-kpi-note">${note}</div></div>
			<span class="lab-kpi-icon">${this.icon(icon)}</span>
		</a>`;
	}

	createAction(doctype, label, icon) {
		if (!frappe.model.can_create(doctype)) return "";
		return `<button type="button" class="lab-action" data-create-doctype="${doctype}">${this.icon(icon)}<span>${label}</span></button>`;
	}

	actionLink(route, label, icon) {
		return `<a class="lab-action" href="/desk/${route}" data-route="${route}">${this.icon(icon)}<span>${label}</span></a>`;
	}

	icon(name) {
		const paths = {
			search: '<circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path>',
			flask: '<path d="M9 3h6M10 3v7L4 20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1l-6-10V3"></path><path d="M7 16h10"></path>',
			tube: '<path d="M7 3h10M9 3v12l-4 5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1l-4-5V3"></path><path d="M7 16h10"></path>',
			clock: '<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>',
			check: '<path d="m5 12 4 4L19 6"></path>',
			list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"></path>',
			report: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2z"></path><path d="M8 8h8M8 12h8M8 16h4"></path>',
		};
		return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.flask}</svg>`;
	}

	mountHeader() {
		this.page.page_head.find(".page-head-content").addClass("lab-page-header qdh-dashboard-header");
		this.page.page_head.find(".page-title").after(`
			<button type="button" class="lab-global-search qdh-global-search" aria-label="${__("Open global search")}">
				${this.icon("search")}<span class="lab-search-placeholder">${__("Search or type a command")}</span>
				<kbd class="qdh-search-shortcut">Ctrl+K</kbd>
			</button>
		`);
		const user = frappe.boot?.user || {};
		const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ") || frappe.session?.user_fullname || __("User");
		const avatar = frappe.avatar(frappe.session?.user, "avatar-medium", fullName);
		const isDark = document.documentElement.getAttribute("data-theme") === "dark"
			|| document.documentElement.getAttribute("data-theme-mode") === "dark";
		const $headerItems = $(`
			<button type="button" class="qdh-translator-control qdh-translator-button" aria-label="${__("Language")}" title="${__("Language")}" aria-haspopup="dialog" ${window.__QDH_TRANSLATOR_ENABLED__ === true ? "" : "hidden"}>
				<span class="qdh-translator-label">${__("Language")}</span>${frappe.utils.icon("chevron-down", "sm")}
			</button>
			<button type="button" class="qdh-theme-toggle" aria-pressed="${isDark}" aria-label="${isDark ? __("Switch to light mode") : __("Switch to dark mode")}">
				<span class="qdh-theme-thumb" aria-hidden="true">
					<svg class="qdh-theme-icon qdh-theme-icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="5"></circle><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"></path></svg>
					<svg class="qdh-theme-icon qdh-theme-icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
				</span>
			</button>
			<div class="dropdown lab-user-dropdown">
				<button type="button" class="lab-user-trigger dropdown-toggle" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" title="${frappe.utils.escape_html(fullName)}" aria-label="${__("User menu")}: ${frappe.utils.escape_html(fullName)}">${avatar}</button>
				<div class="dropdown-menu dropdown-menu-right">
					<button type="button" class="dropdown-item lab-user-menu-item" data-user-menu-action="settings">${frappe.utils.icon("settings", "sm")}<span>${__("Settings")}</span></button>
					<button type="button" class="dropdown-item lab-user-menu-item" data-user-menu-action="reload">${frappe.utils.icon("rotate-ccw", "sm")}<span>${__("Reload")}</span></button>
					<button type="button" class="dropdown-item lab-user-menu-item qdh-translator-control qdh-translator-mobile-item" data-user-menu-action="translator" ${window.__QDH_TRANSLATOR_ENABLED__ === true ? "" : "hidden"}>${frappe.utils.icon("globe", "sm")}<span class="qdh-translator-label">${__("Language")}</span></button>
					<div class="dropdown-divider"></div>
					<button type="button" class="dropdown-item lab-user-menu-item" data-user-menu-action="logout">${frappe.utils.icon("log-out", "sm")}<span>${__("Logout")}</span></button>
				</div>
			</div>
		`);
		this.page.page_head.find(".standard-items-section").append($headerItems);
		this.page.page_head.find(".lab-user-trigger").dropdown();
	}

	bindEvents() {
		this.page.page_head.on("click", ".lab-global-search", () => {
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
		this.page.page_head.on("click", "[data-user-menu-action]", (event) => {
			const action = event.currentTarget.dataset.userMenuAction;
			if (action === "settings") {
				frappe.require("user_settings_dialog.bundle.js")
					.then(() => frappe.ui.show_user_settings("profile"))
					.catch((error) => {
						console.error("Laboratory Dashboard: failed to load user settings.", error);
						frappe.ui.toast({ message: __("Could not open Settings. Please refresh the page."), type: "error" });
					});
			} else if (action === "reload") {
				frappe.ui.toolbar.clear_cache();
			} else if (action === "logout") {
				frappe.app.logout();
			}
		});
		this.page.main.on("click", ".lab-filter-apply", () => this.applyDates());
		this.page.main.on("click", ".lab-filter-reset", () => {
			this.setDefaultDates();
			this.loadDashboard();
		});
		this.page.main.on("click", ".lab-preset", (event) => this.applyPreset(event.currentTarget.dataset.preset));
		this.page.main.on("click", "[data-create-doctype]", (event) => {
			const doctype = event.currentTarget.dataset.createDoctype;
			if (doctype && frappe.model.can_create(doctype)) frappe.new_doc(doctype);
		});
		this.page.main.on("click", ".lab-row", (event) => {
			frappe.set_route("Form", event.currentTarget.dataset.doctype, event.currentTarget.dataset.name);
		});
		this.page.main.on("click", "[data-route]", (event) => {
			event.preventDefault();
			frappe.set_route(event.currentTarget.dataset.route);
		});
	}

	today() {
		return this.toIsoDate(new Date());
	}

	toIsoDate(date) {
		return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
	}

	setDates(start, end) {
		this.startDate = start;
		this.endDate = end;
		this.page.main.find(".lab-start-date").val(start);
		this.page.main.find(".lab-end-date").val(end);
		this.page.main.find(".lab-preset").removeClass("active");
		this.page.main.find(".lab-range").text(
			`${frappe.datetime.str_to_user(start)} – ${frappe.datetime.str_to_user(end)}`
		);
	}

	setDefaultDates() {
		const today = this.today();
		this.setDates(today, today);
		this.page.main.find('[data-preset="Today"]').addClass("active");
	}

	applyDates() {
		const start = this.page.main.find(".lab-start-date").val();
		const end = this.page.main.find(".lab-end-date").val();
		if (!start || !end || start > end) {
			this.showStatus(__("Enter a valid date range with Start Date on or before End Date."));
			return;
		}
		this.setDates(start, end);
		this.loadDashboard();
	}

	applyPreset(preset) {
		const today = new Date(`${this.today()}T00:00:00`);
		let start = this.toIsoDate(today);
		let end = start;
		if (preset === "Yesterday") {
			today.setDate(today.getDate() - 1);
			start = end = this.toIsoDate(today);
		} else if (preset === "This Week") {
			today.setDate(today.getDate() - ((today.getDay() + 6) % 7));
			start = this.toIsoDate(today);
		} else if (preset === "This Month") {
			start = `${start.slice(0, 7)}-01`;
		}
		this.setDates(start, end);
		this.page.main.find(`[data-preset="${preset}"]`).addClass("active");
		this.loadDashboard();
	}

	setGreeting() {
		const hour = new Date().getHours();
		const greeting = hour < 12 ? __("Good Morning") : hour < 18 ? __("Good Afternoon") : __("Good Evening");
		const name = frappe.boot?.user?.first_name || __("there");
		this.page.main.find(".lab-greeting-title").text(`${greeting}, ${name}!`);
	}

	async loadDashboard() {
		const token = ++this.requestToken;
		this.showStatus("");
		this.page.main.find(".lab-kpi-value").text("…");
		this.page.main.find(".lab-status-list").html(`<div class="lab-loading">${__("Loading status summary...")}</div>`);
		this.page.main.find(".lab-list").html(`<div class="lab-loading">${__("Loading laboratory work...")}</div>`);
		try {
			const data = await frappe.xcall("qdynamics_hms_dashboards.api.laboratory_dashboard.get_dashboard", {
				start_date: this.startDate,
				end_date: this.endDate,
			});
			if (token !== this.requestToken) return;
			this.renderDashboard(data);
		} catch (error) {
			if (token !== this.requestToken) return;
			this.showStatus(error?.message || __("Unable to load Laboratory Dashboard data."));
			this.page.main.find(".lab-kpi-value").text("—");
			this.page.main.find(".lab-status-list,.lab-list").html(`<div class="lab-empty">${__("Dashboard data could not be loaded. Check access and try again.")}</div>`);
		}
	}

	renderDashboard(data) {
		this.page.main.find(".lab-range").text(
			`${frappe.datetime.str_to_user(data.dateRange.startDate)} – ${frappe.datetime.str_to_user(data.dateRange.endDate)}`
		);
		for (const [key, metric] of Object.entries(data.kpis || {})) {
			this.page.main.find(`[data-kpi="${key}"]`).text(
				metric.restricted ? __("No access") : (Number(metric.value) || 0).toLocaleString()
			);
		}
		this.renderStatuses(data.labStatuses);
		this.renderList("pendingResults", data.operations?.pendingResults, "Lab Test", (record) => ({
			title: `${record.patient_name || record.patient || __("Patient not listed")} · ${record.lab_test_name || __("Lab test")}`,
			detail: `${__("Expected")}: ${this.formatDate(record.expected_result_date)}${record.expected_result_time ? ` ${record.expected_result_time}` : ""}${record.practitioner_name ? ` · ${record.practitioner_name}` : ""}${record.overdue_days ? ` · ${record.overdue_days} ${__("days overdue")}` : ""}`,
			status: record.priority,
		}), __("No draft lab tests need completion."));
		this.renderList("pendingSamples", data.operations?.pendingSamples, "Sample Collection", (record) => ({
			title: record.patient_name || record.patient || record.name,
			detail: `${__("Requested")}: ${this.formatDate(record.creation)}${record.collected_by ? ` · ${record.collected_by}` : ""}`,
			status: record.status,
		}), __("No samples are awaiting collection."));
		this.renderList("recentTests", data.operations?.recentTests, "Lab Test", (record) => ({
			title: `${record.patient_name || record.patient || __("Patient not listed")} · ${record.lab_test_name || __("Lab test")}`,
			detail: this.formatDate(record.date),
			status: record.status,
		}), __("No lab tests in this date range."));
	}

	renderStatuses(statusData) {
		const $statuses = this.page.main.find(".lab-status-list").empty();
		if (!statusData || statusData.restricted || statusData.statuses === null) {
			$statuses.html(`<div class="lab-empty">${__("Lab Test read permission required.")}</div>`);
			return;
		}
		const statuses = statusData.statuses || [];
		if (!statuses.length) {
			$statuses.html(`<div class="lab-empty">${__("No lab tests in this date range.")}</div>`);
			return;
		}
		const grouped = statuses.reduce(
			(result, item) => {
				const count = Number(item.count) || 0;
				if (item.status === "Draft") result.pending += count;
				else if (["Completed", "Approved"].includes(item.status)) result.completed += count;
				else result.other += count;
				return result;
			},
			{ completed: 0, pending: 0, other: 0 }
		);
		const chartTotal = grouped.completed + grouped.pending + grouped.other;
		if (!chartTotal) {
			$statuses.html(`<div class="lab-empty">${__("No lab tests in this date range.")}</div>`);
			return;
		}
		const completedEnd = (grouped.completed / chartTotal) * 100;
		const pendingEnd = completedEnd + (grouped.pending / chartTotal) * 100;
		const pieStyle = `background:conic-gradient(var(--lab-chart-completed) 0% ${completedEnd}%,var(--lab-chart-pending) ${completedEnd}% ${pendingEnd}%,var(--lab-chart-other) ${pendingEnd}% 100%)`;
		const labels = [
			{ key: "completed", label: __("Completed (incl. Approved)") },
			{ key: "pending", label: __("Pending (Draft)") },
			{ key: "other", label: __("Other statuses") },
		];
		const ariaLabel = frappe.utils.escape_html(
			`${__("Lab Test status distribution")}: ${grouped.completed} ${labels[0].label}, ${grouped.pending} ${labels[1].label}, ${grouped.other} ${labels[2].label}`
		);
		$statuses.html(`
			<div class="lab-status-chart">
				<div class="lab-status-pie" role="img" aria-label="${ariaLabel}" style="${pieStyle}"></div>
				<div class="lab-status-legend">
					${labels.map(({ key, label }) => `
						<div class="lab-status-legend-item">
							<span class="lab-status-swatch ${key}" aria-hidden="true"></span>
							<span>${frappe.utils.escape_html(label)}</span>
							<strong>${grouped[key].toLocaleString()}</strong>
						</div>
					`).join("")}
					<div class="lab-status-total"><span>${__("Total lab tests")}</span><strong>${chartTotal.toLocaleString()}</strong></div>
				</div>
			</div>
		`);
	}

	renderList(key, operation, doctype, getContent, emptyMessage) {
		const $list = this.page.main.find(`[data-operation-list="${key}"]`).empty();
		const count = operation?.count;
		this.page.main.find(`[data-operation-count="${key}"]`).text(
			count?.restricted ? __("No access") : count?.value ?? "—"
		);
		if (!operation || operation.items === null) {
			$list.html(`<div class="lab-empty">${__("You do not have permission to view these records.")}</div>`);
			return;
		}
		if (!operation.items.length) {
			$list.html(`<div class="lab-empty">${emptyMessage}</div>`);
			return;
		}
		for (const record of operation.items) {
			const content = getContent(record);
			const status = frappe.utils.escape_html(content.status || __("Pending"));
			const statusClass = status.toLowerCase().replace(/[^a-z]+/g, "-");
			$list.append(`
				<button type="button" class="lab-row" data-doctype="${doctype}" data-name="${frappe.utils.escape_html(record.name)}">
					<span class="lab-row-copy"><strong>${frappe.utils.escape_html(content.title)}</strong><small>${frappe.utils.escape_html(content.detail)}</small></span>
					<span class="lab-status ${statusClass}">${status}</span>
				</button>
			`);
		}
	}

	formatDate(value) {
		if (!value) return __("Date not set");
		const dateValue = String(value).slice(0, 10);
		return frappe.datetime.str_to_user(dateValue);
	}

	showStatus(message) {
		this.page.main.find(".lab-status-message").text(message).prop("hidden", !message);
	}
}
