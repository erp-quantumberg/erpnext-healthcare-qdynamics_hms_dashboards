from datetime import timedelta

import frappe
from frappe import _
from frappe.query_builder.functions import Count, Date, Sum
from frappe.utils import get_datetime, get_first_day, getdate, nowdate


ADMIN_ROLES = {"Admin"}


def _require_dashboard_access():
	roles = set(frappe.get_roles())
	if frappe.session.user == "Guest" or not roles.intersection(ADMIN_ROLES):
		frappe.throw(_("You do not have permission to access the Healthcare Admin Dashboard."), frappe.PermissionError)


def _normalize_dates(start_date=None, end_date=None):
	today = getdate(nowdate())

	def parse_date(value, fallback):
		if not value:
			return fallback

		try:
			return getdate(value)
		except (TypeError, ValueError):
			frappe.throw(_("Invalid date: {0}").format(value), frappe.ValidationError)

	start = parse_date(start_date, get_first_day(today))
	end = parse_date(end_date, today)

	if start > end:
		frappe.throw(_("Start Date cannot be later than End Date."), frappe.ValidationError)

	return start, end


def _can_read(doctype):
	return frappe.has_permission(doctype, "read")


def _count(doctype, filters):
	if not _can_read(doctype):
		return {"value": None, "restricted": True}

	table = frappe.qb.DocType(doctype)
	rows = frappe.qb.get_query(
		doctype,
		fields=[Count(table.name).as_("count")],
		filters=filters,
		ignore_permissions=False,
	).run(as_dict=True)
	return {"value": rows[0].count if rows else 0, "restricted": False}


def _sum(doctype, fieldname, filters):
	if not _can_read(doctype):
		return {"value": None, "restricted": True}

	table = frappe.qb.DocType(doctype)
	field = getattr(table, fieldname)
	rows = frappe.qb.get_query(
		doctype,
		fields=[Sum(field).as_("total")],
		filters=filters,
		ignore_permissions=False,
	).run(as_dict=True)
	total = rows[0].total if rows and rows[0].total is not None else 0
	return {"value": float(total), "restricted": False}


def _get_paid_invoice_value(filters):
	if not _can_read("Sales Invoice"):
		return {"value": None, "restricted": True}

	invoice = frappe.qb.DocType("Sales Invoice")
	paid_value = invoice.grand_total - invoice.outstanding_amount
	rows = frappe.qb.get_query(
		"Sales Invoice",
		fields=[Sum(paid_value).as_("total")],
		filters=filters,
		ignore_permissions=False,
	).run(as_dict=True)
	total = rows[0].total if rows and rows[0].total is not None else 0
	return {"value": float(total), "restricted": False}


def _get_rows(doctype, fields, filters, *, limit=5, order_by=None):
	if not _can_read(doctype):
		return None

	return frappe.qb.get_query(
		doctype,
		fields=fields,
		filters=filters,
		order_by=order_by,
		limit=limit,
		ignore_permissions=False,
	).run(as_dict=True)


def _comparison(current, previous, series=None):
	if current["restricted"] or previous["restricted"]:
		return {"restricted": True, "current": None, "previous": None, "changePercent": None, "series": []}

	current_value = current["value"] or 0
	previous_value = previous["value"] or 0
	change_percent = round((current_value - previous_value) / previous_value * 100, 1) if previous_value else None
	return {
		"restricted": False,
		"current": current_value,
		"previous": previous_value,
		"changePercent": change_percent,
		"series": series or [],
	}


def _get_trend_series(doctype, date_field, filters, start, end, *, sum_field=None, paid_value=False):
	if not _can_read(doctype):
		return []

	table = frappe.qb.DocType(doctype)
	date_expression = Date(getattr(table, date_field))
	if paid_value:
		value_expression = table.grand_total - table.outstanding_amount
		aggregate = Sum(value_expression)
	elif sum_field:
		aggregate = Sum(getattr(table, sum_field))
	else:
		aggregate = Count(table.name)

	rows = (
		frappe.qb.get_query(
			doctype,
			fields=[date_expression.as_("date"), aggregate.as_("value")],
			filters=filters,
			ignore_permissions=False,
		)
		.groupby(date_expression)
		.orderby(date_expression)
		.run(as_dict=True)
	)
	daily_values = {getdate(row.date): float(row.value or 0) for row in rows}
	period_days = (end - start).days + 1
	bucket_count = min(7, period_days)
	series = []
	for index in range(bucket_count):
		bucket_start = start + timedelta(days=(index * period_days) // bucket_count)
		bucket_end = start + timedelta(days=((index + 1) * period_days) // bucket_count - 1)
		value = sum(
			count for day, count in daily_values.items()
			if bucket_start <= day <= bucket_end
		)
		series.append({
			"startDate": bucket_start.isoformat(),
			"endDate": bucket_end.isoformat(),
			"value": value,
		})
	return series


def _get_patient_footfall(start, end):
	if not _can_read("Patient"):
		return {"available": False, "restricted": True, "points": []}

	patient = frappe.qb.DocType("Patient")
	day = Date(patient.creation)
	query = frappe.qb.get_query(
		"Patient",
		fields=[day.as_("date"), Count(patient.name).as_("count")],
		filters={
			"creation": [
				"between",
				[get_datetime(f"{start} 00:00:00"), get_datetime(f"{end} 23:59:59")],
			]
		},
		ignore_permissions=False,
	)
	points = query.groupby(day).orderby(day).run(as_dict=True)

	return {
		"available": True,
		"restricted": False,
		"points": [{"date": str(row.date), "count": row.count} for row in points],
	}


def _get_bed_occupancy():
	if not _can_read("Healthcare Service Unit"):
		return {
			"available": False,
			"restricted": True,
			"total": None,
			"occupied": None,
			"availableBeds": None,
			"occupancyPercent": None,
		}

	service_unit = frappe.qb.DocType("Healthcare Service Unit")
	query = frappe.qb.get_query(
		"Healthcare Service Unit",
		fields=[service_unit.occupancy_status, Count(service_unit.name).as_("count")],
		filters={"is_group": 0, "inpatient_occupancy": 1},
		ignore_permissions=False,
	)
	rows = query.groupby(service_unit.occupancy_status).run(as_dict=True)
	counts = {row.occupancy_status: row.count for row in rows}
	total = sum(counts.values())
	occupied = counts.get("Occupied", 0)
	available = counts.get("Vacant", 0)
	board = None
	if _can_read("Inpatient Record"):
		board_rows = frappe.qb.get_query(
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
			ignore_permissions=False,
		).run(as_dict=True)
		occupants = frappe.qb.get_query(
			"Inpatient Occupancy",
			fields=["parent", "service_unit"],
			filters={"left": 0},
			ignore_permissions=False,
			parent_doctype="Inpatient Record",
		).run(as_dict=True)
		occupants_by_bed = {row.service_unit: row.parent for row in occupants}
		board = [
			{**row, "inpatient_record": occupants_by_bed.get(row.name)}
			for row in board_rows
		]

	return {
		"available": True,
		"restricted": False,
		"total": total,
		"occupied": occupied,
		"availableBeds": available,
		"occupancyPercent": round(occupied / total * 100) if total else 0,
		"liveSnapshot": True,
		"beds": board,
	}


def _get_attention(start, end):
	today = getdate(nowdate())
	lab_tests = _get_rows(
		"Lab Test",
		["name", "patient_name", "lab_test_name", "status", "expected_result_date", "practitioner_name"],
		{
			"date": ["between", [start, end]],
			"status": "Draft",
		},
		order_by="expected_result_date asc",
	)
	if lab_tests is not None:
		for test in lab_tests:
			due_date = getdate(test.expected_result_date) if test.expected_result_date else None
			test["overdue_days"] = max((today - due_date).days, 0) if due_date else 0
			test["priority"] = _("Overdue") if due_date and due_date < today else _("Pending")

	overdue_bills = _get_rows(
		"Sales Invoice",
		["name", "customer_name", "due_date", "outstanding_amount"],
		{
			"docstatus": 1,
			"is_return": 0,
			"posting_date": ["between", [start, end]],
			"due_date": ["<", today],
			"outstanding_amount": [">", 0],
		},
		order_by="due_date asc",
	)

	return {
		"pendingLabTests": lab_tests,
		"overdueBills": overdue_bills,
	}


@frappe.whitelist()
def get_dashboard(start_date=None, end_date=None):
	_require_dashboard_access()
	start, end = _normalize_dates(start_date, end_date)
	date_range = {"startDate": start.isoformat(), "endDate": end.isoformat()}
	appointment_created_range = [
		"between",
		[get_datetime(f"{start} 00:00:00"), get_datetime(f"{end} 23:59:59")],
	]
	today = getdate(nowdate())
	period_days = (end - start).days + 1
	previous_start = start - timedelta(days=period_days)
	previous_end = start - timedelta(days=1)
	previous_date_range = ["between", [previous_start, previous_end]]
	previous_datetime_range = [
		"between",
		[get_datetime(f"{previous_start} 00:00:00"), get_datetime(f"{previous_end} 23:59:59")],
	]
	selected_datetime_range = [
		"between",
		[get_datetime(f"{start} 00:00:00"), get_datetime(f"{end} 23:59:59")],
	]
	financial_filters = {"posting_date": ["between", [start, end]], "docstatus": 1, "is_return": 0}
	previous_financial_filters = {"posting_date": previous_date_range, "docstatus": 1, "is_return": 0}
	overdue_filters = {
		**financial_filters,
		"due_date": ["<", today],
		"outstanding_amount": [">", 0],
	}
	previous_overdue_filters = {
		**previous_financial_filters,
		"due_date": ["<", today],
		"outstanding_amount": [">", 0],
	}
	admission_filters = {
		"admitted_datetime": selected_datetime_range,
		"status": ["!=", "Cancelled"],
	}
	laboratory_filters = {
		"date": ["between", [start, end]],
	}
	previous_admission_filters = {
		"admitted_datetime": previous_datetime_range,
		"status": ["!=", "Cancelled"],
	}
	previous_laboratory_filters = {
		"date": previous_date_range,
	}
	admissions = _count("Inpatient Record", admission_filters)
	laboratory_visits = _count("Lab Test", laboratory_filters)
	paid_bills = _get_paid_invoice_value(financial_filters)
	appointments_created = _count("Patient Appointment", {"creation": appointment_created_range})
	outstanding_balance = _sum("Sales Invoice", "outstanding_amount", financial_filters)
	overdue_balance = _sum("Sales Invoice", "outstanding_amount", overdue_filters)
	today_appointment_filters = {
		"appointment_date": today,
		"status": ["not in", ["Cancelled", "No Show", "Closed"]],
	}
	today_admission_filters = {
		"scheduled_date": today,
		"status": ["in", ["Admission Scheduled", "Admitted"]],
	}
	today_discharge_filters = {
		"expected_discharge": today,
		"status": ["in", ["Admitted", "Discharge Scheduled"]],
	}

	return {
		"dateRange": date_range,
		"kpis": {
			"opdVisits": appointments_created,
			"ipdAdmissions": admissions,
			"laboratoryVisits": laboratory_visits,
			"bills": paid_bills,
			"outstanding": outstanding_balance,
			"overdue": overdue_balance,
		},
		"trends": {
			"appointments": _comparison(
				appointments_created,
				_count("Patient Appointment", {"creation": previous_datetime_range}),
				_get_trend_series(
					"Patient Appointment", "creation", {"creation": appointment_created_range}, start, end
				),
			),
			"admissions": _comparison(
				admissions,
				_count("Inpatient Record", previous_admission_filters),
				_get_trend_series(
					"Inpatient Record", "admitted_datetime", admission_filters, start, end
				),
			),
			"laboratory": _comparison(
				laboratory_visits,
				_count("Lab Test", previous_laboratory_filters),
				_get_trend_series("Lab Test", "date", laboratory_filters, start, end),
			),
			"billing": _comparison(
				paid_bills,
				_get_paid_invoice_value(previous_financial_filters),
				_get_trend_series(
					"Sales Invoice",
					"posting_date",
					financial_filters,
					start,
					end,
					paid_value=True,
				),
			),
			"outstanding": _comparison(
				outstanding_balance,
				_sum("Sales Invoice", "outstanding_amount", previous_financial_filters),
				_get_trend_series(
					"Sales Invoice",
					"posting_date",
					financial_filters,
					start,
					end,
					sum_field="outstanding_amount",
				),
			),
			"overdue": _comparison(
				overdue_balance,
				_sum("Sales Invoice", "outstanding_amount", previous_overdue_filters),
				_get_trend_series(
					"Sales Invoice",
					"posting_date",
					overdue_filters,
					start,
					end,
					sum_field="outstanding_amount",
				),
			),
			"bedOccupancy": {"liveSnapshot": True, "periodComparisonAvailable": False},
		},
		"operations": {
			"todayAppointments": {
				"count": _count("Patient Appointment", today_appointment_filters),
				"items": _get_rows(
					"Patient Appointment",
					["name", "patient", "patient_name", "appointment_date", "appointment_time", "status"],
					today_appointment_filters,
					limit=8,
					order_by="appointment_time asc",
				),
			},
			"todayAdmissions": {
				"count": _count("Inpatient Record", today_admission_filters),
				"items": _get_rows(
					"Inpatient Record",
					["name", "patient", "patient_name", "status", "scheduled_date", "medical_department"],
					today_admission_filters,
					limit=8,
					order_by="scheduled_date asc",
				),
			},
			"todayDischarges": {
				"count": _count("Inpatient Record", today_discharge_filters),
				"items": _get_rows(
					"Inpatient Record",
					["name", "patient", "patient_name", "status", "expected_discharge", "medical_department"],
					today_discharge_filters,
					limit=8,
					order_by="expected_discharge asc",
				),
			},
		},
		"patientFootfall": _get_patient_footfall(start, end),
		"bedOccupancy": _get_bed_occupancy(),
		"attention": _get_attention(start, end),
	}
