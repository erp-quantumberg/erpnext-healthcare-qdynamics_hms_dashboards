import frappe
from frappe import _
from frappe.query_builder.functions import Count
from frappe.utils import get_datetime, getdate, nowdate


LABORATORY_ROLES = {"Laboratory"}
COMPLETED_LAB_STATUSES = ["Completed", "Approved"]
PENDING_SAMPLE_STATUSES = ["Pending", "Partly Collected"]
COLLECTED_SAMPLE_STATUSES = ["Partly Collected", "Collected"]


def _require_dashboard_access():
	roles = set(frappe.get_roles())
	if frappe.session.user == "Guest" or not roles.intersection(LABORATORY_ROLES):
		frappe.throw(_("You do not have permission to access the Laboratory Dashboard."), frappe.PermissionError)


def _normalize_dates(start_date=None, end_date=None):
	today = getdate(nowdate())

	def parse_date(value):
		if not value:
			return today
		try:
			return getdate(value)
		except (TypeError, ValueError):
			frappe.throw(_("Invalid date: {0}").format(value), frappe.ValidationError)

	start = parse_date(start_date)
	end = parse_date(end_date)
	if start > end:
		frappe.throw(_("Start Date cannot be later than End Date."), frappe.ValidationError)

	return start, end


def _count(doctype, filters):
	if not frappe.has_permission(doctype, "read"):
		return {"value": None, "restricted": True}

	table = frappe.qb.DocType(doctype)
	rows = frappe.qb.get_query(
		doctype,
		fields=[Count(table.name).as_("count")],
		filters=filters,
		ignore_permissions=False,
	).run(as_dict=True)
	return {"value": rows[0].count if rows else 0, "restricted": False}


def _get_rows(doctype, fields, filters, order_by, limit=8):
	if not frappe.has_permission(doctype, "read"):
		return None

	return frappe.qb.get_query(
		doctype,
		fields=fields,
		filters=filters,
		order_by=order_by,
		limit=limit,
		ignore_permissions=False,
	).run(as_dict=True)


def _get_lab_statuses(date_filter):
	if not frappe.has_permission("Lab Test", "read"):
		return {"restricted": True, "statuses": None}

	lab_test = frappe.qb.DocType("Lab Test")
	rows = frappe.qb.get_query(
		"Lab Test",
		fields=[lab_test.status, Count(lab_test.name).as_("count")],
		filters={"date": date_filter},
		ignore_permissions=False,
	).groupby(lab_test.status).run(as_dict=True)
	return {
		"restricted": False,
		"statuses": [{"status": row.status, "count": row.count} for row in rows],
	}


@frappe.whitelist()
def get_dashboard(start_date=None, end_date=None):
	_require_dashboard_access()
	start, end = _normalize_dates(start_date, end_date)
	today = getdate(nowdate())
	date_filter = ["between", [start, end]]
	datetime_filter = [
		"between",
		[get_datetime(f"{start} 00:00:00"), get_datetime(f"{end} 23:59:59")],
	]
	lab_date_filters = {"date": date_filter}
	pending_result_filters = {"status": "Draft"}
	completed_report_filters = {
		"date": date_filter,
		"status": ["in", COMPLETED_LAB_STATUSES],
	}
	collected_sample_filters = {
		"collected_time": datetime_filter,
		"status": ["in", COLLECTED_SAMPLE_STATUSES],
	}
	pending_sample_filters = {"status": ["in", PENDING_SAMPLE_STATUSES]}
	lab_test_count = _count("Lab Test", lab_date_filters)
	pending_result_count = _count("Lab Test", pending_result_filters)
	completed_report_count = _count("Lab Test", completed_report_filters)
	collected_sample_count = _count("Sample Collection", collected_sample_filters)
	pending_sample_count = _count("Sample Collection", pending_sample_filters)

	pending_results = _get_rows(
		"Lab Test",
		[
			"name",
			"patient",
			"patient_name",
			"lab_test_name",
			"status",
			"date",
			"expected_result_date",
			"expected_result_time",
			"practitioner_name",
		],
		pending_result_filters,
		"expected_result_date asc, expected_result_time asc",
	)
	if pending_results is not None:
		for test in pending_results:
			due_date = getdate(test.expected_result_date) if test.expected_result_date else None
			test["overdue_days"] = max((today - due_date).days, 0) if due_date else 0
			test["priority"] = (
				_("Overdue")
				if due_date and due_date < today
				else _("Due today")
				if due_date == today
				else _("Pending")
			)

	return {
		"dateRange": {"startDate": start.isoformat(), "endDate": end.isoformat()},
		"kpis": {
			"labTests": lab_test_count,
			"pendingResults": pending_result_count,
			"completedReports": completed_report_count,
			"samplesCollected": collected_sample_count,
		},
		"labStatuses": _get_lab_statuses(date_filter),
		"operations": {
			"pendingResults": {
				"count": pending_result_count,
				"items": pending_results,
			},
			"pendingSamples": {
				"count": pending_sample_count,
				"items": _get_rows(
					"Sample Collection",
					["name", "patient", "patient_name", "status", "creation", "collected_by"],
					pending_sample_filters,
					"creation asc",
				),
			},
			"recentTests": {
				"count": lab_test_count,
				"items": _get_rows(
					"Lab Test",
					["name", "patient", "patient_name", "lab_test_name", "status", "date", "time"],
					lab_date_filters,
					"date desc, time desc",
				),
			},
		},
	}
