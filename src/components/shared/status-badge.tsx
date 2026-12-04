import { Badge } from "@/components/ui/badge";
import type {
  ApprovalStatus,
  AuditOutcome,
  TransactionStatus,
  UserRole,
  WorkflowStatus,
} from "@/types/opspilot";

export function TransactionStatusBadge({ status }: { status: TransactionStatus }) {
  switch (status) {
    case "success":
      return (
        <Badge variant="success">
          <span className="h-1.5 w-1.5 rounded-full bg-[#21C78A]" />
          Success
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="destructive">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F16F75]" />
          Failed
        </Badge>
      );
    case "pending":
      return (
        <Badge variant="warning">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F2B84B]" />
          Pending
        </Badge>
      );
  }
}

export function WorkflowStatusBadge({ status }: { status: WorkflowStatus }) {
  switch (status) {
    case "completed":
      return (
        <Badge variant="success">
          <span className="h-1.5 w-1.5 rounded-full bg-[#21C78A]" />
          Completed
        </Badge>
      );
    case "running":
      return (
        <Badge variant="info">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#65B7FF]" />
          Running
        </Badge>
      );
    case "waiting_for_approval":
      return (
        <Badge variant="warning">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#F2B84B]" />
          Waiting for Approval
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="destructive">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F16F75]" />
          Failed
        </Badge>
      );
    case "cancelled":
      return <Badge variant="secondary">Cancelled</Badge>;
    default:
      return <Badge variant="secondary">Pending</Badge>;
  }
}

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  switch (status) {
    case "approved":
      return <Badge variant="success">Approved</Badge>;
    case "rejected":
      return <Badge variant="destructive">Rejected</Badge>;
    default:
      return <Badge variant="warning">Pending</Badge>;
  }
}

export function AuditOutcomeBadge({ outcome }: { outcome: AuditOutcome }) {
  switch (outcome) {
    case "success":
      return <Badge variant="success">Success</Badge>;
    case "failure":
      return <Badge variant="destructive">Failure</Badge>;
    case "denied":
      return <Badge variant="destructive">Denied</Badge>;
    default:
      return <Badge variant="warning">Pending</Badge>;
  }
}

export function RoleBadge({ role }: { role: UserRole }) {
  switch (role) {
    case "admin":
      return <Badge variant="default">Admin</Badge>;
    case "analyst":
      return <Badge variant="info">Analyst</Badge>;
    case "operator":
      return <Badge variant="secondary">Operator</Badge>;
  }
}
