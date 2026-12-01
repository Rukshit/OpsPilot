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
      return <Badge variant="success">Success</Badge>;
    case "failed":
      return <Badge variant="destructive">Failed</Badge>;
    case "pending":
      return <Badge variant="warning">Pending</Badge>;
  }
}

export function WorkflowStatusBadge({ status }: { status: WorkflowStatus }) {
  switch (status) {
    case "completed":
      return <Badge variant="success">Completed</Badge>;
    case "running":
      return <Badge variant="info">Running</Badge>;
    case "waiting_for_approval":
      return <Badge variant="warning">Waiting for Approval</Badge>;
    case "failed":
      return <Badge variant="destructive">Failed</Badge>;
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
