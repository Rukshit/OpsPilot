import type { ActionName, UserRole } from "@/types/opspilot";

export const ROLE_CAPABILITIES: Record<
  UserRole,
  {
    label: string;
    description: string;
    allowedActions: ActionName[];
    canApproveOperations: boolean;
    canManageUsers: boolean;
    canViewAllAuditLogs: boolean;
    canExportReports: boolean;
  }
> = {
  admin: {
    label: "Admin",
    description:
      "Full operational access: manage users/roles, approve sensitive retries, view all audit logs, and execute workflows.",
    allowedActions: [
      "fetch_transactions",
      "filter_transactions",
      "analyze_failure_reasons",
      "calculate_failure_percentage",
      "calculate_transaction_statistics",
      "generate_report",
      "retry_eligible_transactions",
      "verify_transaction_status",
      "export_report",
    ],
    canApproveOperations: true,
    canManageUsers: true,
    canViewAllAuditLogs: true,
    canExportReports: true,
  },
  analyst: {
    label: "Analyst",
    description:
      "Investigate payment failures, analyze statistics, and generate/export verified reports. Cannot execute or approve retries.",
    allowedActions: [
      "fetch_transactions",
      "filter_transactions",
      "analyze_failure_reasons",
      "calculate_failure_percentage",
      "calculate_transaction_statistics",
      "generate_report",
      "verify_transaction_status",
      "export_report",
    ],
    canApproveOperations: false,
    canManageUsers: false,
    canViewAllAuditLogs: false,
    canExportReports: true,
  },
  operator: {
    label: "Operator",
    description:
      "Monitor transactions, run operational checks, and submit eligible retry requests (requires separate Admin approval).",
    allowedActions: [
      "fetch_transactions",
      "filter_transactions",
      "analyze_failure_reasons",
      "calculate_failure_percentage",
      "calculate_transaction_statistics",
      "generate_report",
      "retry_eligible_transactions",
      "verify_transaction_status",
    ],
    canApproveOperations: false,
    canManageUsers: false,
    canViewAllAuditLogs: false,
    canExportReports: false,
  },
};

export function isActionAllowedForRole(
  role: UserRole,
  action: ActionName
): boolean {
  return ROLE_CAPABILITIES[role].allowedActions.includes(action);
}

export function validatePlanPermissions(
  role: UserRole,
  actions: ActionName[]
): { allowed: boolean; deniedActions: ActionName[] } {
  const deniedActions = actions.filter(
    (action) => !isActionAllowedForRole(role, action)
  );
  return {
    allowed: deniedActions.length === 0,
    deniedActions,
  };
}

export function canApproveWorkflow(
  approverRole: UserRole,
  approverUserId: string,
  requestedByUserId: string,
  requiresSeparateApprover = true
): { allowed: boolean; reason?: string } {
  if (!ROLE_CAPABILITIES[approverRole].canApproveOperations) {
    return {
      allowed: false,
      reason: `Role '${approverRole}' is not authorized to approve sensitive operations.`,
    };
  }
  if (requiresSeparateApprover && approverUserId === requestedByUserId) {
    return {
      allowed: false,
      reason:
        "Separation of duties policy prevents users from approving their own requests.",
    };
  }
  return { allowed: true };
}
