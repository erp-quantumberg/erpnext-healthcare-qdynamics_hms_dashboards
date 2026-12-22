frappe.pages["patient-appointment-dashboard"].on_page_load = function (wrapper) {
	new PatientAppointmentDashboard(wrapper);
};

class PatientAppointmentDashboard {
	constructor(wrapper) {
		this.page = frappe.ui.make_app_page({ parent: wrapper, title: __("Patient Appointment Dashboard"), single_column: true });
		this.page.page_head.addClass("pad-page-header");
		this.records = [];
		this.allRecords = [];
		this.demo = false;
		this.selectedDoctor = null;
		this.totalForRange = 0;
		this.startDate = frappe.datetime.get_today();
		this.endDate = frappe.datetime.get_today();
		this.addStyles();
		this.render();
		this.bindEvents();
		this.showPreview();
		this.load();
	}

	addStyles() {
		if (document.getElementById("patient-appointment-dashboard-styles")) return;
		const style = document.createElement("style");
		style.id = "patient-appointment-dashboard-styles";
		style.textContent = `
			.pad { --pad-ink:#201465; --pad-muted:#777293; --pad-line:#e6e0fb; --pad-card:#fff; color:var(--pad-ink); min-height:100vh; padding:12px 16px 22px; background:linear-gradient(135deg,#faf9ff,#f2efff); }
			.pad-page-header { display:none!important; }
			.pad * { box-sizing:border-box; }
			.pad-top { display:flex; align-items:center; justify-content:space-between; gap:14px; min-height:44px; margin:0 4px 12px; }
			.pad-title { display:flex; align-items:center; gap:14px; min-width:0; }
			.pad-menu { border:0; background:none; color:inherit; font-size:22px; cursor:pointer; }
			.pad h1 { margin:0; font-size:20px; line-height:1.2; font-weight:750; }
			.pad-subtitle { margin:3px 0 0; color:var(--pad-muted); font-size:12px; }
			.pad-actions { display:flex; align-items:center; justify-content:flex-end; gap:8px; height:44px; }
			.pad-button { display:inline-flex; flex:0 0 auto; align-items:center; justify-content:center; gap:7px; height:40px; min-height:40px; padding:0 12px; border:1px solid var(--pad-line); border-radius:10px; color:var(--pad-ink); background:var(--pad-card); font:inherit; font-size:12px; line-height:1; white-space:nowrap; cursor:pointer; }
			.pad-button.primary { color:#fff; border-color:transparent; background:linear-gradient(105deg,#453D89,#C8499A); }
			.pad-button.primary:hover { background:linear-gradient(105deg,#3b3477,#b73f8a); }
			.pad-button.avatar { width:40px; height:40px; min-height:40px; padding:0; border-radius:50%; color:#fff; background:#351b8f; font-size:14px; font-weight:700; }
			.pad-translator { display:inline-flex; }
			.pad-search .pad-button { flex:none; height:30px; min-height:30px; border-radius:8px; }
			.pad-actions { flex:0 0 auto; white-space:nowrap; }
			.pad-theme-switch { gap:9px; min-width:112px; }
			.pad-switch { position:relative; display:inline-block; width:34px; height:19px; flex:none; border-radius:999px; background:#d8d2e8; transition:background .18s ease; }
			.pad-switch::after { content:""; position:absolute; top:2px; left:2px; width:15px; height:15px; border-radius:50%; background:#fff; box-shadow:0 1px 3px #0003; transition:transform .18s ease; }
			html[data-theme="dark"] .pad-switch { background:#7142dc; }
			html[data-theme="dark"] .pad-switch::after { transform:translateX(15px); }
			.pad-profile { display:flex; align-items:center; gap:3px; }
			.pad-profile-caret { color:var(--pad-ink); font-size:13px; line-height:1; }
			.pad-user-trigger { display:flex; align-items:center; justify-content:flex-start; gap:8px; width:auto; height:40px; min-height:40px; max-width:190px; padding:0 4px; border:0; border-radius:9px; outline:0; color:var(--pad-ink); background:transparent; font:inherit; font-size:12px; line-height:1; cursor:pointer; }
			.pad-user-trigger:focus-visible { outline:2px solid #8763df; outline-offset:2px; }
			.pad-user-trigger .avatar { flex:0 0 auto; }
			.pad-profile-name { overflow:hidden; max-width:125px; text-overflow:ellipsis; white-space:nowrap; font-weight:650; }
			.pad-user-menu { position:absolute; z-index:30; top:calc(100% + 8px); right:0; width:190px; margin:0; padding:6px 0; border:1px solid #ebe8f2; border-radius:9px; background:#fff; box-shadow:0 8px 24px #17132224; }
			.pad-user-menu[hidden] { display:none; }
			.pad-user-menu button { display:grid!important; grid-template-columns:20px minmax(0,1fr)!important; align-items:center!important; justify-content:start!important; justify-items:start!important; width:100%; height:42px; gap:10px!important; padding:0 16px!important; border:0; color:#41404b; background:transparent; text-align:left!important; font:inherit; font-size:14px; cursor:pointer; }
			.pad-user-menu button:hover { background:#f5f2fb; }
			.pad-user-menu button svg { display:block; width:17px; height:17px; color:#625d70; }
			.pad-user-menu .pad-menu-separator { height:1px; margin:4px 0; background:#ebe8f2; }
			.pad-profile { position:relative; }
			.pad-range-label { display:none; }
			.pad-search { display:flex; align-items:center; gap:8px; min-height:46px; margin-bottom:10px; padding:4px 5px 4px 13px; border:1px solid var(--pad-line); border-radius:11px; background:var(--pad-card); color:#6a36d9; }
			.pad-search > input { flex:1 1 180px; width:100%; min-width:130px; border:0; outline:0; color:var(--pad-ink); background:transparent; font:inherit; font-size:12px; }
			.pad-inline-date { display:flex; flex:0 0 auto; align-items:center; gap:5px; height:36px; color:var(--pad-muted); font-size:10px; font-weight:650; line-height:36px; white-space:nowrap; }
			.pad-inline-date input { box-sizing:border-box; width:126px; height:36px!important; min-height:36px!important; padding:0 7px; border:1px solid var(--pad-line); border-radius:7px; color:var(--pad-ink); background:var(--pad-card); font:inherit; font-size:10px; line-height:34px; color-scheme:light; }
			.pad-search .pad-button { align-self:center; height:36px!important; min-height:36px!important; line-height:34px; }
			@media(max-width:980px) { .pad-search { flex-wrap:wrap; } .pad-search > input { flex-basis:calc(100% - 30px); } .pad-inline-date { flex:1 1 auto; } .pad-inline-date input { width:100%; min-width:100px; } }
			.pad-card { min-width:0; border:1px solid var(--pad-line); border-radius:12px; background:var(--pad-card); box-shadow:0 3px 12px #3520810b; }
			.pad-hero { display:flex; align-items:center; gap:18px; height:80px; margin-bottom:8px; padding:10px 22px; overflow:hidden; background:linear-gradient(110deg,#e9e2ff,#d9c9ff 60%,#c5b1fb); }
			.pad-hero-icon { font-size:43px; line-height:1; }
			.pad-total { padding-left:18px; border-left:1px solid #a996e7; }
			.pad-total strong { display:block; font-size:40px; line-height:1; letter-spacing:-1px; }
			.pad-total span { font-size:15px; font-weight:700; }
			.pad-charts { display:grid; grid-template-columns:1.6fr 1fr; gap:8px; margin-bottom:8px; }
			.pad-chart-card { min-height:174px; padding:12px; }
			.pad-heading { display:flex; align-items:center; gap:8px; margin:0 0 8px; font-size:14px; font-weight:750; }
			.pad-heading i { color:#7134e8; font-style:normal; font-size:17px; }
			.pad-trend { width:100%; height:130px; }
			.pad-doctors { display:flex; align-items:center; justify-content:center; gap:18px; min-height:130px; }
			.pad-donut { display:grid; place-items:center; width:118px; height:118px; flex:none; border-radius:50%; background:conic-gradient(#7134e8 0 36%,#49c6b5 36% 68%,#ffad50 68% 100%); }
			.pad-donut::before { content:""; grid-area:1/1; width:76px; height:76px; border-radius:50%; background:var(--pad-card); }
			.pad-donut-label { z-index:1; grid-area:1/1; text-align:center; }
			.pad-donut-label strong { display:block; font-size:20px; }
			.pad-donut-label span { font-size:11px; }
			.pad-legend { display:grid; gap:8px; color:var(--pad-ink); font-size:11px; }
			.pad-legend-item { display:flex; align-items:center; gap:8px; padding:3px 5px; border:0; border-radius:6px; color:inherit; background:transparent; text-align:left; font:inherit; cursor:pointer; }
			.pad-legend-item:hover,.pad-legend-item.active { background:#f1edff; }
			.pad-dot { width:10px; height:10px; border-radius:50%; background:#7134e8; }
			.pad-dot.teal { background:#49c6b5; } .pad-dot.orange { background:#ffad50; }
			.pad-table-card { padding:9px 10px 10px; }
			.pad-table-wrap { max-height:420px; overflow-y:scroll; overflow-x:auto; scrollbar-gutter:stable; overscroll-behavior:contain; scrollbar-width:thin; scrollbar-color:#b9a6f4 #f3f0fb; }
			.pad table { width:100%; min-width:650px; border-spacing:0; font-size:12px; }
			.pad th,.pad td { height:24px; padding:3px 10px; border:1px solid #eeeafb; text-align:left; white-space:nowrap; }
			.pad th { position:sticky; top:0; z-index:2; height:29px; background:#f1edff; font-weight:750; }
			.pad td:first-child,.pad th:first-child { width:44px; text-align:center; }
			.pad-empty { padding:22px!important; text-align:center!important; color:var(--pad-muted); }
			.pad-appointment-row { cursor:pointer; }
			.pad-appointment-row:hover { background:#f8f5ff; }
			.pad-appointment-row:focus-visible { outline:2px solid #8763df; outline-offset:-2px; }
			.pad-loading { color:var(--pad-muted); }
			.pad-notice { margin:-2px 0 8px; color:#6651a0; font-size:11px; }
			.pad-hero { position:relative; }
			.pad-landscape { position:absolute; right:10px; bottom:0; width:min(42%,340px); height:76px; }
			.pad-landscape .hill { fill:#b9a6f4; opacity:.65; }
			.pad-landscape .building { fill:#f8f5ff; stroke:#9679e1; stroke-width:2; }
			.pad-landscape .window { fill:#8060d2; }
			.pad-landscape .tree { fill:#58a58a; }
			.pad-hero-icon { color:#6730d8; }
			.pad-chart-card { height:174px; }
			@media(max-width:720px) { .pad { padding:10px; } .pad-charts { grid-template-columns:1fr; } .pad-top { align-items:flex-start; } .pad-actions { flex-wrap:wrap; justify-content:flex-end; } .pad h1 { font-size:17px; } .pad-hero { height:74px; } .pad-landscape { width:45%; opacity:.55; } .pad-avatar { display:none!important; } }
			html[data-theme="dark"] .pad { --pad-ink:#f1edff; --pad-muted:#aaa3bf; --pad-line:#383047; --pad-card:#1d1a25; background:#15131b; }
			html[data-theme="dark"] .pad .pad-hero { background:linear-gradient(110deg,#30254c,#3a2b5f 60%,#493473); }
			html[data-theme="dark"] .pad th { background:#292338; }
			html[data-theme="dark"] .pad td,html[data-theme="dark"] .pad th { border-color:#383047; }
			html[data-theme="dark"] .pad .pad-donut::before { background:var(--pad-card); }
			html[data-theme="dark"] .pad .pad-appointment-row:hover { background:#292338; }
			html[data-theme="dark"] .pad .pad-legend-item:hover,html[data-theme="dark"] .pad .pad-legend-item.active { background:#30254c; }
			html[data-theme="dark"] .pad .pad-user-menu { border-color:#383047; background:#1d1a25; }
			html[data-theme="dark"] .pad .pad-user-menu button { color:#eeeaf7; }
			html[data-theme="dark"] .pad .pad-user-menu button:hover { background:#302a3d; }
			html[data-theme="dark"] .pad .pad-menu-separator { background:#383047; }
			html[data-theme="dark"] .pad .pad-inline-date input { color-scheme:dark; }
		`;
		document.head.appendChild(style);
	}

		render() {
		const user = frappe.boot?.user || {};
		const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ") || frappe.session?.user_fullname || frappe.session?.user || __("User");
		const safeName = frappe.utils.escape_html(fullName);
		const avatar = frappe.avatar(frappe.session?.user, "avatar-medium", fullName);
		this.page.main.html(`<main class="pad">
			<header class="pad-top"><div class="pad-title"><button class="pad-menu" aria-label="${__("Menu")}" type="button">☰</button><div><h1>${__("Patient Appointment Dashboard")}</h1><p class="pad-subtitle">${__("Manage and track patient appointments at a glance")}</p></div></div><div class="pad-actions"><button class="pad-button pad-translator qdh-translator-control" type="button">◎ &nbsp;${__("Translator")}⌄</button><button class="pad-button pad-theme-switch qdh-theme-toggle" type="button" data-action="theme"><span>${__("Theme")}</span><span class="pad-switch" aria-hidden="true"></span></button><div class="pad-profile"><button class="pad-user-trigger" title="${safeName}" aria-label="${__("Signed in as {0}", [safeName])}" data-profile-toggle type="button">${avatar}<span class="pad-profile-name">${safeName}</span><span class="pad-profile-caret" aria-hidden="true">⌄</span></button><div class="pad-user-menu" data-profile-menu hidden><button type="button" data-profile-action="settings">${frappe.utils.icon("settings", "sm")}<span>${__("Settings")}</span></button><button type="button" data-profile-action="reload">${frappe.utils.icon("rotate-ccw", "sm")}<span>${__("Reload")}</span></button><div class="pad-menu-separator"></div><button type="button" data-profile-action="logout">${frappe.utils.icon("log-out", "sm")}<span>${__("Logout")}</span></button></div></div></div></header>
			<div class="pad-search"><span>⌕</span><input type="search" placeholder="${__("Search by Patient Name or Mobile Number...")}" aria-label="${__("Search appointments")}"><label class="pad-inline-date">${__("From")}<input type="date" data-date-from value="${this.startDate}"></label><label class="pad-inline-date">${__("To")}<input type="date" data-date-to value="${this.endDate}"></label><button class="pad-button" type="button" data-action="apply-dates">${__("Apply")}</button><button class="pad-button primary" type="button" data-action="new">＋ ${__("New Appointment")}</button></div>
			<p class="pad-notice" data-notice hidden></p><section class="pad-card pad-hero"><span class="pad-hero-icon">▦</span><div class="pad-total"><strong data-total>—</strong><span>${__("Total Appointments")}</span></div><svg class="pad-landscape" viewBox="0 0 340 76" aria-hidden="true"><path class="hill" d="M0 66 Q70 15 145 58 Q220 4 340 58 V76H0Z"/><path class="hill" d="M0 69 Q92 36 180 65 Q270 20 340 54 V76H0Z"/><rect class="building" x="195" y="20" width="80" height="56" rx="2"/><rect class="building" x="222" y="3" width="31" height="73" rx="2"/><path stroke="#8060d2" stroke-width="4" d="M237 10v16m-8-8h16"/><path class="window" d="M202 29h12v11h-12zm18 0h12v11h-12zm18 0h12v11h-12zm18 0h12v11h-12zm-36 18h12v11h-12zm18 0h12v11h-12z"/><path class="tree" d="M24 76V54q-16-6-8-20 2-7 8-7 7 0 10 9 9 17-6 20v20zm282 0V49q-13-4-7-17 2-7 7-7 7 0 9 9 7 13-6 16v26zm15 0V56q-11-4-5-15 2-5 5-5 6 0 8 7 6 10-5 13v20z"/></svg></section>
			<div class="pad-charts"><section class="pad-card pad-chart-card"><h2 class="pad-heading"><i>▮</i>${__("Appointment Trend")}</h2><div class="pad-trend" data-trend></div></section><section class="pad-card pad-chart-card"><h2 class="pad-heading"><i>●</i>${__("Doctor-wise Appointments")}</h2><div class="pad-doctors"><div class="pad-donut"><div class="pad-donut-label"><strong data-doctor-total>—</strong><span>${__("Total")}</span></div></div><div class="pad-legend" data-legend></div></div></section></div>
			<section class="pad-card pad-table-card"><h2 class="pad-heading"><i>☷</i>${__("Recent Appointments")}</h2><div class="pad-table-wrap"><table><thead><tr><th>#</th><th>${__("Patient Name")}</th><th>${__("Doctor")}</th><th>${__("Appointment Date")}</th><th>${__("Mobile No")}</th></tr></thead><tbody data-rows><tr><td class="pad-empty" colspan="5">${__("Loading appointments...")}</td></tr></tbody></table></div></section>
		</main>`);
	}

	bindEvents() {
		this.page.main.on("input", ".pad-search input", () => this.renderRows());
		this.page.main.on("click", '[data-action="apply-dates"]', () => this.applyDates());
		this.page.main.on("click", ".pad-legend-item", (event) => {
			const doctor = event.currentTarget.dataset.doctor;
			this.selectedDoctor = this.selectedDoctor === doctor ? null : doctor;
			this.renderDoctors();
			this.renderRows();
			this.updateTotals(this.totalForRange);
		});
		this.page.main.on("click", "[data-profile-toggle]", (event) => {
			event.stopPropagation();
			const menu = this.page.main.find("[data-profile-menu]");
			menu.prop("hidden", !menu.prop("hidden"));
		});
		this.page.main.on("click", "[data-profile-action]", (event) => this.handleProfileAction(event.currentTarget.dataset.profileAction));
		$(document).on("click.patientAppointmentDashboard", (event) => {
			if (!$(event.target).closest(".pad-profile").length) this.page.main.find("[data-profile-menu]").prop("hidden", true);
		});
		this.page.main.on("click", '[data-action="new"]', () => {
			try {
				frappe.new_doc("Patient Appointment");
			} catch (error) {
				console.error("Could not open a new Patient Appointment form.", error);
				frappe.show_alert({ message: __("Could not open the Patient Appointment form. Check your access and try again."), indicator: "red" });
			}
		});
		this.page.main.on("click", ".pad-appointment-row[data-name]", (event) => this.openAppointment(event.currentTarget.dataset.name));
		this.page.main.on("keydown", ".pad-appointment-row[data-name]", (event) => {
			if (event.key !== "Enter" && event.key !== " ") return;
			event.preventDefault();
			this.openAppointment(event.currentTarget.dataset.name);
		});
	}

	openAppointment(name) {
		if (name) frappe.set_route("Form", "Patient Appointment", name);
	}

	handleProfileAction(action) {
		this.page.main.find("[data-profile-menu]").prop("hidden", true);
		if (action === "settings") {
			frappe.require("user_settings_dialog.bundle.js").then(() => frappe.ui.show_user_settings("profile"))
				.catch((error) => {
					console.error("Patient Appointment Dashboard: could not open user settings.", error);
					frappe.ui.toast({ message: __("Could not open Settings. Please refresh the page."), type: "error" });
				});
		} else if (action === "reload") {
			window.location.reload();
		} else if (action === "logout") {
			frappe.app.logout();
		}
	}

	async applyDates() {
		const start = this.page.main.find("[data-date-from]").val();
		const end = this.page.main.find("[data-date-to]").val();
		if (!start || !end || start > end) {
			frappe.show_alert({ message: __("Choose a valid date range."), indicator: "orange" });
			return;
		}
		this.startDate = start;
		this.endDate = end;
		this.selectedDoctor = null;
		this.page.main.find('[data-action="apply-dates"]').prop("disabled", true);
		this.page.main.find("[data-rows]").html(`<tr><td class="pad-empty" colspan="5">${__("Loading appointments...")}</td></tr>`);
		await this.load();
		this.page.main.find('[data-action="apply-dates"]').prop("disabled", false);
	}

	filterRecords() {
		this.records = this.allRecords.filter((record) => record.appointment_date >= this.startDate && record.appointment_date <= this.endDate);
		this.page.main.find("[data-range-label]").text(this.startDate === this.endDate
			? frappe.datetime.str_to_user(this.startDate)
			: `${frappe.datetime.str_to_user(this.startDate)} – ${frappe.datetime.str_to_user(this.endDate)}`);
		this.updateTotals(this.records.length);
		this.renderTrend();
		this.renderDoctors();
		this.renderRows();
	}

	updateTotals(count) {
		this.totalForRange = Number(count || 0);
		const selectedCount = this.selectedDoctor
			? this.records.filter((record) => (record.practitioner_name || record.practitioner || __("Unassigned")) === this.selectedDoctor).length
			: this.totalForRange;
		const formatted = selectedCount.toLocaleString();
		this.page.main.find("[data-total], [data-doctor-total]").text(formatted);
	}

	showPreview(error) {
		this.demo = true;
		this.allRecords = [];
		const detail = error?.message || error?.exc || __("Unknown error");
		this.page.main.find("[data-notice]").text(__("Could not load appointments: {0}", [detail])).prop("hidden", false);
		this.filterRecords();
	}

	async load() {
		try {
		this.allRecords = await this.loadAllAppointments(this.startDate, this.endDate);
			const patientIds = [...new Set(this.allRecords.map((record) => record.patient).filter(Boolean))];
			let mobileField = "mobile";
			try {
				const patientFields = frappe.get_meta("Patient")?.fields?.map((field) => field.fieldname) || [];
				mobileField = ["mobile", "mobile_no", "phone"].find((field) => patientFields.includes(field)) || "mobile";
			} catch (error) {
				console.warn("Could not inspect Patient phone fields; trying the standard mobile field.", error);
			}
			if (patientIds.length && mobileField) {
				try {
					const mobiles = {};
				const batches = [];
				for (let offset = 0; offset < patientIds.length; offset += 500) batches.push(patientIds.slice(offset, offset + 500));
				for (let offset = 0; offset < batches.length; offset += 5) {
					const patientResults = await Promise.all(batches.slice(offset, offset + 5).map((batch) => frappe.xcall("frappe.client.get_list", {
						doctype: "Patient",
						fields: ["name", mobileField],
						filters: { name: ["in", batch] },
						limit_page_length: batch.length,
					})));
					patientResults.flat().forEach((patient) => { mobiles[patient.name] = patient[mobileField]; });
				}
					this.allRecords.forEach((record) => { record.mobile = record.mobile || mobiles[record.patient] || ""; });
				} catch (error) {
					console.warn("Could not load patient mobile numbers.", error);
				}
			}
			this.demo = false;
			this.page.main.find("[data-notice]").prop("hidden", true);
			this.filterRecords();
		} catch (error) {
			console.error("Could not load patient appointments.", error);
			this.showPreview(error);
		}
	}

	async loadAllAppointments(startDate, endDate) {
		const pageSize = 2000;
		const records = [];
		let start = 0;
		while (true) {
			const page = await frappe.xcall("frappe.desk.reportview.get_list", {
				doctype: "Patient Appointment",
				fields: ["name", "patient_name", "patient", "practitioner_name", "practitioner", "appointment_date"],
				order_by: "appointment_date desc",
				filters: [["Patient Appointment", "appointment_date", "between", [startDate, endDate]]],
				start,
				limit: pageSize,
			});
			if (!Array.isArray(page)) throw new Error("The appointment list API did not return a list.");
			records.push(...page);
			if (page.length < pageSize) return records;
			start += page.length;
		}
	}

	renderTrend() {
		const days = Array.from({ length: 7 }, (_, i) => { const d = frappe.datetime.add_days(frappe.datetime.get_today(), i - 6); return { date: d, count: this.allRecords.filter((r) => r.appointment_date === d).length }; });
		const max = Math.max(1, ...days.map((d) => d.count));
		const y = (value) => 105 - value / max * 78;
		const points = days.map((d, i) => `${50 + i * 72},${y(d.count)}`).join(" ");
		this.page.main.find("[data-trend]").html(`<svg viewBox="0 0 540 130" preserveAspectRatio="none" width="100%" height="130" role="img" aria-label="${__("Appointment counts over the last seven days")}"><g stroke="#e5def8" stroke-width="1">${[0,200,400,600,800].map((n)=>`<path d="M42 ${y(n)}H530"/><text x="34" y="${y(n)+3}" text-anchor="end" fill="currentColor" font-size="9">${n}</text>`).join("")}${days.map((_,i)=>`<path d="M${50+i*72} 12V108"/>`).join("")}</g><polygon fill="#7839ed" fill-opacity=".10" points="${points} 482,105 50,105"/><polyline fill="none" stroke="#7839ed" stroke-width="3" points="${points}"/>${days.map((d,i)=>`<circle cx="${50+i*72}" cy="${y(d.count)}" r="4" fill="#7839ed"/><text x="${50+i*72}" y="124" text-anchor="middle" fill="currentColor" font-size="9">${frappe.datetime.str_to_user(d.date).replace(/\s+\d{4}$/," ").trim()}</text>`).join("")}</svg>`);
	}

	renderDoctors() {
		const groups = {};
		this.records.forEach((r) => { const name = r.practitioner_name || r.practitioner || __("Unassigned"); groups[name] = (groups[name] || 0) + 1; });
		const top = Object.entries(groups).sort((a,b)=>b[1]-a[1]).slice(0,3);
		const colors = ["", "teal", "orange"];
		const colorValues = ["#7134e8", "#49c6b5", "#ffad50"];
		let offset = 0;
		const segments = top.map(([, count], index) => {
			const start = offset;
			offset += count / Math.max(1, this.records.length) * 100;
			return `${colorValues[index]} ${start}% ${offset}%`;
		});
		this.page.main.find(".pad-donut").css("background", segments.length ? `conic-gradient(${segments.join(",")})` : "conic-gradient(#e8e4f1 0 100%)");
		this.page.main.find("[data-legend]").html(top.length ? top.map(([name,count],i)=>`<button type="button" class="pad-legend-item ${this.selectedDoctor === name ? "active" : ""}" data-doctor="${frappe.utils.escape_html(name)}" aria-pressed="${this.selectedDoctor === name}"><span class="pad-dot ${colors[i]}"></span><span>${frappe.utils.escape_html(name)} (${Math.round(count / Math.max(1,this.records.length) * 100)}%)</span></button>`).join("") : `<span>${__("No appointments")}</span>`);
	}

	renderRows() {
		const query = (this.page.main.find(".pad-search input").val() || "").toLowerCase();
		const rows = this.records.filter((r) => {
			const doctor = r.practitioner_name || r.practitioner || __("Unassigned");
			return (!this.selectedDoctor || doctor === this.selectedDoctor) && `${r.patient_name || ""} ${r.mobile || ""}`.toLowerCase().includes(query);
		});
		this.page.main.find("[data-rows]").html(rows.length ? rows.map((r,i)=>`<tr class="pad-appointment-row" data-name="${frappe.utils.escape_html(r.name)}" tabindex="0" role="link" aria-label="${__("Open appointment for {0}", [frappe.utils.escape_html(r.patient_name || r.patient || "")])}"><td>${i+1}</td><td>${frappe.utils.escape_html(r.patient_name || r.patient || "—")}</td><td>${frappe.utils.escape_html(r.practitioner_name || r.practitioner || "—")}</td><td>${r.appointment_date ? frappe.datetime.str_to_user(r.appointment_date) : "—"}</td><td>${frappe.utils.escape_html(r.mobile || "—")}</td></tr>`).join("") : `<tr><td class="pad-empty" colspan="5">${__("No matching appointments found.")}</td></tr>`);
	}
}
