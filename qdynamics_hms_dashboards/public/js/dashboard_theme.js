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
})();
