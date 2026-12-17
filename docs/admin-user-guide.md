# Administrator user guide

This guide covers the administrator tasks in UC-20 and UC-21. Use an authorized, active administrator account created through the [existing bootstrap procedure](../README.md#local-setup).

## Sign in and navigate

1. Open the application and choose **Login**. Enter the account email and password.
2. A successful administrator sign-in opens **Administrator Governance** at `#/dashboard/admin`. Use the navigation sidebar or **Open admin menu** on a narrow window to reach **Overview**, **User Management**, **Organizations**, **Professional Fields** and **Audit Logs**.
3. Choose **Logout** in the administrator navigation when finished.

## Overview

| Display | Meaning |
|---|---|
| User Accounts | Total accounts across all statuses. The card also shows the number with `ACTIVE` status and the number with the job seeker role. |
| Organizations | All organization records, including inactive ones. The smaller count is employer accounts. |
| Vacancies | All stored vacancies. **In open statuses** counts vacancies with `PUBLISHED`, `OPEN`, `ACTIVE` or `CLOSING_SOON`, including those owned by inactive organizations. Recruitment availability also depends on organization status. The card shows all stored applications. |
| Professional Fields | All field records, including inactive fields. |
| Audit Events | All persisted audit events. **Latest Audit Activity** previews up to six recent events. |

Use **Refresh** to reload the overview. During a temporary failure after a successful load, the dashboard identifies any retained counts as the last loaded data. On the first failed load it displays a retry message in place of counts.

## User Management

- Open **User Management** to view registered accounts and statuses.
- Choose **Create user**. Enter the account name, a unique email, and matching password and confirmation values. Choose **Job seeker** or **Employer** in **Account type**, then select **Create account**. Employer creation includes the organization fields below.
- Choose **Edit** on the account, change **Full name** or **Email**, and choose **Save changes**.
- To deactivate an account, select **INACTIVE (deactivate)** in its status control. Deactivation preserves the account record and its relationships and denies protected access. The current administrator cannot deactivate their own account.

## Organizations

- Open **Organizations** to view employer organizations, linked owners and lifecycle status.
- Choose **Create with employer account**, enter the employer account details and organization name, type, location and description, then select **Create account**. This provisions the organization and its owning employer together.
- Choose **Edit** on the organization. Update its name, type, location or description and choose **Save**.
- Choose **Deactivate** on an active organization. Under the agreed FR-47 behavior, its employers can still sign in, view existing records, save drafts, close vacancies and manage applications already received.

An inactive organization cannot publish or reopen vacancies, appear in new job recommendations, generate new candidate recommendations, or receive new or resubmitted applications. Deactivation preserves stored vacancy statuses, interviews, applications, history, audit events and match evidence. A seeker can still view their existing application and any authorized stored match evidence.

## Professional Fields

1. Open **Professional Fields**. Active and inactive categories are listed together.
2. Use **Add Professional Field** to enter the field name, optional description and optional **Matching/eligibility notes**, then choose **Add Field**. FR-25 names **Healthcare, Education, Engineering, Technology and Business** as supported fields. Use this form to configure the names needed for your installation.
3. Use **Edit** and **Save** to update an existing category. Use **Deactivate** to remove a field from new selections. Existing saved references remain readable where supported. A profile selector may display an inactive existing field as **(saved)**.
4. On an empty installation, registration, profile and vacancy selectors display **“No active professional fields”** until active categories are configured. The optional `configured_rules` text is stored as administrator notes or rule text. The current eligibility evaluator does not execute it.

## Audit Logs

Open **Audit Logs** to view the timestamp, action, actor and target. Human actions show the user. Automated local extraction and matching show **SYSTEM**, with **initiated by** identifying a user when recorded. Application status events can show the previous and new supported statuses under the action.

In the governance search field on wider layouts, search using an action name, actor name or type, or target type. **Older events** moves to the next older page and **Newer events** returns toward the latest page. Use **Refresh** to retrieve current events.

## Common messages

| Situation | What to do |
|---|---|
| Missing or invalid information, or password mismatch | Complete the required fields. Use matching password values when creating an account. |
| Duplicate account email or category name | Use a unique email or field name, or edit the existing record if that is the intended change. |
| Access restricted or session expired | Sign in with an active account assigned the administrator role. |
| Account disabled or inactive | Contact an authorized administrator to review the account status. |
| Inactive organization cannot publish or reopen | The employer can still save a draft and view existing records. |
| Empty professional field catalog | Configure active fields through **Professional Fields**. |
| Temporary API failure | Select **Refresh** after the backend is available. The dashboard indicates when it is showing the last loaded data. |
