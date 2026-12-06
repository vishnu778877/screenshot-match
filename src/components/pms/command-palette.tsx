import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search, Plus, CalendarDays, Inbox, Clock, Bookmark, X, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/lib/pms/store";
import { searchOptions, searchHistoryOptions, useAdminWrite } from "@/lib/pms/admin-api";
import { navigation } from "./navigation";
import { isFeatureEnabled } from "@/lib/pms/features";
import type { SearchResult } from "@/lib/pms/admin-model";
import { PhraseResults } from "./operations/phrase-results";
export function CommandPalette({
  open,
  onOpenChange,
  businessDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessDate: string;
}) {
  const id = useWorkspace((s) => s.propertyId),
    role = useWorkspace((s) => s.role),
    navigate = useNavigate(),
    w = useAdminWrite();
  const [query, setQuery] = useState(""),
    [debounced, setDebounced] = useState(""),
    [saveOpen, setSaveOpen] = useState(false),
    [name, setName] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query), 180);
    return () => window.clearTimeout(t);
  }, [query]);
  const { data: results, isFetching } = useQuery({
    ...searchOptions(id, debounced),
    enabled: open && Boolean(debounced.trim()),
  });
  const { data: history } = useQuery({ ...searchHistoryOptions(id, role), enabled: open });
  const close = () => onOpenChange(false);
  const select = (r: SearchResult) => {
    void w.save("/search/history", "POST", { kind: "recent", item: r }, "Recent item saved");
    void navigate({
      to: r.kind === "reservation" ? "/bookings" : r.kind === "guest" ? "/guests" : "/rooms",
      search: { record: r.id },
    });
    close();
  };
  const items = navigation
    .flatMap((g) => [...g.items])
    .filter(
      (item) =>
        isFeatureEnabled(item.phase) && item.label.toLowerCase().includes(query.toLowerCase()),
    );
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="command-dialog">
          <DialogHeader className="sr-only">
            <DialogTitle>Search workspace</DialogTitle>
            <DialogDescription>Reservations, guests, rooms and quick actions</DialogDescription>
          </DialogHeader>
          <Command shouldFilter={false}>
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder="Search pages or arrivals tomorrow deluxe…"
              aria-label="Search workspace records"
            />
            <div className="px-4">
              <PhraseResults text={query} businessDate={businessDate} onClose={close} />
            </div>
            <CommandList>
              <CommandEmpty>
                {isFetching ? "Searching…" : "No matching records or pages"}
              </CommandEmpty>
              {!query && (
                <CommandGroup heading="Quick actions">
                  <CommandItem
                    onSelect={() => {
                      void navigate({ to: "/bookings", search: { newReservation: true } });
                      close();
                    }}
                  >
                    <Plus />
                    New reservation
                  </CommandItem>
                  <CommandItem
                    onSelect={() => {
                      void navigate({ to: "/bookings", search: { view: "availability" } });
                      close();
                    }}
                  >
                    <CalendarDays />
                    Open availability
                  </CommandItem>
                  <CommandItem
                    onSelect={() => {
                      void navigate({ to: "/decisions" });
                      close();
                    }}
                  >
                    <Inbox />
                    Open Decisions
                  </CommandItem>
                </CommandGroup>
              )}
              {(results ?? []).length > 0 && (
                <CommandGroup heading="Hotel records">
                  {results?.map((r) => (
                    <CommandItem key={`${r.kind}:${r.id}`} onSelect={() => select(r)}>
                      <Search />
                      <span className="command-record">
                        <strong>{r.title}</strong>
                        <small>{r.subtitle}</small>
                      </span>
                      <span className="status-chip">{r.kind}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {!query && (history?.recent.length ?? 0) > 0 && (
                <CommandGroup heading="Recent items">
                  {history?.recent.map((r) => (
                    <CommandItem key={`${r.kind}:${r.id}`} onSelect={() => select(r)}>
                      <Clock />
                      <span className="command-record">
                        <strong>{r.title}</strong>
                        <small>{r.subtitle}</small>
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {!query && (history?.saved.length ?? 0) > 0 && (
                <CommandGroup heading="Saved searches">
                  {history?.saved.map((s) => (
                    <CommandItem key={s.id} onSelect={() => setQuery(s.query)}>
                      <Bookmark />
                      <span className="flex-1">
                        {s.name}
                        <small className="block text-muted-foreground">{s.query}</small>
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove saved search ${s.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void w.save(
                            "/search/history",
                            "POST",
                            { kind: "remove", id: s.id },
                            "Saved search removed",
                          );
                        }}
                      >
                        <X size={12} />
                      </Button>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {items.length > 0 && (
                <CommandGroup heading="Pages">
                  {items.map((item) => (
                    <CommandItem
                      key={item.to}
                      onSelect={() => {
                        void navigate({ to: item.to });
                        close();
                      }}
                    >
                      <item.icon />
                      <span>{item.label}</span>
                      <ArrowRight className="ml-auto" />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
            {query && (
              <div className="command-save">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setName(query);
                    setSaveOpen(true);
                  }}
                >
                  <Bookmark />
                  Save this search
                </Button>
                <span>{isFetching ? "Searching…" : `${results?.length ?? 0} records`}</span>
              </div>
            )}
          </Command>
        </DialogContent>
      </Dialog>
      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save search</DialogTitle>
            <DialogDescription>{query}</DialogDescription>
          </DialogHeader>
          <Input
            aria-label="Saved search name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button
            disabled={w.pending}
            onClick={async () => {
              if (
                await w.save(
                  "/search/history",
                  "POST",
                  { kind: "save", query, name },
                  "Search saved",
                )
              )
                setSaveOpen(false);
            }}
          >
            Save search
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
