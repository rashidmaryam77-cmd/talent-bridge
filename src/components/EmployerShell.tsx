import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Briefcase,
  Building2,
  CheckCheck,
  ChevronDown,
  ExternalLink,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { getUserInitials } from '../data/jobSeekerProfileData';
import {
  fetchNotifications,
  markAllNotificationsReadApi,
  markNotificationReadApi,
} from '../services/notificationsService';
import { AuthenticatedUser } from '../types/auth';
import {
  EmployerDestinationRoute,
  EmployerNavigationContext,
  EmployerNotification,
} from '../types/employer';

interface EmployerShellProps {
  activeRoute: EmployerDestinationRoute;
  user: AuthenticatedUser;
  organizationName: string;
  recruiterRole: string;
  headerTitle: string;
  vacanciesCount?: number;
  applicantsCount?: number;
  recommendedCandidatesCount?: number;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onSearchSubmit?: (query: string) => void;
  searchPlaceholder?: string;
  onNavigate: (
    route: EmployerDestinationRoute,
    context?: EmployerNavigationContext
  ) => void;
  onNavigateToLanding: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const EmployerShell: React.FC<EmployerShellProps> = ({
  activeRoute,
  user,
  organizationName,
  recruiterRole,
  headerTitle,
  vacanciesCount = 0,
  applicantsCount = 0,
  recommendedCandidatesCount = 0,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  searchPlaceholder = 'Search vacancies, nurses...',
  onNavigate,
  onNavigateToLanding,
  onLogout,
  children,
}) => {
  const recruiterName = user.fullName || 'Recruiter';
  const recruiterInitials = getUserInitials(recruiterName);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState<EmployerNotification[]>([]);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const [notificationsError, setNotificationsError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setNotifications([]);
    setNotificationsLoaded(false);
    setNotificationsError(false);
    fetchNotifications()
      .then((items) => {
        if (cancelled) return;
        const mapped: EmployerNotification[] = items.map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          timestamp: n.timestamp,
          unread: n.unread,
          targetRoute: (
            n.targetRoute === 'applicants' ||
            n.targetRoute === 'recruitment-pipeline' ||
            n.targetRoute === 'recommended-candidates' ||
            n.targetRoute === 'manage-vacancies' ||
            n.targetRoute === 'overview'
              ? n.targetRoute
              : 'applicants'
          ) as EmployerDestinationRoute,
        }));
        setNotifications(mapped);
        setNotificationsLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setNotificationsError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user.userId]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState('');

  const notificationRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const effectiveSearch = searchQuery !== undefined ? searchQuery : localSearch;
  const handleSearchInputChange = (val: string) => {
    if (onSearchChange) {
      onSearchChange(val);
    } else {
      setLocalSearch(val);
    }
  };

  const unreadCount = useMemo(
    () => notifications.filter((item) => item.unread).length,
    [notifications]
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        notificationsOpen &&
        notificationRef.current &&
        !notificationRef.current.contains(target)
      ) {
        setNotificationsOpen(false);
      }
      if (
        profileMenuOpen &&
        profileMenuRef.current &&
        !profileMenuRef.current.contains(target)
      ) {
        setProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false);
        setProfileMenuOpen(false);
        setMobileSidebarOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [notificationsOpen, profileMenuOpen]);

  const handleMarkAllRead = () => {
    setNotifications((prev) =>
      prev.map((item) => ({ ...item, unread: false }))
    );
    if (notificationsLoaded) {
      markAllNotificationsReadApi().catch(() => {
        // Ignore transient network failure
      });
    }
  };

  const handleNotificationClick = (item: EmployerNotification) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, unread: false } : n))
    );
    if (notificationsLoaded && item.unread) {
      markNotificationReadApi(item.id).catch(() => {
        // Ignore transient network failure
      });
    }
    setNotificationsOpen(false);
    onNavigate(item.targetRoute);
  };

  const handleSearchFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = effectiveSearch.trim();
    if (!trimmed) return;
    if (onSearchSubmit) {
      onSearchSubmit(trimmed);
    }
  };

  const handleSidebarNav = (route: EmployerDestinationRoute) => {
    setMobileSidebarOpen(false);
    if (route === activeRoute) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    onNavigate(route);
  };

  const handleSidebarNotifications = () => {
    setMobileSidebarOpen(false);
    setProfileMenuOpen(false);
    setNotificationsOpen((prev) => !prev);
  };

  const sidebarItems: Array<{
    id: string;
    label: string;
    icon: React.FC<{ className?: string }>;
    route?: EmployerDestinationRoute;
    badge?: number;
    onClick: () => void;
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      route: 'overview',
      onClick: () => handleSidebarNav('overview'),
    },
    {
      id: 'organization-profile',
      label: 'Organization Profile',
      icon: Building2,
      route: 'organization-profile',
      onClick: () => handleSidebarNav('organization-profile'),
    },
    {
      id: 'create-vacancy',
      label: 'Create Vacancy',
      icon: PlusCircle,
      route: 'create-vacancy',
      onClick: () => handleSidebarNav('create-vacancy'),
    },
    {
      id: 'manage-vacancies',
      label: 'Manage Vacancies',
      icon: Briefcase,
      route: 'manage-vacancies',
      badge: vacanciesCount,
      onClick: () => handleSidebarNav('manage-vacancies'),
    },
    {
      id: 'recommended-candidates',
      label: 'Recommended Candidates',
      icon: Sparkles,
      route: 'recommended-candidates',
      badge: recommendedCandidatesCount,
      onClick: () => handleSidebarNav('recommended-candidates'),
    },
    {
      id: 'applicants',
      label: 'Applicants',
      icon: Users,
      route: 'applicants',
      badge: applicantsCount,
      onClick: () => handleSidebarNav('applicants'),
    },
    {
      id: 'recruitment-pipeline',
      label: 'Recruitment Pipeline',
      icon: GitBranch,
      route: 'recruitment-pipeline',
      onClick: () => handleSidebarNav('recruitment-pipeline'),
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadCount > 0 ? unreadCount : undefined,
      onClick: handleSidebarNotifications,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      route: 'settings',
      onClick: () => handleSidebarNav('settings'),
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      {/* Sidebar Top: Brand Logo */}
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
          aria-label="Close employer navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Employer Organization Identity Card */}
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center gap-2.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-sm">
            <Building2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">
              {organizationName}
            </p>
            <p className="truncate text-[10px] font-medium text-indigo-300">
              Employer &amp; Recruiter Suite
            </p>
          </div>
        </div>
      </div>

      {/* Employer Sidebar Navigation */}
      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-3"
        aria-label="Employer Navigation"
      >
        {sidebarItems.map((item) => {
          const Icon = item.icon;
          const isNotificationsItem = item.id === 'notifications';
          const active =
            (item.route !== undefined && item.route === activeRoute) ||
            (isNotificationsItem && notificationsOpen);
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={
                item.route !== undefined && item.route === activeRoute
                  ? 'page'
                  : undefined
              }
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-[13px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-400 ${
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
                    isNotificationsItem
                      ? 'bg-indigo-500 text-white'
                      : active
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
      </nav>

      {/* Bottom Logout Action */}
      <div className="border-t border-slate-800 p-3">
        <button
          type="button"
          onClick={() => {
            setMobileSidebarOpen(false);
            onLogout();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-red-500/15 hover:text-red-300 focus:outline-none focus:ring-2 focus:ring-red-400"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Employer Left Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 bg-slate-900 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile & Tablet Slide-over Sidebar */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Employer navigation drawer"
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

      {/* Right Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* TOP HEADER */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            {/* Left: Mobile Drawer Button + Welcome & Organization Name */}
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 lg:hidden"
                aria-label="Open employer navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                    {headerTitle}
                  </h1>
                  <span className="hidden items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 xl:inline-flex">
                    <Building2 className="h-3 w-3" />
                    {organizationName}
                  </span>
                </div>
                <p className="hidden truncate text-xs text-slate-500 sm:block">
                  {organizationName} • {recruiterRole}
                </p>
              </div>
            </div>

            {/* Right: Search + Notifications + Recruiter Profile Menu */}
            <div className="flex items-center gap-2 sm:gap-3">
              <form
                onSubmit={handleSearchFormSubmit}
                className="relative hidden md:block md:w-60 lg:w-72"
              >
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={effectiveSearch}
                  onChange={(e) => handleSearchInputChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label="Search vacancies, candidates, and applications"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
                {effectiveSearch && (
                  <button
                    type="button"
                    onClick={() => handleSearchInputChange('')}
                    className="absolute right-2.5 top-2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </form>

              {/* Notifications Button & Panel */}
              <div ref={notificationRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setNotificationsOpen((prev) => !prev);
                  }}
                  aria-label="Open employer notifications panel"
                  aria-expanded={notificationsOpen}
                  className={`relative inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    notificationsOpen
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Bell className="h-[18px] w-[18px]" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-indigo-600 px-1 font-mono text-[10px] font-bold text-white ring-2 ring-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div
                    role="region"
                    aria-label="Employer notifications panel"
                    className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated sm:w-96"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                      <div className="flex items-center gap-2">
                        <h2 className="font-display text-sm font-bold text-slate-900">
                          Recruitment Alerts
                        </h2>
                        {unreadCount > 0 && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
                            {unreadCount} new
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-slate-500">
                          {notificationsError
                            ? 'Recruitment alerts could not be loaded. Try again later.'
                            : notificationsLoaded
                              ? 'No recruitment alerts yet. Candidate applications and interview events will appear here.'
                              : 'Loading recruitment alerts?'}
                        </div>
                      ) : (
                        notifications.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNotificationClick(item)}
                            className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 ${
                              item.unread ? 'bg-indigo-50/35' : 'bg-white'
                            }`}
                          >
                            <span
                              className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                                item.unread ? 'bg-indigo-600' : 'bg-slate-300'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-xs font-bold text-slate-900">
                                  {item.title}
                                </p>
                                <span className="shrink-0 text-[10px] text-slate-400">
                                  {item.timestamp}
                                </span>
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                {item.message}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs">
                      <span className="text-slate-500">
                        {notificationsError
                          ? 'Recruitment alert service unavailable'
                          : notificationsLoaded
                            ? 'Live recruitment feed'
                            : 'Loading recruitment alerts'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        className="font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Recruiter Profile Menu */}
              <div ref={profileMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen(false);
                    setProfileMenuOpen((prev) => !prev);
                  }}
                  aria-label="Open recruiter profile menu"
                  aria-expanded={profileMenuOpen}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 pr-2.5 text-left transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-slate-800 to-indigo-700 font-display text-xs font-bold text-white shadow-sm">
                    {recruiterInitials}
                  </span>
                  <span className="hidden max-w-[115px] truncate text-xs font-semibold text-slate-800 sm:inline">
                    {recruiterName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Recruiter profile menu"
                    className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated"
                  >
                    <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                      <p className="truncate font-display text-sm font-bold text-slate-900">
                        {recruiterName}
                      </p>
                      <p className="truncate text-[11px] font-semibold text-indigo-600">
                        {organizationName}
                      </p>
                      <p className="truncate font-mono text-[10px] text-slate-500">
                        {user.email}
                      </p>
                    </div>

                    <div className="p-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onNavigate('organization-profile');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Building2 className="h-4 w-4 text-slate-400" />
                        Organization Profile
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onNavigate('create-vacancy');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <PlusCircle className="h-4 w-4 text-slate-400" />
                        Create Vacancy
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onNavigate('settings');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Settings className="h-4 w-4 text-slate-400" />
                        Settings
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onNavigateToLanding();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <ExternalLink className="h-4 w-4 text-slate-400" />
                        Landing Page
                      </button>
                    </div>

                    <div className="border-t border-slate-100 p-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onLogout();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Logout
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Search Bar */}
          {onSearchChange && (
            <div className="border-t border-slate-100 px-4 py-2.5 md:hidden">
              <form onSubmit={handleSearchFormSubmit} className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={effectiveSearch}
                  onChange={(e) => handleSearchInputChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label="Search vacancies, candidates, and applications"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
                {effectiveSearch && (
                  <button
                    type="button"
                    onClick={() => handleSearchInputChange('')}
                    className="absolute right-2.5 top-2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </form>
            </div>
          )}
        </header>

        {/* Main Workspace Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
};
