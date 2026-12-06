import { useState } from "react";
import { Sparkles, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useWorkspace } from "@/lib/pms/store";
import { toast } from "sonner";
const suggestions = [
  {
    id: 1,
    title: "Let Copilot assign rooms on its own?",
    text: "You approved 9 of its room assignments this week and changed none. It could do clean-room assignments itself and tell you after.",
    action: "Set it up",
    why: "Nine of nine assignments were approved without changes. This recommendation only covers clean, available rooms; VIPs and exceptions still require your approval.",
  },
  {
    id: 2,
    title: "Offer late check-out to 6 guests leaving tomorrow",
    text: "Friday has 31 departures and housekeeping has spare capacity after 13:00. 4 of the 6 took it on past stays.",
    action: "Send 6 offers",
    why: "These six guests have eligible reservations and no same-day room conflicts. Four previously accepted late check-out. Housekeeping has confirmed capacity after 13:00.",
  },
];
export function SuggestionCard({ id, title, text, action, why }: (typeof suggestions)[number]) {
  const dismiss = useWorkspace((s) => s.dismiss);
  const [explanation, setExplanation] = useState(false);
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <article className="suggestion">
        <h3>{title}</h3>
        <p>{text}</p>
        <div className="suggestion-actions">
          <Button onClick={() => setConfirm(true)}>{action}</Button>
          <Button variant="ghost" onClick={() => dismiss(id)}>
            Not now
          </Button>
          <Button variant="ghost" className="why" onClick={() => setExplanation(true)}>
            Why?
          </Button>
        </div>
      </article>
      <Dialog open={explanation} onOpenChange={setExplanation}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Why this suggestion?</DialogTitle>
            <DialogDescription>{why}</DialogDescription>
          </DialogHeader>
          <span className="status-chip ai">Based on this property's activity</span>
        </DialogContent>
      </Dialog>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {id === 1 ? "Room assignment autonomy" : "Review late check-out offers"}
            </DialogTitle>
            <DialogDescription>
              {id === 1
                ? "Clean rooms only. VIP arrivals and room changes will continue to need approval."
                : "Six eligible guests · tomorrow after 13:00 · no room conflicts."}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This is a preview. No guest messages or hotel changes will be made.
          </p>
          <Button
            onClick={() => {
              dismiss(id);
              setConfirm(false);
              toast.success(
                id === 1
                  ? "Room assignment setup saved in this preview"
                  : "6 offers prepared in this preview",
              );
            }}
          >
            Confirm in preview
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
export function CopilotPanel() {
  const dismissed = useWorkspace((s) => s.dismissed);
  const visible = suggestions.filter((s) => !dismissed.includes(s.id));
  return (
    <aside className="copilot-panel" aria-label="Copilot suggestions">
      <div className="copilot-heading">
        <Sparkles size={18} />
        <span>Copilot</span>
        <small>{visible.length} for this screen</small>
      </div>
      {visible.map((s) => (
        <SuggestionCard key={s.id} {...s} />
      ))}
      {visible.length === 0 && (
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <Check size={16} /> You're all caught up.
        </div>
      )}
    </aside>
  );
}
