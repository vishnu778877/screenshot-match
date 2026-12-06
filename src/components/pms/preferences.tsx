import { Moon, Hand, PanelRight, Globe } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/lib/pms/store";
export function PreferencesPage() {
  const s = useWorkspace();
  return (
    <>
      <h1>My preferences</h1>
      <p className="content-subtitle">Make the workspace feel right for your shift.</p>
      {[
        {
          title: "Dark appearance",
          text: "A quieter screen for evening and night shifts.",
          icon: Moon,
          checked: s.dark,
          change: s.toggleDark,
        },
        {
          title: "Large-touch controls",
          text: "More room for touchscreens and busy front desks.",
          icon: Hand,
          checked: s.largeTouch,
          change: s.toggleTouch,
        },
        {
          title: "Copilot panel",
          text: "Keep your suggestions beside the day’s work.",
          icon: PanelRight,
          checked: s.copilotOpen,
          change: s.toggleCopilot,
        },
      ].map((p) => (
        <div className="preference-row" key={p.title}>
          <div className="flex gap-4 items-start">
            <p.icon size={20} className="text-muted-foreground mt-1" />
            <div>
              <strong>{p.title}</strong>
              <p>{p.text}</p>
            </div>
          </div>
          <Switch checked={p.checked} onCheckedChange={p.change} aria-label={p.title} />
        </div>
      ))}
      <div className="preference-row">
        <div className="flex gap-4">
          <Globe size={20} className="text-muted-foreground" />
          <strong>Language</strong>
        </div>
        <span className="text-sm text-muted-foreground">English (United Kingdom)</span>
      </div>
    </>
  );
}
