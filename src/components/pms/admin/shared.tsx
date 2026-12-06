import { type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingsFrame } from "../settings/shared";
import { OperationsBoundary } from "../operations/shared";
import { useWorkspace } from "@/lib/pms/store";
import { meOptions } from "@/lib/pms/queries";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
export function AdminOnly({ children }: { children: ReactNode }) {
  const role = useWorkspace((s) => s.role),
    { data: user, isError } = useQuery(meOptions(role));
  if (!user || isError || user.role !== "Admin")
    return (
      <SettingsFrame>
        <div className="empty-state">
          <ShieldCheck size={30} />
          <h2>Administrator access only</h2>
          <p>
            {isError
              ? "Your staff account could not be verified."
              : "These settings require the Admin role."}
          </p>
          <Button asChild variant="outline">
            <Link to="/today">Back to Today</Link>
          </Button>
        </div>
      </SettingsFrame>
    );
  return <OperationsBoundary>{children}</OperationsBoundary>;
}
export function ConfirmChange({
  open,
  onClose,
  title,
  description,
  onConfirm,
  pending,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  onConfirm: () => void;
  pending: boolean;
  children?: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && !pending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        <div className="flex gap-2 justify-end">
          <Button variant="outline" disabled={pending} onClick={onClose}>
            Back
          </Button>
          <Button disabled={pending} onClick={onConfirm}>
            {pending ? "Saving…" : "Confirm changes"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
