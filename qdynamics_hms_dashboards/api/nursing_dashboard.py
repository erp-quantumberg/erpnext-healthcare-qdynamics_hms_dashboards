import frappe
from frappe import _
from frappe.query_builder.functions import Count
from frappe.utils import get_datetime, getdate, now_datetime, nowdate


NURSING_ROLES = {"Nursing"}
ACTIVE_INPATIENT_STATUSES = ["Admission Scheduled", "Admitted", "Discharge Scheduled"]
FOLLOW_UP_LAB_STATUSES = ["Draft"]
ACTIVE_TASK_STATUSES = ["Draft", "Requested", "Received", "Accepted", "Ready", "In Progress", "On Hold", "Missed"]


def _require_dashboard_access():
	roles = set(frappe.get_roles())
	if frappe.session.user == "Guest" or not roles.intersection(NURSING_ROLES):
		frappe.throw(_("You do not have permission to access the Nursing Station Dashboard."), frappe.PermissionError)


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


def _get_rows(doctype, fields, filters, order_by):
	if not frappe.has_permission(doctype, "read"):
		return None

	return frappe.qb.get_query(
		doctype,
		fields=fields,
		filters=filters,
		order_by=order_by,
		limit=8,
		ignore_permissions=False,
	).run(as_dict=True)


def _get_nursing_tasks(filters):
	if not frappe.has_permission("Nursing Task", "read"):
		return None

	tasks = frappe.qb.get_query(
		"Nursing Task",
		fields=["name", "patient", "patient_name", "title", "activity", "user", "date", "status", "requested_end_time", "mandatory"],
		filters=filters,
		order_by="requested_end_time asc, date asc",
		limit=8,
		ignore_permissions=False,
	).run(as_dict=True)
	now = get_datetime(now_datetime())
	for task in tasks:
		due = get_datetime(task.requested_end_time) if task.requested_end_time else None
		task["overdue_minutes"] = max(int((now - due).total_seconds() // 60), 0) if due else 0
		task["priority"] = _("High") if task.mandatory else _("Routine")
	return tasks


def _get_bed_board():
	if not frappe.has_permission("Healthcare Service Unit", "read"):
		return {"restricted": True, "beds": None}

	beds = frappe.qb.get_query(
		"Healthcare Service Unit",
		fields=[
			"name",
			"healthcare_service_unit_name",
			"parent_healthcare_service_unit",
			"service_unit_type",
			"occupancy_status",
		],
		filters={"is_group": 0, "inpatient_occupancy": 1},
		order_by="parent_healthcare_service_unit asc, healthcare_service_unit_name asc",
		limit=1000,
		ignore_permissions=False,
	).run(as_dict=True)
	occupants_by_bed = {}
	if frappe.has_permission("Inpatient Record", "read"):
		occupants = frappe.qb.get_query(
			"Inpatient Occupancy",
			fields=["parent", "service_unit"],
			filters={"left": 0},
			ignore_permissions=False,
			parent_doctype="Inpatient Record",
		).run(as_dict=True)
		occupants_by_bed = {row.service_unit: row.parent for row in occupants}
	for bed in beds:
		bed["inpatient_record"] = occupants_by_bed.get(bed.name)
	return {"restricted": False, "beds": beds}


@frappe.whitelist()
def get_dashboard(start_date=None, end_date=None):
	_require_dashboard_access()
	start, end = _normalize_dates(start_date, end_date)
	date_filter = ["between", [start, end]]

	ward_filters = {"is_group": 0, "inpatient_occupancy": 1}
	today = getdate(nowdate())
	patient_filters = {
		"creation": [
			"between",
			[get_datetime(f"{start} 00:00:00"), get_datetime(f"{end} 23:59:59")],
		]
	}
	checklist_filters = {"disabled": 0}
	inpatient_filters = {"status": ["in", ACTIVE_INPATIENT_STATUSES]}
	today_task_filters = {
		"date": today,
		"docstatus": ["<", 2],
		"status": ["in", ACTIVE_TASK_STATUSES],
	}
	doctor_order_filters = {
		"encounter_date": date_filter,
		"docstatus": 0,
	}
	lab_report_filters = {
		"date": date_filter,
		"status": ["in", FOLLOW_UP_LAB_STATUSES],
	}

	return {
		"dateRange": {"startDate": start.isoformat(), "endDate": end.isoformat()},
		"kpis": {
			"wards": _count("Healthcare Service Unit", ward_filters),
			"nursingTasks": _count("Nursing Task", today_task_filters),
			"patients": _count("Patient", patient_filters),
			"checklists": _count("Nursing Checklist Template", checklist_filters),
			"admissions": _count(
				"Inpatient Record",
				{
					"status": ["!=", "Cancelled"],
					"admitted_datetime": [
						"between",
						[get_datetime(f"{start} 00:00:00"), get_datetime(f"{end} 23:59:59")],
					],
				},
			),
			"discharges": _count(
				"Inpatient Record",
				{
					"status": "Discharged",
					"discharge_datetime": [
						"between",
						[get_datetime(f"{start} 00:00:00"), get_datetime(f"{end} 23:59:59")],
					],
				},
			),
		},
		"operations": {
			"nursingTasks": {
				"count": _count("Nursing Task", today_task_filters),
				"items": _get_nursing_tasks(today_task_filters),
			},
			"bedBoard": _get_bed_board(),
			"inpatients": {
				"count": _count("Inpatient Record", inpatient_filters),
				"items": _get_rows(
					"Inpatient Record",
					["name", "patient_name", "status", "scheduled_date", "expected_discharge", "medical_department"],
					inpatient_filters,
					"scheduled_date asc",
				),
			},
			"doctorOrders": {
				"count": _count("Patient Encounter", doctor_order_filters),
				"items": _get_rows(
					"Patient Encounter",
					[
						"name",
						"patient_name",
						"practitioner_name",
						"encounter_date",
						"encounter_time",
						"status",
					],
					doctor_order_filters,
					"encounter_date desc, encounter_time desc",
				),
			},
			"labReports": {
				"count": _count("Lab Test", lab_report_filters),
				"items": _get_rows(
					"Lab Test",
					["name", "patient_name", "lab_test_name", "status", "expected_result_date"],
					lab_report_filters,
					"expected_result_date asc",
				),
			},
		},
	}
