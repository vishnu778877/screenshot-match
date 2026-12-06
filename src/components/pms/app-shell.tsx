import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  ChevronDown,
  Sparkles,
  Sunset,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Moon,
  Sun,
  LogOut,
  Menu,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useWorkspace } from "@/lib/pms/store";
import { businessDate } from "@/lib/pms/formatters";
import { meOptions, useMocks } from "@/lib/pms/queries";
import { getOidcManager } from "@/lib/pms/oidc";
import { properties, users } from "@/mocks/fixtures";
import { navigation, type NavigationItem } from "./navigation";
import { isFeatureEnabled } from "@/lib/pms/features";
import { CopilotPanel } from "./copilot";
import { propertyListOptions } from "@/lib/pms/settings-api";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { workspaceOptions, useLiveUpdates } from "@/lib/pms/workflow-api";
import { OperationsBoundary } from "./operations/shared";
import { PhraseResults } from "./operations/phrase-results";
export function AppShell({ children }: { children: ReactNode }) {
  const s = useWorkspace();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [hydrated, setHydrated] = useState(false);
  const [realReady, setRealReady] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [notifications, setNotifications] = useState(false);
  const [read, setRead] = useState(false);
  const {
    data: user,
    isError,
    refetch,
  } = useQuery({
    ...meOptions(s.role),
    enabled: hydrated && !s.signedOut && (useMocks() || realReady),
  });
  const { data: propertyRecords } = useQuery({
    ...propertyListOptions(),
    enabled: hydrated && !s.signedOut && (useMocks() || realReady),
  });
  const currentProperties = propertyRecords ?? properties;
  const property = currentProperties.find((p) => p.id === s.propertyId);
  const { data: operations } = useQuery({
    ...workspaceOptions(s.propertyId),
    enabled: hydrated && !s.signedOut && (useMocks() || realReady),
  });
  const pendingApprovals = operations?.decisions.filter((d) => d.status === "Pending").length ?? 0;
  useLiveUpdates(hydrated && !s.signedOut && (useMocks() || realReady));
  const allowedProperties = currentProperties.filter((p) => user?.propertyIds.includes(p.id));
  useEffect(() => {
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (useMocks() || location.pathname === "/sign-in") return;
    let active = true;
    getOidcManager()
      .then((m) => m.getUser())
      .then((identity) => {
        if (!active) return;
        if (!identity || identity.expired) {
          void navigate({ to: "/sign-in", replace: true });
        } else setRealReady(true);
      })
      .catch(() => {
        if (active) void navigate({ to: "/sign-in", replace: true });
      });
    return () => {
      active = false;
    };
  }, [location.pathname, navigate]);
  useEffect(() => {
    if (!useMocks() && user && !user.propertyIds.includes(s.propertyId)) {
      const first = user.propertyIds[0];
      if (first) s.setProperty(first);
    }
  }, [user, s.propertyId, s.setProperty]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", s.dark);
    document.documentElement.classList.toggle("large-touch", s.largeTouch);
  }, [s.dark, s.largeTouch]);
  useEffect(() => {
    setMobile(false);
  }, [location.pathname]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  if (location.pathname === "/sign-in") return <>{children}</>;
  if (!useMocks() && !realReady)
    return (
      <div className="signin">
        <p className="text-muted-foreground">Connecting to your staff account…</p>
      </div>
    );
  if (s.signedOut)
    return (
      <div className="signin">
        <div className="signin-form">
          <span className="brand-icon">
            <Sunset />
          </span>
          <h1>Your shift, connected.</h1>
          <p>Sign in to The Halden workspace.</p>
          <Button asChild>
            <Link to="/sign-in">Sign in</Link>
          </Button>
        </div>
      </div>
    );
  const searchItems = navigation
    .flatMap<NavigationItem>((group) => [...group.items])
    .filter(
      (item) =>
        isFeatureEnabled(item.phase) && item.label.toLowerCase().includes(search.toLowerCase()),
    );
  return (
    <>
      <header className="topbar">
        <Button
          variant="ghost"
          size="icon"
          className="mobile-trigger"
          aria-label="Toggle navigation"
          onClick={() => setMobile(!mobile)}
        >
          <Menu size={20} />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="property-button">
              <span className="brand-icon">
                <Sunset size={23} />
              </span>
              {property?.name}
              <ChevronDown size={14} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel>Halden Hospitality</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {allowedProperties.map((p) => (
              <DropdownMenuItem key={p.id} onClick={() => s.setProperty(p.id)}>
                <div className="flex-1">
                  <strong className="text-sm">{p.name}</strong>
                  <p className="text-xs text-muted-foreground">{p.location}</p>
                </div>
                {p.id === s.propertyId && <Check size={16} />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="business-clock">
          <span className="text-muted-foreground">Business date</span>
          <strong>
            {businessDate(property?.businessDate ?? "2026-11-26")} · {property?.time}
          </strong>
        </div>
        <Button
          variant="ghost"
          className="global-search"
          onClick={() => setSearchOpen(true)}
          aria-label="Search workspace"
        >
          <Sparkles size={17} className="text-copilot" />
          <span>Search, ask or tell…</span>
          <kbd>⌘K</kbd>
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" className="copilot-status" aria-label="Copilot status">
              <span className="status-dot" />
              <span>
                Copilot<span className="agent-count"> · {pendingApprovals} pending</span>
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent>
            <h3 className="font-semibold mb-3">Copilot status</h3>
            <p className="text-sm mb-2">
              {operations?.aiEnabled && !operations.aiTripped
                ? "AI on · human approval required"
                : "Safe mode · manual work available"}
            </p>
            <p className="text-xs text-muted-foreground mb-4">
              {operations?.aiEnabled && !operations.aiTripped
                ? "3 active agents"
                : "0 active agents"}{" "}
              · {pendingApprovals} pending approvals
            </p>
            <Button variant="outline" className="w-full" onClick={s.toggleCopilot}>
              {s.copilotOpen ? "Hide Copilot" : "Show Copilot"}
            </Button>
            <Button asChild variant="link" className="w-full mt-2">
              <Link to="/decisions">Review Decisions</Link>
            </Button>
          </PopoverContent>
        </Popover>
        <Button
          variant="ghost"
          size="icon"
          className="notification-button"
          aria-label="Notifications"
          onClick={() => setNotifications(true)}
        >
          <Bell size={20} />
          {!read && <span className="notification-count">9</span>}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="user-button" aria-label="User menu">
              <span className="avatar">{user?.initials ?? "JB"}</span>
              <span className="user-text">
                <strong>{user?.name ?? "Jordan Blake"}</strong>
                <small>{user?.title ?? "Front desk agent"}</small>
              </span>
              <ChevronDown size={13} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>{user?.name}</DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link to="/preferences">My preferences</Link>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={s.toggleDark}>
              {s.dark ? <Sun size={16} /> : <Moon size={16} />}{" "}
              {s.dark ? "Light appearance" : "Dark appearance"}
            </DropdownMenuItem>
            {useMocks() && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Preview as</DropdownMenuLabel>
                {users.map((u) => (
                  <DropdownMenuItem
                    key={u.id}
                    onClick={() => {
                      queryClient.clear();
                      s.setRole(u.role);
                    }}
                  >
                    {u.role}
                    {u.role === s.role && <Check className="ml-auto" size={14} />}
                  </DropdownMenuItem>
                ))}
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={async () => {
                await queryClient.cancelQueries();
                queryClient.clear();
                if (!useMocks()) {
                  const manager = await getOidcManager();
                  await manager.signoutRedirect();
                  return;
                }
                s.signOut();
                await navigate({ to: "/sign-in", replace: true });
              }}
            >
              <LogOut size={15} />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <div className="app-body">
        <aside
          className={`sidebar ${s.sidebarCollapsed ? "collapsed" : ""} ${mobile ? "mobile-open" : ""}`}
          aria-label="Main navigation"
        >
          {navigation.map((group) => (
            <div className="nav-section" key={group.label}>
              {!s.sidebarCollapsed && <div className="nav-label">{group.label}</div>}
              {group.items
                .filter((item) => isFeatureEnabled(item.phase))
                .map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="nav-link"
                    title={s.sidebarCollapsed ? item.label : undefined}
                    activeOptions={{ exact: item.to !== "/settings/property" }}
                    activeProps={{ "data-status": "active" }}
                  >
                    <item.icon />
                    {!s.sidebarCollapsed && (
                      <>
                        <span>{item.label}</span>
                        {"count" in item && (
                          <span
                            className={
                              item.label === "Decisions" ? "count-badge ml-auto" : "nav-count"
                            }
                          >
                            {item.label === "Decisions"
                              ? pendingApprovals
                              : (operations?.reservations.filter(
                                  (r) =>
                                    r.status !== "Cancelled" &&
                                    r.stay.arrival === property?.businessDate,
                                ).length ?? 0)}
                          </span>
                        )}
                      </>
                    )}
                  </Link>
                ))}
            </div>
          ))}
          <div className="sidebar-footer">
            <Button
              variant="ghost"
              size="icon"
              aria-label={s.sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={s.toggleSidebar}
            >
              {s.sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </Button>
            {!s.sidebarCollapsed && <span>Halden workspace</span>}
          </div>
        </aside>
        <main className="workspace">
          {isError && (
            <div className="flex items-center justify-between mb-4 text-destructive text-sm">
              Staff details couldn’t be loaded.
              <Button variant="outline" onClick={() => refetch()}>
                Retry
              </Button>
            </div>
          )}
          <div className={`page-layout ${!s.copilotOpen ? "without-copilot" : ""}`}>
            <div className="main-column">{children}</div>
            {s.copilotOpen && (
              <div className="pt-[43px]">
                <OperationsBoundary>
                  <CopilotPanel />
                </OperationsBoundary>
              </div>
            )}
          </div>
        </main>
      </div>
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Search workspace</DialogTitle>
            <DialogDescription>Pages and hotel operations</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="absolute left-3 top-3 text-muted-foreground" size={16} />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pages or arrivals tomorrow deluxe…"
              className="pl-9"
              autoFocus
            />
          </div>
          <PhraseResults
            text={search}
            businessDate={property?.businessDate ?? "2026-11-26"}
            onClose={() => setSearchOpen(false)}
          />
          <div className="max-h-80 overflow-y-auto">
            {searchItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="search-result"
                onClick={() => setSearchOpen(false)}
              >
                <span className="flex gap-3 items-center">
                  <item.icon size={16} />
                  {item.label}
                </span>
                <span className="text-xs text-muted-foreground">Open</span>
              </Link>
            ))}
            {searchItems.length === 0 && (
              <p className="p-6 text-center text-muted-foreground">No results for “{search}”</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <Sheet open={notifications} onOpenChange={setNotifications}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Notifications</SheetTitle>
            <SheetDescription>Updates for {property?.name}</SheetDescription>
          </SheetHeader>
          <div className="mt-6 space-y-6">
            {[
              "Amira Rahman’s suite needs attention",
              "Friday rate recommendation expires at 16:00",
              "Grace Kim requested a manager",
            ].map((n, i) => (
              <div key={n} className="border-b pb-5">
                <span className="text-xs text-muted-foreground">
                  {i === 0 ? "Just now" : `${i * 6} minutes ago`}
                </span>
                <p className="font-medium mt-2">{n}</p>
              </div>
            ))}
            <Button variant="outline" onClick={() => setRead(true)}>
              {read ? "All notifications read" : "Mark all as read"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
