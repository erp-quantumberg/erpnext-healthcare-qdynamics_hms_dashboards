### Qdynamics Hms Dashboards

Role-based dashboards for healthcare operations in Frappe Desk. The app provides separate
Healthcare Admin, Doctor, Front Desk, Nursing Station, and Laboratory dashboards with date filters,
operational summaries, record lists, and role-appropriate quick actions.

### Healthcare Admin Dashboard

The native Desk Page is available at `/desk/healthcare/healthcare-admin-dashboard` to users with the
`Admin` role. The role assignment is defined in
`qdynamics_hms_dashboards/page/healthcare_admin_dashboard/healthcare_admin_dashboard.json`.

The dashboard includes:

- Date-range filters and presets for common reporting periods.
- Appointments Created, IPD Admissions, Laboratory Visits, Paid Bill Value, Outstanding Balance, and
  Overdue Balance KPIs. Appointment counts are appointments created in the selected range, not
  completed visits. Billing metrics use submitted, non-return invoices posted in that range.
- Period-over-period changes for admissions, laboratory workload, and paid billing compare the
  selected date range with the immediately preceding range of the same length, regardless of which
  preset is selected. Bed occupancy is explicitly a live snapshot and is not date-filtered.
- A Patient Footfall line chart showing daily new registrations, with dates on the X-axis,
  numeric patient counts on the Y-axis, and point tooltips. It uses ApexCharts, loaded from a
  pinned jsDelivr asset when the chart is needed.
- A live ward/bed board based on leaf Healthcare Service Unit records flagged `inpatient_occupancy`,
  including individual status and links to occupied inpatient records.
- Today's appointment, admission, and discharge worklists, with links to open the corresponding
  records. Discharge completion remains an Inpatient Record workflow action.
- A Needs Your Attention list containing Draft (pending) lab tests with due/overdue time and assigned
  practitioner, overdue bills, and bed availability.
- Common links to HRMS, Patients, Add Users, and Invoices, plus create actions shown only when the
  signed-in user can create the corresponding record. Dashboard sections can be hidden per user.

The API is in `qdynamics_hms_dashboards.api.healthcare_admin_dashboard`. It enforces the `Admin`
role and checks DocType read permission for dashboard queries.

### Front Desk Dashboard

The native Desk Page is available at `/desk/healthcare/frontdesk-dashboard` to users with the
`Frontdesk` role. The role assignment is defined in
`qdynamics_hms_dashboards/page/frontdesk_dashboard/frontdesk_dashboard.json`.

The dashboard defaults to today and includes:

- Appointment counts created today, created during the selected range, and scheduled during that
  range are separate. Billing shows paid, outstanding, and overdue values for invoices posted in
  the selected range.
- Today's arrivals and waiting queue, upcoming appointments, and a separate overdue/unresolved
  appointment list. The estimated time past an appointment slot is not a recorded check-in wait time.
- Draft Lab Test follow-up only, current active inpatients, today's admissions, and discharges due or
  overdue. Lists link directly to the appointment, patient, or inpatient record.
- Quick Actions for common reception tasks. Create actions are shown only when the user has
  permission to create that DocType.

The API is in `qdynamics_hms_dashboards.api.frontdesk_dashboard`. It enforces the `Frontdesk` role,
checks DocType permissions, and uses permission-aware queries. The app's migrations add read/create
permission for `Frontdesk` on Patient, Patient Appointment, Lab Test, and Inpatient Record; they do
not grant write or delete permission.

### Nursing Station Dashboard

The native Desk Page is available at `/desk/healthcare/nursing-station-dashboard` to users with the
`Nursing` role. A migration creates this dashboard-only role. Users also need the existing
`Nursing User` role for the healthcare DocType permissions used by the dashboard.

The dashboard includes a live ward-level bed board, actionable nursing tasks due today, current
inpatients, open/ordered patient encounters, and Draft lab tests requiring follow-up. Admission and
discharge activity KPIs are separate from enabled checklist-template counts. Patient registrations
and admission/discharge counts remain date-filtered, while the bed board is live. It also provides
quick links to HRMS (`/desk/hr-setup`), Inpatient Records, Patient Directory, and Ward Directory.
The API checks
DocType read permissions; records and counts for Patient Encounter, Lab Test, and Nursing Checklist
Template stay restricted unless the user's existing roles grant those permissions.

The API is in `qdynamics_hms_dashboards.api.nursing_dashboard`. It enforces the `Nursing` role and
uses permission-aware queries.

### Doctor Dashboard

The native Desk Page is available at `/desk/healthcare/doctor-dashboard` to users with the `Doctor`
role. The role assignment is defined in
`qdynamics_hms_dashboards/page/doctor_dashboard/doctor_dashboard.json`.

The dashboard prioritizes today's scheduled appointments, shows open/ordered encounters separately
from completed encounter history, and lists lab tests/results for the selected date range. KPI notes
distinguish scheduled appointments and open encounters in the selected range from patients
registered today. The user must be linked to exactly one active `Healthcare Practitioner` through
its `user_id` field.
Quick Actions open forms to create an encounter, appointment, or patient, or open Patient History.

The API is in `qdynamics_hms_dashboards.api.doctor_dashboard`. It enforces the `Doctor` role, scopes
queries to the linked practitioner, and checks DocType read permission.

### Laboratory Dashboard

The native Desk Page is available at `/desk/laboratory-dashboard` to users with the `Laboratory`
role only. The role assignment is defined in
`qdynamics_hms_dashboards/page/laboratory_dashboard/laboratory_dashboard.json`.

The dashboard includes date-filtered Lab Test and completed-report metrics, Draft tests requiring
result follow-up with due/overdue priority, pending and partly collected samples, a Lab Test status
breakdown, recent tests, and quick links to Lab Test and Sample Collection workflows. Pending-result
and sample queues are live worklists; the date filter applies to range metrics and recent tests.

The API is in `qdynamics_hms_dashboards.api.laboratory_dashboard`. It enforces the `Laboratory`
role and checks DocType read permission before returning counts or records. Users also need read
access to Lab Test and Sample Collection for those dashboard sections to display.

### Shared behavior and access

- All five dashboards use the signed-in user's first name in the greeting and provide the native
  Frappe Awesome Bar for global search.
- Dashboard role assignments are part of the standard Page JSON files above. `bench migrate`
  synchronizes these definitions to the site, so make role-assignment changes in the JSON rather
  than only in the Desk Page form. The corresponding Role records must exist on the site.
- Dashboard APIs enforce the same role as their Page and use permission-aware queries. Metrics or
  lists are restricted when the required DocType read permission is missing.

### Prerequisites

Before installing this app on a site, make sure the following are in place:

- A working Frappe Bench/site with compatible Frappe, ERPNext, and Frappe Healthcare apps installed.
  The dashboards use Healthcare DocTypes including Patient, Patient Appointment, Patient Encounter,
  Healthcare Practitioner, Lab Test, Inpatient Record, and Healthcare Service Unit, as well as
  ERPNext's Sales Invoice.
- Python 3.14 or newer, as declared in `pyproject.toml`.
- The site has Role records named exactly `Admin`, `Doctor`, and `Frontdesk`. The standard Page JSON
  files reference these roles, and the Frontdesk permission patches require the `Frontdesk` role
  before they run. The Nursing role is created by the app's pre-model-sync patch.
- The site has a Role record named exactly `Laboratory` for the Laboratory Dashboard.
- Users need DocType permissions in addition to the dashboard role:
  - Admin needs read access to Patient, Patient Appointment, Inpatient Record, Lab Test,
    Healthcare Service Unit, and Sales Invoice.
  - Doctor needs read access to Healthcare Practitioner, Patient, Patient Appointment,
    Patient Encounter, and Lab Test. Grant create access to Patient, Patient Appointment, and
    Patient Encounter to enable the matching Quick Actions.
  - Laboratory users need read access to Lab Test and Sample Collection; the dashboard hides
    counts or worklists when the corresponding DocType read permission is unavailable.
  - Frontdesk patches grant read/create access to Patient, Patient Appointment, Lab Test, and
    Inpatient Record; they do not grant write or delete access. Frontdesk also needs read access
    to Patient Encounter and Sales Invoice, and create access to Sales Invoice to use Create Invoice.
- Each Doctor user is linked through `Healthcare Practitioner.user_id` to exactly one active
  Healthcare Practitioner record.
- Browser clients can access `cdn.jsdelivr.net` to load ApexCharts for the Admin Patient Footfall
  graph.

### Installation

After installing the prerequisites and creating the three roles above, install the app with the
[bench](https://github.com/frappe/bench) CLI:

```bash
cd <path-to-bench>
bench get-app <URL_OF_THIS_REPO> --branch main
bench --site <site-name> install-app qdynamics_hms_dashboards
bench --site <site-name> migrate
```

`bench migrate` syncs the standard dashboard Page definitions and applies the app's permission
patches. Keep the role assignments in the Page JSON files so later migrations do not replace them
with different roles.

### Contributing

This app uses `pre-commit` for code formatting and linting. Please [install pre-commit](https://pre-commit.com/#installation) and enable it for this repository:

```bash
cd apps/qdynamics_hms_dashboards
pre-commit install
```

Pre-commit is configured to use the following tools for checking and formatting your code:

- ruff
- eslint
- prettier
- pyupgrade
### CI

This app can use GitHub Actions for CI. The following workflows are configured:

- CI: Installs this app and runs unit tests on every push to `develop` branch.
- Linters: Runs [Frappe Semgrep Rules](https://github.com/frappe/semgrep-rules) and [pip-audit](https://pypi.org/project/pip-audit/) on every pull request.


### License

mit