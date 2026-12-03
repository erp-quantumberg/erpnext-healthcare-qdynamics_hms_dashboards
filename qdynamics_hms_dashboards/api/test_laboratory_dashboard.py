import unittest
from unittest.mock import patch

import frappe
from frappe.utils import getdate

from qdynamics_hms_dashboards.api.laboratory_dashboard import (
	_count,
	_normalize_dates,
	_require_dashboard_access,
	get_dashboard,
)


class TestLaboratoryDashboard(unittest.TestCase):
	def test_laboratory_user_role_can_access_dashboard(self):
		with patch(
			"qdynamics_hms_dashboards.api.laboratory_dashboard.frappe.get_roles",
			return_value=["Laboratory"],
		):
			_require_dashboard_access()

	def test_laboratory_user_role_alone_is_denied(self):
		with patch(
			"qdynamics_hms_dashboards.api.laboratory_dashboard.frappe.get_roles",
			return_value=["Laboratory User"],
		):
			with self.assertRaises(frappe.PermissionError):
				_require_dashboard_access()

	def test_non_laboratory_role_is_denied(self):
		with patch(
			"qdynamics_hms_dashboards.api.laboratory_dashboard.frappe.get_roles",
			return_value=["Doctor"],
		):
			with self.assertRaises(frappe.PermissionError):
				_require_dashboard_access()

	def test_date_range_rejects_reversed_dates(self):
		with self.assertRaises(frappe.ValidationError):
			_normalize_dates("2026-03-20", "2026-03-19")

	def test_count_does_not_query_without_read_permission(self):
		with (
			patch("qdynamics_hms_dashboards.api.laboratory_dashboard.frappe.has_permission", return_value=False),
			patch("qdynamics_hms_dashboards.api.laboratory_dashboard.frappe.qb.get_query") as get_query,
		):
			result = _count("Lab Test", {})

		self.assertEqual(result, {"value": None, "restricted": True})
		get_query.assert_not_called()

	def test_dashboard_scopes_metrics_and_marks_overdue_draft_tests(self):
		start, end, today = (
			getdate("2026-03-01"),
			getdate("2026-03-20"),
			getdate("2026-03-20"),
		)
		pending_test = frappe._dict(
			name="LAB-001",
			patient="PAT-001",
			patient_name="Test Patient",
			lab_test_name="CBC",
			status="Draft",
			date=getdate("2026-03-01"),
			expected_result_date=getdate("2026-03-18"),
			expected_result_time=None,
			practitioner_name="Dr. Test",
		)
		with (
			patch("qdynamics_hms_dashboards.api.laboratory_dashboard._require_dashboard_access"),
			patch(
				"qdynamics_hms_dashboards.api.laboratory_dashboard._normalize_dates",
				return_value=(start, end),
			),
			patch("qdynamics_hms_dashboards.api.laboratory_dashboard.nowdate", return_value=today.isoformat()),
			patch(
				"qdynamics_hms_dashboards.api.laboratory_dashboard._count",
				return_value={"value": 1, "restricted": False},
			) as count,
			patch(
				"qdynamics_hms_dashboards.api.laboratory_dashboard._get_rows",
				side_effect=[[pending_test], [], []],
			) as get_rows,
			patch(
				"qdynamics_hms_dashboards.api.laboratory_dashboard._get_lab_statuses",
				return_value={"restricted": False, "statuses": []},
			),
		):
			result = get_dashboard("2026-03-01", "2026-03-20")

		count.assert_any_call("Lab Test", {"date": ["between", [start, end]]})
		count.assert_any_call("Lab Test", {"status": "Draft"})
		count.assert_any_call(
			"Lab Test",
			{"date": ["between", [start, end]], "status": ["in", ["Completed", "Approved"]]},
		)
		count.assert_any_call(
			"Sample Collection",
			{
				"collected_time": [
					"between",
					[
						frappe.utils.get_datetime("2026-03-01 00:00:00"),
						frappe.utils.get_datetime("2026-03-20 23:59:59"),
					],
				],
				"status": ["in", ["Partly Collected", "Collected"]],
			},
		)
		self.assertEqual(result["operations"]["pendingResults"]["items"][0]["priority"], "Overdue")
		self.assertEqual(result["operations"]["pendingResults"]["items"][0]["overdue_days"], 2)
		get_rows.assert_any_call(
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
			{"status": "Draft"},
			"expected_result_date asc, expected_result_time asc",
		)


if __name__ == "__main__":
	unittest.main()
