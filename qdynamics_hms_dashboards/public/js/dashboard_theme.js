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

(() => {
	const LANGUAGE_LABELS = {
		en: __("English"),
		kn: __("Kannada"),
		hi: __("Hindi"),
		ta: __("Tamil"),
		te: __("Telugu"),
	};
	let translatorSettings = null;

	const syncTranslatorLanguage = () => {
		if (!translatorSettings) return;

		let language = translatorSettings.default_language;
		try {
			const storedLanguage = window.localStorage.getItem("desk_auto_translate_language");
			if (storedLanguage && translatorSettings.languages.includes(storedLanguage)) {
				language = storedLanguage;
			}
		} catch (error) {
			console.error("Could not read the selected translator language.", error);
		}

		const label = LANGUAGE_LABELS[language] || language;
		document.querySelectorAll(".qdh-translator-label").forEach((element) => {
			element.textContent = label;
		});
		document.querySelectorAll(".qdh-translator-button").forEach((button) => {
			const accessibleLabel = `${__("Language")}: ${label}`;
			button.setAttribute("aria-label", accessibleLabel);
			button.setAttribute("title", accessibleLabel);
		});
	};

	const setTranslatorAvailability = (settings) => {
		translatorSettings = settings;
		const enabled = !!settings?.enabled;
		window.__QDH_TRANSLATOR_ENABLED__ = enabled;
		document.querySelectorAll(".qdh-translator-control").forEach((control) => {
			control.hidden = !enabled;
		});
		syncTranslatorLanguage();
	};

	if (window.jQuery) {
		window.jQuery(document).on("hidden.bs.modal", ".modal", (event) => {
			if (event.target instanceof Element && event.target.querySelector(".dat-translator-dialog")) {
				syncTranslatorLanguage();
			}
		});
	}

	if (typeof window.frappe?.call === "function") {
		window.frappe.call({
			method: "custom_login.api.translator.get_settings",
			callback: (response) => setTranslatorAvailability(response.message),
			error: (error) => {
				console.error("Could not load dashboard translator settings.", error);
				setTranslatorAvailability(null);
			},
		});
	} else {
		console.error("Could not load dashboard translator settings: Frappe call is unavailable.");
		setTranslatorAvailability(null);
	}

	document.addEventListener("click", (event) => {
		if (!(event.target instanceof Element)) return;
		if (!event.target.closest(".qdh-translator-control")) return;

		event.preventDefault();
		const menuItems = window.frappe?.pages?.desktop?.desktop_page?.desktop_menu_items;
		let translator = menuItems?.find((item) => item.label === __("Translator"));
		if (!translator && window.jQuery) {
			// Reuse custom_login's existing hook to retrieve its private Translator action.
			const receiver = {
				add_menu_item: (item) => {
					if (item.label === __("Translator")) translator = item;
				},
			};
			window.jQuery(document).trigger("desktop_screen.dat-auto-translate", {
				desktop: receiver,
			});
		}
		const openTranslator = translator?.onClick || translator?.onclick;
		if (typeof openTranslator !== "function") {
			console.error("Could not open translator: the existing Translator menu action is unavailable.");
			window.frappe?.show_alert?.({
				message: __("Translator is unavailable. Please reload the desk and try again."),
				indicator: "orange",
			});
			return;
		}

		openTranslator();
	});
})();
