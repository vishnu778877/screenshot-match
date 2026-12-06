import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Sparkles, Check, PanelRightClose, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useWorkspace } from "@/lib/pms/store";
import { useOperations, useOperationWrite } from "@/lib/pms/workflow-api";
import type { DecisionType } from "@/lib/pms/workflow-model";
export function SuggestionCard({
  id,
  title,
  text,
  action,
  why,
  onAction,
  disabled = false,
}: {
  id: number;
  title: string;
  text: string;
  action: string;
  why: string;
  onAction?: () => void;
  disabled?: boolean;
}) {
  const dismiss = useWorkspace((s) => s.dismiss);
  return (
    <article className="suggestion">
      <h3>{title}</h3>
      <p>{text}</p>
      <div className="suggestion-actions">
        <Button
          disabled={disabled}
          title={disabled ? "AI is in safe mode" : action}
          onClick={onAction}
        >
          {action}
        </Button>
        <Button variant="ghost" onClick={() => dismiss(id)}>
          Not now
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" className="why">
              Why?
            </Button>
          </PopoverTrigger>
          <PopoverContent>
            <h3 className="font-semibold mb-2 text-sm">Why this suggestion?</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{why}</p>
          </PopoverContent>
        </Popover>
      </div>
    </article>
  );
}
export function CopilotPanel() {
  const location = useLocation(),
    db = useOperations(),
    w = useOperationWrite(),
    dismissed = useWorkspace((s) => s.dismissed),
    toggle = useWorkspace((s) => s.toggleCopilot);
  const path = location.pathname;
  const suggestions: {
    id: number;
    title: string;
    text: string;
    action: string;
    why: string;
    type: "Hold release" | "Guest merge" | "Oversell alert";
  }[] =
    path === "/guests"
      ? [
          {
            id: 31,
            title: "One guest, two profiles?",
            text: "James Wilson and J. Wilson share an email address and phone number.",
            action: "Create review",
            why: "Matching contact details suggest a duplicate. Staff must choose retained fields and confirm the merge.",
            type: "Guest merge",
          },
        ]
      : path === "/rooms"
        ? [
            {
              id: 41,
              title: "Review tomorrow’s suite demand",
              text: "The conference option is holding two suites. Review the option before assigning rooms.",
              action: "Create draft",
              why: "The option expires at 16:00. Releasing inventory requires an approved decision.",
              type: "Hold release",
            },
          ]
        : [
            {
              id: 11,
              title: "Release the unconfirmed suite option?",
              text: "Two suites are held for a conference with no rooming list. The option expires at 16:00.",
              action: "Create draft",
              why: "The hold is still active and reduces sellable inventory. Creating a draft does not release rooms.",
              type: "Hold release",
            },
            {
              id: 12,
              title: "Review the weekend demand signal",
              text: "Suite demand is building. Compare the remaining inventory before accepting the group.",
              action: "Create review",
              why: "Demand signals are advisory only. No rates or reservations will change without a person.",
              type: "Oversell alert",
            },
          ];
  const visible = suggestions.filter((s) => !dismissed.includes(s.id));
  return (
    <aside className="copilot-panel" aria-label="Copilot suggestions">
      <div className="copilot-heading">
        <Sparkles size={18} />
        <span>Copilot</span>
        <small>{visible.length} for this screen</small>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label="Hide Copilot"
          onClick={toggle}
        >
          <PanelRightClose size={14} />
        </Button>
      </div>
      {visible.map((s) => (
        <SuggestionCard
          key={s.id}
          {...s}
          disabled={!db.aiEnabled || db.aiTripped || w.pending}
          onAction={() => {
            void w.save(
              "/ai/suggestions",
              "POST",
              { type: s.type, title: s.title },
              "Draft added to Decisions",
            );
          }}
        />
      ))}
      {visible.length === 0 && (
        <p className="text-sm text-muted-foreground flex items-center gap-2">
          <Check size={16} />
          You’re all caught up.
        </p>
      )}
      <Button asChild variant="link" className="text-copilot px-0 mt-3">
        <Link to="/decisions">
          Review pending drafts
          <ArrowRight />
        </Link>
      </Button>
      <Button variant="outline" className="w-full mt-4" disabled title="Screen summaries are not available in Phase 0">Summarise this screen</Button>
    </aside>
  );
}
