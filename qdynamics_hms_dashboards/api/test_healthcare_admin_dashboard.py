import unittest
from unittest.mock import MagicMock, patch

import frappe
from frappe.utils import get_datetime, get_first_day, getdate, nowdate

from qdynamics_hms_dashboards.api.healthcare_admin_dashboard import (
	_comparison,
	_count,
	_get_attention,
	_get_bed_occupancy,
	_get_paid_invoice_value,
	_get_trend_series,
	_normalize_dates,
	_require_dashboard_access,
	_sum,
	get_dashboard,
)


class TestHealthcareAdminDashboard(unittest.TestCase):
	def test_default_range_is_current_month(self):
		start, end = _normalize_dates()

		self.assertEqual(start, get_first_day(getdate(nowdate())))
		self.assertEqual(end, getdate(nowdate()))

	def test_range_preserves_valid_dates(self):
		start, end = _normalize_dates("2026-03-04", "2026-03-19")

		self.assertEqual(start, getdate("2026-03-04"))
		self.assertEqual(end, getdate("2026-03-19"))

	def test_appointments_created_counts_all_statuses_in_selected_range(self):
		start, end = getdate("2026-03-04"), getdate("2026-03-19")
		with (
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._require_dashboard_access"),
			patch(
				"qdynamics_hms_dashboards.api.healthcare_admin_dashboard._normalize_dates",
				return_value=(start, end),
			),
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._count") as count,
			patch(
				"qdynamics_hms_dashboards.api.healthcare_admin_dashboard._sum",
				return_value={"value": 0.0, "restricted": False},
			),
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._get_paid_invoice_value"),
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._get_patient_footfall"),
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._get_bed_occupancy"),
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._get_attention"),
		):
			result = get_dashboard("2026-03-04", "2026-03-19")

		count.assert_any_call(
			"Patient Appointment",
			{
				"creation": [
					"between",
					[get_datetime("2026-03-04 00:00:00"), get_datetime("2026-03-19 23:59:59")],
				],
			},
		)
		count.assert_any_call(
			"Lab Test",
			{"date": ["between", [start, end]]},
		)
		count.assert_any_call(
			"Patient Appointment",
			{
				"creation": [
					"between",
					[get_datetime("2026-02-16 00:00:00"), get_datetime("2026-03-03 23:59:59")],
				],
			},
		)
		self.assertIn("appointments", result["trends"])
		self.assertIn("outstanding", result["trends"])
		self.assertIn("overdue", result["trends"])

	def test_range_rejects_reversed_dates(self):
		with self.assertRaises(frappe.ValidationError):
			_normalize_dates("2026-03-20", "2026-03-19")

	def test_range_rejects_invalid_date(self):
		with self.assertRaises(frappe.ValidationError):
			_normalize_dates("not-a-date", "2026-03-19")

	def test_count_does_not_query_when_read_permission_is_missing(self):
		with (
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._can_read", return_value=False),
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard.frappe.qb.get_query") as get_query,
		):
			result = _count("Patient", {})

		self.assertEqual(result, {"value": None, "restricted": True})
		get_query.assert_not_called()

	def test_paid_bill_value_sums_paid_amount(self):
		query = MagicMock()
		query.run.return_value = [frappe._dict(total=1250.50)]

		with (
			patch(
				"qdynamics_hms_dashboards.api.healthcare_admin_dashboard._can_read",
				side_effect=lambda doctype: doctype == "Healthcare Service Unit",
			),
			patch(
				"qdynamics_hms_dashboards.api.healthcare_admin_dashboard.frappe.qb.get_query",
				return_value=query,
			),
		):
			result = _sum("Sales Invoice", "paid_amount", {})

		self.assertEqual(result, {"value": 1250.5, "restricted": False})

	def test_paid_bill_value_uses_grand_total_minus_outstanding_amount(self):
		query = MagicMock()
		query.run.return_value = [frappe._dict(total=2000)]

		with (
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._can_read", return_value=True),
			patch(
				"qdynamics_hms_dashboards.api.healthcare_admin_dashboard.frappe.qb.get_query",
				return_value=query,
			),
		):
			result = _get_paid_invoice_value({})

		self.assertEqual(result, {"value": 2000.0, "restricted": False})

	def test_bed_occupancy_calculates_total_and_percent(self):
		query = MagicMock()
		query.groupby.return_value.run.return_value = [
			frappe._dict(occupancy_status="Occupied", count=3),
			frappe._dict(occupancy_status="Vacant", count=1),
		]

		with (
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._can_read", return_value=True),
			patch(
				"qdynamics_hms_dashboards.api.healthcare_admin_dashboard.frappe.qb.get_query",
				return_value=query,
			),
		):
			result = _get_bed_occupancy()

		self.assertEqual(result["total"], 4)
		self.assertEqual(result["occupied"], 3)
		self.assertEqual(result["availableBeds"], 1)
		self.assertEqual(result["occupancyPercent"], 75)

	def test_bed_board_includes_service_unit_type(self):
		count_query = MagicMock()
		count_query.groupby.return_value.run.return_value = []
		bed_query = MagicMock()
		bed_query.run.return_value = [
			frappe._dict(name="GW-Bed-04", service_unit_type="General Ward"),
		]
		occupant_query = MagicMock()
		occupant_query.run.return_value = []

		with (
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._can_read", return_value=True),
			patch(
				"qdynamics_hms_dashboards.api.healthcare_admin_dashboard.frappe.qb.get_query",
				side_effect=[count_query, bed_query, occupant_query],
			) as get_query,
		):
			result = _get_bed_occupancy()

		self.assertEqual(result["beds"][0]["service_unit_type"], "General Ward")
		get_query.assert_any_call(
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
		)

	def test_attention_only_includes_draft_lab_tests_with_assigned_practitioner(self):
		start, end = getdate("2026-03-01"), getdate("2026-03-31")
		with (
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard.nowdate", return_value="2026-03-20"),
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._get_rows", return_value=[]) as get_rows,
		):
			_get_attention(start, end)

		get_rows.assert_any_call(
			"Lab Test",
			["name", "patient_name", "lab_test_name", "status", "expected_result_date", "practitioner_name"],
			{"date": ["between", [start, end]], "status": "Draft"},
			order_by="expected_result_date asc",
		)

	def test_comparison_handles_zero_previous_period_and_restricted_metrics(self):
		result = _comparison(
			{"value": 3, "restricted": False},
			{"value": 0, "restricted": False},
		)
		self.assertEqual(result["changePercent"], None)
		self.assertEqual(result["current"], 3)
		self.assertTrue(
			_comparison(
				{"value": None, "restricted": True},
				{"value": 3, "restricted": False},
			)["restricted"]
		)

	def test_trend_series_groups_daily_values_into_seven_period_buckets(self):
		start, end = getdate("2026-03-01"), getdate("2026-03-14")
		query = MagicMock()
		query.groupby.return_value.orderby.return_value.run.return_value = [
			frappe._dict(date=getdate("2026-03-01"), value=1),
			frappe._dict(date=getdate("2026-03-03"), value=2),
			frappe._dict(date=getdate("2026-03-14"), value=3),
		]

		with (
			patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard._can_read", return_value=True),
			patch(
				"qdynamics_hms_dashboards.api.healthcare_admin_dashboard.frappe.qb.get_query",
				return_value=query,
			),
		):
			series = _get_trend_series(
				"Patient Appointment",
				"creation",
				{},
				start,
				end,
			)

		self.assertEqual(len(series), 7)
		self.assertEqual([point["value"] for point in series], [1, 2, 0, 0, 0, 0, 3])
		self.assertEqual(series[0]["startDate"], "2026-03-01")
		self.assertEqual(series[-1]["endDate"], "2026-03-14")

	def test_admin_role_can_access_dashboard(self):
		with patch("qdynamics_hms_dashboards.api.healthcare_admin_dashboard.frappe.get_roles", return_value=["Admin"]):
			_require_dashboard_access()

	def test_healthcare_administrator_role_is_denied(self):
		with patch(
			"qdynamics_hms_dashboards.api.healthcare_admin_dashboard.frappe.get_roles",
			return_value=["Healthcare Administrator"],
		):
			with self.assertRaises(frappe.PermissionError):
				_require_dashboard_access()

