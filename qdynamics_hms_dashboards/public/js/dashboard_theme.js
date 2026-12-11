(() => {
	const root = document.documentElement;
	const syncSwitches = () => {
		const isDark = root.getAttribute("data-theme") === "dark" ||
			(!root.getAttribute("data-theme") && root.getAttribute("data-theme-mode") === "dark");
		document.querySelectorAll(".qdh-theme-toggle").forEach((button) => {
			button.setAttribute("aria-pressed", String(isDark));
			const label = isDark ? __("Switch to light mode") : __("Switch to dark mode");
			button.setAttribute("aria-label", label);
			button.setAttribute("title", label);
		});
	};

	new MutationObserver(syncSwitches).observe(root, {
		attributes: true,
		attributeFilter: ["data-theme", "data-theme-mode"],
	});

	document.addEventListener("click", (event) => {
		if (!(event.target instanceof Element)) return;
		const button = event.target.closest(".qdh-theme-toggle");
		if (!button) return;

		event.preventDefault();
		const isDark = root.getAttribute("data-theme") === "dark" ||
			(!root.getAttribute("data-theme") && root.getAttribute("data-theme-mode") === "dark");
		const theme = isDark ? "light" : "dark";
		root.setAttribute("data-theme-mode", theme);

		if (window.frappe?.ui?.set_theme) {
			window.frappe.ui.set_theme(theme);
		} else {
			root.setAttribute("data-theme", theme);
		}
		syncSwitches();

		if (typeof window.frappe?.xcall !== "function") {
			console.error("Could not save the dashboard theme preference: Frappe xcall is unavailable.");
			window.frappe?.show_alert?.({
				message: __("Could not save your theme preference."),
				indicator: "red",
			});
			return;
		}

		window.frappe.xcall("frappe.core.doctype.user.user.switch_theme", {
			theme: theme === "dark" ? "Dark" : "Light",
		}).catch((error) => {
			console.error("Could not save the dashboard theme preference.", error);
			window.frappe.show_alert({
				message: __("Could not save your theme preference."),
				indicator: "red",
			});
		});
	});

	document.addEventListener("click", (event) => {
		if (!(event.target instanceof Element)) return;
		if (!event.target.closest(".qdh-translator-control")) return;

		event.preventDefault();
		document.dispatchEvent(new Event("desk-auto-translate:open"));
	});
})();

(() => {
	const configureSidebarHeader = () => {
		const sidebar = window.frappe?.app?.sidebar;
		const header = sidebar?.sidebar_header;
		if (!sidebar || !header?.wrapper?.[0]?.isConnected) return;

		const trigger = sidebar.current_module === "Healthcare" ? header.$drop_icon : header.wrapper;
		if (header.menu?.trigger_el === trigger[0]) return;

		const previousTrigger = header.menu?.trigger_el;
		header.menu?.destroy();
		previousTrigger?.removeAttribute("aria-haspopup");
		previousTrigger?.removeAttribute("aria-expanded");
		header.menu = header.attach_menu(trigger);
	};

	document.addEventListener("click", (event) => {
		if (!(event.target instanceof Element)) return;
		if (!event.target.closest(".body-sidebar .sidebar-header .header-title")) return;

		const sidebar = window.frappe?.app?.sidebar;
		if (sidebar?.current_module !== "Healthcare") return;

		event.preventDefault();
		event.stopPropagation();
		sidebar.sidebar_header?.menu?.close("navigate");
		sidebar.open_module("Healthcare");
	}, true);

	if (window.frappe?.router) {
		window.frappe.router.on("change", configureSidebarHeader);
	}

	new MutationObserver(configureSidebarHeader).observe(document.documentElement, {
		childList: true,
		subtree: true,
	});
	configureSidebarHeader();
})();
