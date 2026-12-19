import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  Building2,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { getUserInitials } from '../data/jobSeekerProfileData';
import { ApiError } from '../services/api';
import { fetchAdminAuditEvents } from '../services/adminService';
import {
  AdminAccountStatus,
  AdminAuditEventItem,
  AdminAuditPage,
  AdminCreateUserInput,
  AdminOrganizationInput,
  AdminOrganizationItem,
  AdminProfessionalFieldItem,
  AdminSectionTab,
  AdminStatsSummary,
  AdminUserIdentityInput,
  AdminUserItem,
} from '../types/admin';
import { AuthenticatedUser, UserRole } from '../types/auth';

interface AdminDashboardProps {
  user: AuthenticatedUser;
  stats: AdminStatsSummary | null;
  users: AdminUserItem[];
  organizations: AdminOrganizationItem[];
  fields: AdminProfessionalFieldItem[];
  auditLogs: AdminAuditEventItem[];
  isLoading?: boolean;
  overviewLoadError?: string | null;
  accessNotice?: string | null;
  onRefresh: () => Promise<void>;
  onCreateUser: (payload: AdminCreateUserInput) => Promise<void>;
  onUpdateUser: (userId: string, payload: AdminUserIdentityInput) => Promise<void>;
  onUpdateUserStatus: (
    userId: string,
    status: AdminAccountStatus
  ) => Promise<void>;
  onUpdateUserRole: (userId: string, role: UserRole) => Promise<void>;
  onUpdateOrganization: (
    organizationId: string,
    payload: AdminOrganizationInput
  ) => Promise<void>;
  onDeactivateOrganization: (organizationId: string) => Promise<void>;
  onCreateField: (payload: {
    name: string;
    description?: string;
    configuredRules?: string;
  }) => Promise<void>;
  onUpdateField: (
    fieldId: string,
    payload: { name: string; description?: string; configuredRules?: string }
  ) => Promise<void>;
  onDeactivateField: (fieldId: string) => Promise<void>;
  onNavigateToLanding: () => void;
  onLogout: () => void;
}

const ROLE_BADGE_CLASS: Record<UserRole, string> = {
  JOB_SEEKER: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  EMPLOYER: 'bg-blue-50 text-blue-700 ring-blue-200',
  ADMIN: 'bg-violet-50 text-violet-700 ring-violet-200',
};

const USER_INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100';

const getStatusBadgeClass = (status: string): string => {
  switch (status.toUpperCase()) {
    case 'ACTIVE':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
    case 'SUSPENDED':
      return 'bg-rose-50 text-rose-700 ring-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 ring-slate-200';
  }
};

function formatAuditActor(event: AdminAuditEventItem): string {
  const user = event.actorName ?? (event.actorUserId === null ? null : `User #${event.actorUserId}`);
  if (event.actorType === 'SYSTEM') {
    return user ? `SYSTEM · initiated by ${user}` : 'SYSTEM';
  }
  return user ? `${user} (${event.actorType})` : event.actorType;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  stats,
  users,
  organizations,
  fields,
  auditLogs,
  isLoading = false,
  overviewLoadError,
  accessNotice,
  onRefresh,
  onCreateUser,
  onUpdateUser,
  onUpdateUserStatus,
  onUpdateUserRole,
  onUpdateOrganization,
  onDeactivateOrganization,
  onCreateField,
  onUpdateField,
  onDeactivateField,
  onNavigateToLanding,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<AdminSectionTab>('overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [auditPage, setAuditPage] = useState<AdminAuditPage>({ events: [], nextCursor: null });
  const [auditCursors, setAuditCursors] = useState<number[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditRevision, setAuditRevision] = useState(0);
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [userForm, setUserForm] = useState<'create' | AdminUserItem | null>(null);
  const [createRole, setCreateRole] = useState<AdminCreateUserInput['role']>('JOB_SEEKER');

  // Organization edit state
  const [editingOrgId, setEditingOrgId] = useState<string | null>(null);
  const [orgNameInput, setOrgNameInput] = useState('');
  const [orgTypeInput, setOrgTypeInput] = useState('');
  const [orgLocationInput, setOrgLocationInput] = useState('');
  const [orgDescriptionInput, setOrgDescriptionInput] = useState('');

  // Professional field create/edit state
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldDesc, setNewFieldDesc] = useState('');
  const [newFieldRules, setNewFieldRules] = useState('');
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editFieldName, setEditFieldName] = useState('');
  const [editFieldDesc, setEditFieldDesc] = useState('');
  const [editFieldRules, setEditFieldRules] = useState('');

  const initials = getUserInitials(user.fullName || 'Admin');

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.contextLabel.toLowerCase().includes(q) ||
        u.status.toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, searchQuery]);

  const filteredOrganizations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return organizations;
    return organizations.filter(
      (org) =>
        org.name.toLowerCase().includes(q) ||
        org.type?.toLowerCase().includes(q) ||
        org.location?.toLowerCase().includes(q) ||
        org.ownerName.toLowerCase().includes(q) ||
        org.ownerEmail.toLowerCase().includes(q)
    );
  }, [organizations, searchQuery]);

  const filteredFields = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return fields;
    return fields.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.configuredRules.toLowerCase().includes(q)
    );
  }, [fields, searchQuery]);

  const auditCursor = auditCursors[auditCursors.length - 1];
  useEffect(() => {
    if (activeTab !== 'audit-logs') return;
    const request = new AbortController();
    setAuditLoading(true);
    setAuditError(null);
    const timer = window.setTimeout(() => {
      fetchAdminAuditEvents(searchQuery.trim(), auditCursor, request.signal)
        .then((page) => {
          if (!request.signal.aborted) setAuditPage(page);
        })
        .catch((error: unknown) => {
          if (!request.signal.aborted) {
            setAuditError(error instanceof Error ? error.message : 'Unable to load audit events.');
          }
        })
        .finally(() => {
          if (!request.signal.aborted) setAuditLoading(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      request.abort();
    };
  }, [activeTab, searchQuery, auditCursor, auditRevision]);

  const runAction = async (
    id: string,
    fn: () => Promise<void>,
    successText: string,
    refreshOverview = false
  ) => {
    if (busyId) return;
    setErrorMsg(null);
    setFeedback(null);
    setBusyId(id);
    try {
      await fn();
      setFeedback(successText);
      if (refreshOverview) {
        try {
          await onRefresh();
        } catch {
          setErrorMsg('The change was saved. Use Refresh to reload the dashboard.');
        }
      }
    } catch (err) {
      const validationMessages =
        refreshOverview && err instanceof ApiError ? err.fieldErrors : undefined;
      if (validationMessages?.length) {
        setErrorMsg(validationMessages.map(({ path, message }) => {
          if (message !== 'Required') return message;
          const field = path.split('.').pop()?.replace(/([A-Z])/g, ' $1').toLowerCase();
          return field ? `Please enter the ${field}.` : 'Complete the required fields.';
        }).join(' '));
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Operation failed. Please retry.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const openUserForm = (
    form: 'create' | AdminUserItem,
    role: AdminCreateUserInput['role'] = 'JOB_SEEKER'
  ) => {
    setErrorMsg(null);
    setFeedback(null);
    setCreateRole(role);
    setUserForm(form);
  };

  const handleSaveUser = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userForm) return;
    const form = new FormData(event.currentTarget);
    const identity = {
      fullName: String(form.get('fullName') ?? '').trim(),
      email: String(form.get('email') ?? '').trim(),
    };

    if (userForm !== 'create') {
      await runAction(userForm.id, async () => {
        await onUpdateUser(userForm.id, identity);
        setUserForm(null);
      }, 'User updated successfully.', true);
      return;
    }

    const password = String(form.get('password') ?? '');
    const confirmPassword = String(form.get('confirmPassword') ?? '');
    if (password !== confirmPassword) {
      setFeedback(null);
      setErrorMsg('Passwords do not match.');
      return;
    }
    const payload: AdminCreateUserInput = {
      ...identity,
      password,
      confirmPassword,
      ...(createRole === 'EMPLOYER'
        ? {
            role: 'EMPLOYER',
            employer: {
              organizationName: String(form.get('organizationName') ?? '').trim(),
              organizationType: String(form.get('organizationType') ?? '').trim(),
              organizationLocation: String(form.get('organizationLocation') ?? '').trim(),
              organizationDescription: String(form.get('organizationDescription') ?? '').trim(),
            },
          }
        : { role: 'JOB_SEEKER' }),
    };
    await runAction('new-user', async () => {
      await onCreateUser(payload);
      setUserForm(null);
    }, payload.role === 'EMPLOYER' ? 'Employer and organization created.' : 'User created successfully.', true);
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    if (activeTab === 'audit-logs') {
      setAuditCursors([]);
      setAuditRevision((revision) => revision + 1);
    }
    setErrorMsg(null);
    try {
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to refresh admin data.'
      );
    } finally {
      setRefreshing(false);
    }
  };

  const startEditOrg = (org: AdminOrganizationItem) => {
    setEditingOrgId(org.id);
    setOrgNameInput(org.name);
    setOrgTypeInput(org.type ?? '');
    setOrgLocationInput(org.location ?? '');
    setOrgDescriptionInput(org.description);
    setErrorMsg(null);
    setFeedback(null);
  };

  const handleSaveOrg = async (e: React.FormEvent, orgId: string) => {
    e.preventDefault();
    await runAction(
      orgId,
      async () => {
        await onUpdateOrganization(orgId, {
          name: orgNameInput.trim(),
          type: orgTypeInput.trim(),
          location: orgLocationInput.trim(),
          description: orgDescriptionInput.trim(),
        });
        setEditingOrgId(null);
      },
      'Organization updated successfully.',
      true
    );
  };

  const handleCreateFieldSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldName.trim()) return;
    await runAction(
      'new-field',
      async () => {
        await onCreateField({
          name: newFieldName.trim(),
          description: newFieldDesc.trim(),
          configuredRules: newFieldRules,
        });
        setNewFieldName('');
        setNewFieldDesc('');
        setNewFieldRules('');
      },
      `Professional field "${newFieldName.trim()}" created.`,
      true
    );
  };

  const startEditField = (field: AdminProfessionalFieldItem) => {
    setEditingFieldId(field.id);
    setEditFieldName(field.name);
    setEditFieldDesc(field.description);
    setEditFieldRules(field.configuredRules);
    setErrorMsg(null);
    setFeedback(null);
  };

  const handleSaveField = async (e: React.FormEvent, fieldId: string) => {
    e.preventDefault();
    await runAction(
      fieldId,
      async () => {
        await onUpdateField(fieldId, {
          name: editFieldName.trim(),
          description: editFieldDesc.trim(),
          configuredRules: editFieldRules,
        });
        setEditingFieldId(null);
      },
      'Professional field updated.',
      true
    );
  };

  const navItems: Array<{
    id: AdminSectionTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'User Management', icon: Users, badge: stats?.totalUsers },
    {
      id: 'organizations',
      label: 'Organizations',
      icon: Building2,
      badge: stats?.totalOrganizations,
    },
    {
      id: 'fields',
      label: 'Professional Fields',
      icon: Layers,
      badge: stats?.totalFields,
    },
    {
      id: 'audit-logs',
      label: 'Audit Logs',
      icon: Activity,
      badge: stats?.totalAuditEvents,
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
        <button
          type="button"
          onClick={() => {
            setMobileSidebarOpen(false);
            onNavigateToLanding();
          }}
          className="rounded-lg text-left focus:outline-none focus:ring-2 focus:ring-indigo-400"
          aria-label="Return to TalentBridge AI Landing Page"
        >
          <BrandLogo variant="light" />
        </button>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close admin menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center gap-2.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-sm">
            <Shield className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">
              Governance Console
            </p>
            <p className="truncate text-[10px] font-medium text-violet-300">
              Platform Administration
            </p>
          </div>
        </div>
      </div>

      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-3"
        aria-label="Administrator Navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors ${
                active
                  ? 'bg-indigo-600 font-semibold text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/90 hover:text-white'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-white' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            setMobileSidebarOpen(false);
            onNavigateToLanding();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium text-slate-300 transition-colors hover:bg-slate-800/90 hover:text-white"
        >
          <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
          <span>Public Landing Page</span>
        </button>
      </nav>

      <div className="border-t border-slate-800 p-3">
        <button
          type="button"
          onClick={() => {
            setMobileSidebarOpen(false);
            onLogout();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-red-500/15 hover:text-red-300"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 bg-slate-900 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block">
        {renderSidebarContent()}
      </aside>

      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation drawer"
        >
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col shadow-elevated">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                aria-label="Open admin menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-display text-base font-bold text-slate-900 sm:text-lg">
                    Administrator Governance
                  </h1>
                  <span className="hidden items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 sm:inline-flex">
                    <ShieldCheck className="h-3 w-3" />
                    Admin Portal
                  </span>
                </div>
                <p className="hidden truncate text-xs text-slate-500 sm:block">
                  Signed in as {user.fullName} ({user.email})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative hidden md:block md:w-64">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setAuditCursors([]);
                  }}
                  maxLength={activeTab === 'audit-logs' ? 100 : undefined}
                  placeholder="Search users, orgs, logs..."
                  aria-label="Search governance records"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing || isLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    refreshing || isLoading ? 'animate-spin' : ''
                  }`}
                />
                Refresh
              </button>

              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 font-display text-xs font-bold text-white shadow-sm">
                {initials}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {accessNotice && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{accessNotice}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
            >
              <span className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
                {errorMsg}
              </span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="rounded p-1 hover:bg-rose-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {feedback && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                {feedback}
              </span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="rounded p-1 hover:bg-emerald-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'overview' && overviewLoadError && (
            <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
              {overviewLoadError} {stats ? 'Showing the last loaded dashboard data.' : 'Use Refresh to load the dashboard.'}
            </p>
          )}
          {activeTab === 'overview' && !stats && !overviewLoadError && (
            <p role="status" className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
              Loading dashboard data…
            </p>
          )}

          {/* KPI Summary Cards */}
          {stats && <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-soft hover:border-indigo-300"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>User Accounts</span>
                <Users className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2.5 font-display text-3xl font-extrabold text-slate-900">
                {stats.totalUsers}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {stats.activeUsers} active • {stats.jobSeekersCount} seekers
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('organizations')}
              className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-soft hover:border-blue-300"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Organizations</span>
                <Building2 className="h-4 w-4 text-blue-600" />
              </div>
              <p className="mt-2.5 font-display text-3xl font-extrabold text-slate-900">
                {stats.totalOrganizations}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {stats.employersCount} employer accounts
              </p>
            </button>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-soft">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Vacancies</span>
                <Briefcase className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2.5 font-display text-3xl font-extrabold text-slate-900">
                {stats.totalVacancies}
              </p>
              <p className="mt-1 text-[11px] text-emerald-700">
                {stats.openVacancies} in open statuses • {stats.totalApplications} apps
              </p>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('fields')}
              className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-soft hover:border-violet-300"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Professional Fields</span>
                <Layers className="h-4 w-4 text-violet-600" />
              </div>
              <p className="mt-2.5 font-display text-3xl font-extrabold text-slate-900">
                {stats.totalFields}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Includes inactive fields
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('audit-logs')}
              className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-soft hover:border-amber-300"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Audit Events</span>
                <Activity className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2.5 font-display text-3xl font-extrabold text-slate-900">
                {stats.totalAuditEvents}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Showing latest {auditLogs.length}
              </p>
            </button>
          </section>}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && stats && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft lg:col-span-7">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Recent Accounts
                    </h2>
                    <p className="text-xs text-slate-500">
                      Latest registered job seekers, employers, and admins
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    Manage Users →
                  </button>
                </div>
                {users.length === 0 && <p className="mt-3 text-xs text-slate-500">No accounts found.</p>}
                <ul className="mt-3 divide-y divide-slate-100 text-xs">
                  {users.slice(0, 6).map((u) => (
                    <li
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900">{u.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {u.email} • {u.contextLabel}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ${
                            ROLE_BADGE_CLASS[u.role]
                          }`}
                        >
                          {u.role}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${getStatusBadgeClass(
                            u.status
                          )}`}
                        >
                          {u.status}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft lg:col-span-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Latest Audit Activity
                    </h2>
                    <p className="text-xs text-slate-500">
                      Recent user and system events
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('audit-logs')}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    View All →
                  </button>
                </div>
                {auditLogs.length === 0 && <p className="mt-3 text-xs text-slate-500">No audit events found.</p>}
                <ul className="mt-3 divide-y divide-slate-100 text-xs">
                  {auditLogs.slice(0, 6).map((ev) => (
                    <li key={ev.id} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-indigo-700">
                          {ev.action}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(ev.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        {formatAuditActor(ev)} ({ev.targetType}
                        {ev.targetId !== null ? ` #${ev.targetId}` : ''})
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {/* USER MANAGEMENT TAB */}
          {activeTab === 'users' && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg">
                    User Management ({filteredUsers.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Create accounts, edit user details, and deactivate users
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={Boolean(busyId) || userForm === 'create'}
                    onClick={() => openUserForm('create')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Create user
                  </button>
                  {(['ALL', 'JOB_SEEKER', 'EMPLOYER', 'ADMIN'] as const).map(
                    (roleOpt) => (
                      <button
                        key={roleOpt}
                        type="button"
                        onClick={() => setRoleFilter(roleOpt)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          roleFilter === roleOpt
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {roleOpt === 'ALL' ? 'All Roles' : roleOpt}
                      </button>
                    )
                  )}
                </div>
              </div>

              {overviewLoadError && (
                <p role="alert" className="mt-4 text-sm text-rose-700">
                  {overviewLoadError} Use Refresh to load the user list.
                </p>
              )}

              {userForm && (
                <form
                  key={userForm === 'create' ? 'create-user' : userForm.id}
                  onSubmit={handleSaveUser}
                  className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
                >
                  <h3 className="mb-3 text-sm font-bold text-slate-900">
                    {userForm === 'create' ? 'Create user' : `Edit account for ${userForm.name}`}
                  </h3>
                  <fieldset disabled={Boolean(busyId)} className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-xs font-semibold text-slate-700">
                      <span>Full name</span>
                      <input placeholder="e.g., Ali Raza"
                        name="fullName"
                        defaultValue={userForm === 'create' ? '' : userForm.name}
                        autoComplete="name"
                        minLength={2}
                        maxLength={150}
                        required
                        className={USER_INPUT_CLASS}
                      />
                    </label>
                    <label className="space-y-1 text-xs font-semibold text-slate-700">
                      <span>Email</span>
                      <input placeholder="e.g., name@example.com"
                        name="email"
                        type="email"
                        defaultValue={userForm === 'create' ? '' : userForm.email}
                        autoComplete="email"
                        maxLength={254}
                        required
                        className={USER_INPUT_CLASS}
                      />
                    </label>
                    {userForm === 'create' && (
                      <>
                        <label className="space-y-1 text-xs font-semibold text-slate-700">
                          <span>Account type</span>
                          <select
                            value={createRole}
                            onChange={(event) => setCreateRole(event.target.value === 'EMPLOYER' ? 'EMPLOYER' : 'JOB_SEEKER')}
                            className={USER_INPUT_CLASS}
                          >
                            <option value="JOB_SEEKER">Job seeker</option>
                            <option value="EMPLOYER">Employer</option>
                          </select>
                        </label>
                        {createRole === 'EMPLOYER' && (
                          <>
                            <label className="space-y-1 text-xs font-semibold text-slate-700">
                              <span>Organization name</span>
                              <input placeholder="e.g., City Care Hospital" name="organizationName" minLength={2} maxLength={200} required className={USER_INPUT_CLASS} />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-slate-700">
                              <span>Organization type</span>
                              <input placeholder="e.g., Hospital, Software Company" name="organizationType" maxLength={120} className={USER_INPUT_CLASS} />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-slate-700">
                              <span>Organization location</span>
                              <input placeholder="e.g., Lahore, Pakistan" name="organizationLocation" maxLength={150} className={USER_INPUT_CLASS} />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-slate-700 sm:col-span-2">
                              <span>Organization description</span>
                              <textarea placeholder="Brief description of the organization..." name="organizationDescription" rows={3} maxLength={1000} className={USER_INPUT_CLASS} />
                            </label>
                          </>
                        )}
                        <label className="space-y-1 text-xs font-semibold text-slate-700">
                          <span>Password</span>
                          <input placeholder="At least 8 characters" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required className={USER_INPUT_CLASS} />
                        </label>
                        <label className="space-y-1 text-xs font-semibold text-slate-700">
                          <span>Confirm password</span>
                          <input placeholder="Re-enter the password" name="confirmPassword" type="password" autoComplete="new-password" maxLength={128} required className={USER_INPUT_CLASS} />
                        </label>
                      </>
                    )}
                    <div className="flex items-center gap-2 sm:col-span-2">
                      <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
                        {busyId === 'new-user' || (userForm !== 'create' && busyId === userForm.id)
                          ? 'Saving…'
                          : userForm === 'create' ? 'Create account' : 'Save changes'}
                      </button>
                      <button type="button" onClick={() => setUserForm(null)} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                        Cancel
                      </button>
                    </div>
                  </fieldset>
                </form>
              )}

              {isLoading && <p role="status" className="mt-4 text-xs text-slate-500">Loading users…</p>}
              {!isLoading && !overviewLoadError && filteredUsers.length === 0 && (
                <p className="mt-4 text-xs text-slate-500">No users found.</p>
              )}
              <div className="mt-4 overflow-x-auto" aria-busy={isLoading}>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      <th className="pb-3 pr-4">User</th>
                      <th className="pb-3 pr-4">Context</th>
                      <th className="pb-3 pr-4">Joined</th>
                      <th className="pb-3 pr-4">Role</th>
                      <th className="pb-3 text-right">Account Status</th>
                      <th className="pb-3 pl-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => {
                      const isSelf = u.userId === user.userId;
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4">
                            <p className="font-bold text-slate-900">
                              {u.name}{' '}
                              {isSelf && (
                                <span className="ml-1 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {u.email}
                            </p>
                          </td>
                          <td className="py-3 pr-4 text-slate-600">
                            {u.contextLabel}
                          </td>
                          <td className="py-3 pr-4 text-slate-500">
                            {u.createdAt}
                          </td>
                          <td className="py-3 pr-4">
                            <select
                              aria-label={`Role for ${u.name}`}
                              value={u.role}
                              disabled={isSelf || Boolean(busyId)}
                              onChange={(e) =>
                                runAction(
                                  u.id,
                                  () =>
                                    onUpdateUserRole(
                                      u.id,
                                      e.target.value as UserRole
                                    ),
                                  `Updated role for ${u.name}.`
                                )
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 disabled:opacity-60"
                            >
                              <option value="JOB_SEEKER">JOB_SEEKER</option>
                              <option value="EMPLOYER">EMPLOYER</option>
                              <option value="ADMIN">ADMIN</option>
                            </select>
                          </td>
                          <td className="py-3 text-right">
                            <select
                              aria-label={`Status for ${u.name}`}
                              value={u.status}
                              disabled={isSelf || Boolean(busyId)}
                              onChange={(e) =>
                                runAction(
                                  u.id,
                                  () =>
                                    onUpdateUserStatus(
                                      u.id,
                                      e.target.value as AdminAccountStatus
                                    ),
                                  e.target.value === 'INACTIVE'
                                    ? `Deactivated ${u.name}.`
                                    : `Updated status for ${u.name}.`,
                                  true
                                )
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 disabled:opacity-60"
                            >
                              <option value="ACTIVE">ACTIVE</option>
                              <option value="INACTIVE">INACTIVE (deactivate)</option>
                              <option value="SUSPENDED">SUSPENDED</option>
                            </select>
                          </td>
                          <td className="py-3 pl-4 text-right">
                            <button
                              type="button"
                              disabled={Boolean(busyId)}
                              aria-label={`Edit account for ${u.name}`}
                              onClick={() => openUserForm(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ORGANIZATIONS TAB */}
          {activeTab === 'organizations' && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg">
                    Organization Management ({filteredOrganizations.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Review, edit, and deactivate registered employer organizations
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => {
                    openUserForm('create', 'EMPLOYER');
                    setActiveTab('users');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create with employer account
                </button>
              </div>

              {isLoading && (
                <p role="status" className="mt-4 text-xs text-slate-500">Loading organizations…</p>
              )}
              {overviewLoadError && (
                <p role="alert" className="mt-4 text-sm text-rose-700">
                  {overviewLoadError} Use Refresh to load the organization list.
                </p>
              )}
              {!isLoading && !overviewLoadError && filteredOrganizations.length === 0 && (
                <p className="mt-4 text-xs text-slate-500">No organizations found.</p>
              )}
              <div className="mt-4 space-y-3" aria-busy={isLoading}>
                {filteredOrganizations.map((org) => (
                  <div
                    key={org.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 text-xs"
                  >
                    {editingOrgId === org.id ? (
                      <form
                        onSubmit={(e) => handleSaveOrg(e, org.id)}
                      >
                        <fieldset disabled={Boolean(busyId)} className="grid gap-3 sm:grid-cols-3">
                          <label className="space-y-1 font-semibold text-slate-700">
                            <span>Organization name</span>
                            <input placeholder="e.g., City Care Hospital"
                              required
                              minLength={2}
                              maxLength={200}
                              value={orgNameInput}
                              onChange={(e) => setOrgNameInput(e.target.value)}
                              className={USER_INPUT_CLASS}
                            />
                          </label>
                          <label className="space-y-1 font-semibold text-slate-700">
                            <span>Type</span>
                            <input placeholder="e.g., Hospital, Software Company"
                              maxLength={150}
                              value={orgTypeInput}
                              onChange={(e) => setOrgTypeInput(e.target.value)}
                              className={USER_INPUT_CLASS}
                            />
                          </label>
                          <label className="space-y-1 font-semibold text-slate-700">
                            <span>Location</span>
                            <input placeholder="e.g., Lahore, Pakistan"
                              maxLength={150}
                              value={orgLocationInput}
                              onChange={(e) => setOrgLocationInput(e.target.value)}
                              className={USER_INPUT_CLASS}
                            />
                          </label>
                          <label className="space-y-1 font-semibold text-slate-700 sm:col-span-3">
                            <span>Description</span>
                            <textarea placeholder="Brief description of the organization..."
                              rows={3}
                              maxLength={1000}
                              value={orgDescriptionInput}
                              onChange={(e) => setOrgDescriptionInput(e.target.value)}
                              className={USER_INPUT_CLASS}
                            />
                          </label>
                          <div className="flex justify-end gap-2 sm:col-span-3">
                            <button
                              type="button"
                              onClick={() => setEditingOrgId(null)}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                            >
                              {busyId === org.id ? 'Saving…' : 'Save'}
                            </button>
                          </div>
                        </fieldset>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-display text-sm font-bold text-slate-900">{org.name}</p>
                            <span className={`rounded-full px-2 py-0.5 font-semibold ring-1 ${getStatusBadgeClass(org.status)}`}>
                              {org.status}
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-600">
                            {org.type || 'Organization'} • {org.location || 'Unspecified'} • Owner: {org.ownerName}{' '}
                            ({org.ownerEmail})
                          </p>
                          <p className="mt-1 whitespace-pre-wrap break-words text-slate-700">
                            {org.description || 'No description provided.'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="rounded-lg bg-white px-2.5 py-1 font-mono font-semibold text-slate-700 ring-1 ring-slate-200">
                            {org.vacanciesCount} vacancies
                          </span>
                          <button
                            type="button"
                            disabled={Boolean(busyId)}
                            onClick={() => startEditOrg(org)}
                            aria-label={`Edit ${org.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          {org.status === 'ACTIVE' && (
                            <button
                              type="button"
                              disabled={Boolean(busyId)}
                              aria-label={`Deactivate ${org.name}`}
                              onClick={() => runAction(
                                org.id,
                                () => onDeactivateOrganization(org.id),
                                `${org.name} deactivated.`,
                                true
                              )}
                              className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                            >
                              {busyId === org.id ? 'Deactivating…' : 'Deactivate'}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* PROFESSIONAL FIELDS TAB */}
          {activeTab === 'fields' && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Add Professional Field
                </h2>
                <form
                  onSubmit={handleCreateFieldSubmit}
                  className="mt-4 grid gap-3 sm:grid-cols-4"
                >
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={150}
                    value={newFieldName}
                    onChange={(e) => setNewFieldName(e.target.value)}
                    placeholder="Field name (e.g., Pharmacy & Allied Health)"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={500}
                    value={newFieldDesc}
                    onChange={(e) => setNewFieldDesc(e.target.value)}
                    placeholder="Description (optional)"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <textarea
                    maxLength={1000}
                    value={newFieldRules}
                    onChange={(e) => setNewFieldRules(e.target.value)}
                    placeholder="Matching/eligibility notes (optional)"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={Boolean(busyId)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {busyId === 'new-field' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    Add Field
                  </button>
                </form>
              </section>

              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Configured Professional Fields ({filteredFields.length})
                </h2>
                {isLoading && <p role="status" className="mt-4 text-xs text-slate-500">Loading professional fields…</p>}
                {overviewLoadError && <p role="alert" className="mt-4 text-xs text-rose-700">{overviewLoadError} Use Refresh to reload the field list.</p>}
                {!isLoading && !overviewLoadError && filteredFields.length === 0 && (
                  <p className="mt-4 text-xs text-slate-500">No professional fields found.</p>
                )}
                <div className="mt-4 space-y-2.5" aria-busy={isLoading}>
                  {filteredFields.map((field) => (
                    <div
                      key={field.id}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 text-xs"
                    >
                      {editingFieldId === field.id ? (
                        <form
                          onSubmit={(e) => handleSaveField(e, field.id)}
                          className="grid gap-3 sm:grid-cols-4"
                        >
                          <input placeholder="e.g., Software Engineering"
                            type="text"
                            required
                            minLength={2}
                            maxLength={150}
                            value={editFieldName}
                            onChange={(e) => setEditFieldName(e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                          />
                          <input
                            type="text"
                            maxLength={500}
                            value={editFieldDesc}
                            onChange={(e) => setEditFieldDesc(e.target.value)}
                            placeholder="Description"
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                          />
                          <textarea
                            maxLength={1000}
                            value={editFieldRules}
                            onChange={(e) => setEditFieldRules(e.target.value)}
                            placeholder="Rules"
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingFieldId(null)}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={Boolean(busyId)}
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white"
                            >
                              Save
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-display text-sm font-bold text-slate-900">
                              {field.name}
                            </p>
                            <span className={`rounded-full px-2 py-0.5 font-semibold ring-1 ${getStatusBadgeClass(field.status)}`}>
                              {field.status}
                            </span>
                            {field.description && <p className="mt-1 text-slate-600">{field.description}</p>}
                            <p className="mt-1 whitespace-pre-wrap break-words text-slate-600">
                              {field.configuredRules || 'No configured rules'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-slate-700 ring-1 ring-slate-200">
                              {field.vacanciesCount} vacancies •{' '}
                              {field.seekerPreferencesCount} seekers
                            </span>
                            <button
                              type="button"
                              disabled={Boolean(busyId)}
                              onClick={() => startEditField(field)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                              aria-label={`Edit ${field.name}`}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            {field.status === 'ACTIVE' && (
                              <button
                                type="button"
                                disabled={Boolean(busyId)}
                                onClick={() => runAction(
                                  field.id,
                                  () => onDeactivateField(field.id),
                                  `Deactivated field "${field.name}".`,
                                  true
                                )}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                                aria-label={`Deactivate ${field.name}`}
                              >
                                {busyId === field.id ? 'Saving…' : 'Deactivate'}
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* AUDIT LOGS TAB */}
          {activeTab === 'audit-logs' && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
              <div className="border-b border-slate-100 pb-4">
                <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg">
                  Platform Audit Logs
                </h2>
                <p className="text-xs text-slate-500">
                  Chronological security and workflow audit trail from SQLite
                </p>
              </div>

              {auditLoading && <p role="status" className="mt-4 text-xs text-slate-500">Loading audit events…</p>}
              {auditError && <p role="alert" className="mt-4 text-xs text-rose-700">{auditError} Use Refresh to try again.</p>}
              {!auditLoading && !auditError && auditPage.events.length === 0 && (
                <p className="mt-4 text-xs text-slate-500">No audit events found.</p>
              )}
              <div className="mt-4 overflow-x-auto" aria-busy={auditLoading}>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      <th className="pb-3 pr-4">Timestamp</th>
                      <th className="pb-3 pr-4">Action</th>
                      <th className="pb-3 pr-4">Actor</th>
                      <th className="pb-3 pr-4">Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {!auditError && !auditLoading && auditPage.events.map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4 text-slate-500">
                          {new Date(ev.createdAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-4 font-mono font-semibold text-indigo-700">
                          {ev.action}
                          {ev.transition && (
                            <span className="block font-sans font-normal text-slate-500">
                              {ev.transition.previousStatus ?? 'No previous status'} → {ev.transition.newStatus}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4">
                          <span className="font-semibold text-slate-900">
                            {formatAuditActor(ev)}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-slate-700">
                          {ev.targetType}
                          {ev.targetId !== null ? ` #${ev.targetId}` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={auditLoading || auditCursors.length === 0}
                  onClick={() => setAuditCursors((cursors) => cursors.slice(0, -1))}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  Newer events
                </button>
                <button
                  type="button"
                  disabled={auditLoading || Boolean(auditError) || auditPage.nextCursor === null}
                  onClick={() => {
                    if (auditPage.nextCursor !== null) {
                      setAuditCursors([...auditCursors, auditPage.nextCursor]);
                    }
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  Older events
                </button>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
};
