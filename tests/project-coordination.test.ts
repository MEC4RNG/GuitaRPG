import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

type ProjectState = {
  project: string;
  phase: {
    id: number;
    name: string;
    status: string;
  };
  production_development_branch: string;
  legacy_branch: {
    name: string;
    preserve: boolean;
    production_cutover_authorized: boolean;
  };
  last_terminal_ticket: {
    id: string;
    status: string;
  };
  active_ticket: null | {
    id: string;
    status: string;
  };
  next_ticket: null | {
    id: string;
    authorized_to_start: boolean;
  };
  execution_status: string;
};

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("GuitaRPG Master Build Plan coordination state", () => {
  const state = JSON.parse(read("docs/project-state.json")) as ProjectState;
  const plan = read("docs/MASTER-BUILD-PLAN.md");

  it("declares the repository operating authority", () => {
    expect(state.project).toBe("GuitaRPG");
    expect([5, 6]).toContain(state.phase.id);
    expect(["Learning & Practice Tooling", "Hardening & Launch"]).toContain(state.phase.name);
    expect(["IN_PROGRESS", "COMPLETE"]).toContain(state.phase.status);
    expect(state.production_development_branch).toBe("v1-production");
    expect(plan).toContain("# GuitaRPG Master Build Plan");
    expect(plan).toContain("## 12. Chat ↔ Codex operating model");
    expect(plan).toContain("## 14. Handoff protocol");
    expect(plan).toContain("## 22. Critical path");
  });

  it("preserves the legacy branch until explicit cutover", () => {
    expect(state.legacy_branch).toEqual({
      name: "main",
      preserve: true,
      production_cutover_authorized: false,
    });
  });

  it("preserves completed prerequisites after REL-005 closes", () => {
    const remediationTicket = read("docs/tickets/TAX-003-R1.md");
    const playerTicket = read("docs/tickets/PLY-002.md");

    expect(remediationTicket).toContain(
      "**COMPLETE — STAGING TUNING CONTEXT REMEDIATION VERIFIED**",
    );

    expect([
      "P5-GATE-001",
      "P6-SCOPE-001",
      "DATA-003",
      "DATA-004",
      "SEC-001",
      "UX-005",
      "P6-REBASE-001",
      "QST-006",
      "QST-007",
      "UX-006",
      "CODEX-002",
      "JRN-001",
      "JRN-002",
      "JRN-003",
      "JRN-000",
      "SU-EDU-003",
    ]).toContain(state.last_terminal_ticket.id);
    expect(state.last_terminal_ticket.status).toBe("COMPLETE");
    expect(
      state.active_ticket === null ||
        [
          "P5-GATE-001",
          "P6-SCOPE-001",
          "DATA-003",
          "DATA-004",
          "SEC-001",
          "UX-005",
          "UX-006",
          "CODEX-002",
          "JRN-001",
          "JRN-002",
          "JRN-003",
          "JRN-004",
          "SU-EDU-003",
          "SU-LP-004",
          "SU-INT-001",
          "SU-LP-005",
          "SU-LP-006",
          "SU-LP-007",
        ].includes(state.active_ticket.id),
    ).toBe(true);
    expect(read("docs/tickets/P5-GATE-001.md")).toContain("**Status:** COMPLETE / PASS");
    if (state.phase.id === 6)
      expect(read("docs/tickets/P6-SCOPE-001.md")).toMatch(
        /\*\*Status:\*\* (IN PROGRESS|COMPLETE)/,
      );
    expect(read("docs/tickets/REL-005.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/QST-004.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/CODEX-001.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/PLY-003.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/UX-004.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/UX-001-R1.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/P5-SCOPE-001.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/P5-SCOPE-001-R1.md")).toContain("**Status:** BLOCKED / SUPERSEDED");
    expect(read("docs/tickets/P5-SCOPE-001-R2.md")).toContain("**Status:** BLOCKED / SUPERSEDED");
    expect(read("docs/tickets/P5-SCOPE-001-R3.md")).toContain(
      "**Status:** BLOCKED / NOT COMMITTED IMPLEMENTATION",
    );
    expect(read("docs/tickets/P5-SCOPE-001-R4.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/P4-GATE-001.md")).toContain("**Status:** COMPLETE / PASS");
    expect(read("docs/tickets/REL-004.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/TRN-004.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/EVD-002.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/SES-001.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/SES-002.md")).toContain("**Status:** COMPLETE");
    expect(playerTicket).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/ONB-001.md")).toContain(
      "**COMPLETE — ONBOARDING AND CALIBRATION FOUNDATION VERIFIED**",
    );
  });

  it("keeps P5-GATE-001 lifecycle and cutover boundaries coherent", () => {
    if (state.active_ticket) {
      expect(state.phase.status).toBe("IN_PROGRESS");
      if (state.active_ticket.id === "P6-SCOPE-001") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(state.active_ticket.status).toBe("IN_PROGRESS");
        expect(state.next_ticket).toBeNull();
        expect(state.execution_status).toBe("P6_SCOPE_001_IN_PROGRESS");
        return;
      }
      if (state.active_ticket.id === "DATA-003") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(state.active_ticket.status).toBe("IN_PROGRESS");
        expect(state.next_ticket).toMatchObject({ id: "DATA-004", authorized_to_start: false });
        expect(state.execution_status).toBe("DATA_003_IN_PROGRESS");
        return;
      }
      if (state.active_ticket.id === "DATA-004") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(state.active_ticket.status).toBe("IN_PROGRESS");
        expect(state.next_ticket).toMatchObject({ id: "SEC-001", authorized_to_start: false });
        expect(state.execution_status).toBe("DATA_004_IN_PROGRESS");
        return;
      }
      if (state.active_ticket.id === "SEC-001") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(state.active_ticket.status).toBe("IN_PROGRESS");
        expect(state.next_ticket).toMatchObject({ id: "UX-005", authorized_to_start: false });
        expect(state.execution_status).toBe("SEC_001_IN_PROGRESS");
        return;
      }
      if (state.active_ticket.id === "UX-005") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(["IN_PROGRESS", "AWAITING_EXTERNAL_EVIDENCE"]).toContain(state.active_ticket.status);
        expect(state.next_ticket).toMatchObject({ id: "OPS-001", authorized_to_start: false });
        expect(["UX_005_IN_PROGRESS", "UX_005_AWAITING_EXTERNAL_EVIDENCE"]).toContain(
          state.execution_status,
        );
        return;
      }
      if (state.active_ticket.id === "UX-006") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(["IN_PROGRESS", "AWAITING_USER_VISUAL_REVIEW"]).toContain(
          state.active_ticket.status,
        );
        expect(state.next_ticket).toMatchObject({ id: "CODEX-002", authorized_to_start: false });
        expect(["UX_006_IMPLEMENTATION_IN_PROGRESS", "AWAITING_USER_VISUAL_REVIEW"]).toContain(
          state.execution_status,
        );
        return;
      }
      if (state.active_ticket.id === "CODEX-002") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(["IN_PROGRESS", "AWAITING_USER_VISUAL_REVIEW"]).toContain(
          state.active_ticket.status,
        );
        expect(state.next_ticket).toMatchObject({ id: "QST-008", authorized_to_start: false });
        expect(["CODEX_002_IMPLEMENTATION_IN_PROGRESS", "AWAITING_USER_VISUAL_REVIEW"]).toContain(
          state.execution_status,
        );
        return;
      }
      if (state.active_ticket.id === "JRN-001") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(state.active_ticket.status).toBe("AWAITING_USER_INTERACTIVE_REVIEW");
        expect(state.next_ticket).toMatchObject({ id: "JRN-002", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_USER_INTERACTIVE_REVIEW");
        return;
      }
      if (state.active_ticket.id === "JRN-002") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(["IN_PROGRESS", "AWAITING_USER_INTERACTIVE_REVIEW"]).toContain(
          state.active_ticket.status,
        );
        expect(state.next_ticket).toMatchObject({ id: "JRN-003", authorized_to_start: false });
        expect(["JRN_002_IN_PROGRESS", "AWAITING_USER_INTERACTIVE_REVIEW"]).toContain(
          state.execution_status,
        );
        return;
      }
      if (state.active_ticket.id === "JRN-003") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(["IN_PROGRESS", "AWAITING_USER_INTERACTIVE_REVIEW"]).toContain(
          state.active_ticket.status,
        );
        expect(state.next_ticket).toMatchObject({ id: "JRN-004", authorized_to_start: false });
        expect(["JRN_003_IN_PROGRESS", "AWAITING_USER_INTERACTIVE_REVIEW"]).toContain(
          state.execution_status,
        );
        return;
      }
      if (state.active_ticket.id === "JRN-004") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(["IN_PROGRESS", "AWAITING_USER_INTERACTIVE_REVIEW"]).toContain(
          state.active_ticket.status,
        );
        expect(state.next_ticket).toMatchObject({ id: "JRN-005", authorized_to_start: false });
        expect(["JRN_004_IN_PROGRESS", "AWAITING_USER_INTERACTIVE_REVIEW"]).toContain(
          state.execution_status,
        );
        expect(read("docs/tickets/JRN-004.md")).toMatch(
          /\*\*Status:\*\* (?:IN PROGRESS|AWAITING USER INTERACTIVE REVIEW)/,
        );
        return;
      }
      if (state.active_ticket.id === "SU-INT-001") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(state.active_ticket).toMatchObject({
          status: "IN_PROGRESS",
          branch: "codex/su-int-001-learning-foundation",
        });
        expect(state.last_terminal_ticket.id).toBe("SU-EDU-003");
        expect(state.next_ticket).toMatchObject({ id: "SU-TRN-001", authorized_to_start: true });
        expect(state.execution_status).toBe("SU_INT_001_M2_STAGING_ACCEPTED");
        expect(state).toMatchObject({
          integration_reviews: {
            guided_learning: { id: "SU-LP-004", owner_acceptance: "PENDING" },
            codex_remediation: { id: "SU-CODEX-VAL-002", owner_acceptance: "PENDING" },
            m2_hosted_preview_authorized: true,
            m2_staging_verification: {
              owner_acceptance: "ACCEPTED",
              accepted_date: "2026-12-04",
              accepted_commit: "7468a945da77bb3b56705c52ec4b906c2d204f85",
            },
            m3_private_beta: {
              checklist_status: "PREPARED",
              checklist: "docs/tickets/SU-BETA-READINESS-001.md",
              staging_checks: {
                workbook_recovery: "ACCEPTED",
                tenant_isolation: "ACCEPTED",
                accepted_date: "2026-12-04",
                accepted_commit: "7468a945da77bb3b56705c52ec4b906c2d204f85",
              },
              release_authorized: false,
              tester_invitations_authorized: false,
            },
          },
          protected_closeout: {
            id: "JRN-004",
            status: "AWAITING_USER_INTERACTIVE_REVIEW",
            next_ticket: { id: "JRN-005", authorized_to_start: false },
          },
        });
        expect(read("docs/tickets/SU-BETA-READINESS-001.md")).toContain("G09");
        return;
      }
      if (state.active_ticket.id === "SU-LP-007") {
        const pinned = "08f0a7df4f4608349e8667ff8d52f69cba38bd61";
        expect(state.active_ticket).toMatchObject({
          status: "IN_PROGRESS",
          branch: "codex/su-lp-007-contextual-navigation",
        });
        expect(state.execution_status).toBe("SU_LP_007_IN_PROGRESS");
        expect(state).toMatchObject({
          integration_reviews: {
            adaptive_workspace_baseline: { id: "SU-LP-006", pinned_commit: pinned },
            m2_staging_verification: { owner_acceptance: "ACCEPTED" },
            m3_private_beta: {
              staging_checks: { workbook_recovery: "ACCEPTED", tenant_isolation: "ACCEPTED" },
              release_authorized: false,
              tester_invitations_authorized: false,
            },
          },
        });
        expect(read("docs/tickets/SU-LP-007.md")).toContain(pinned);
        return;
      }
      if (state.active_ticket.id === "SU-LP-006") {
        const reviewed = "844b73b2fbe686764334e0e0c6cd891205437de0";
        expect(state.active_ticket).toMatchObject({
          status: "IN_PROGRESS",
          branch: "codex/su-lp-006-adaptive-workspace",
        });
        expect(state.execution_status).toBe("SU_LP_006_IN_PROGRESS");
        expect(state).toMatchObject({
          integration_reviews: {
            learning_workspace_baseline: { id: "SU-LP-005", owner_reviewed_commit: reviewed },
            m2_staging_verification: { owner_acceptance: "ACCEPTED" },
            m3_private_beta: {
              staging_checks: { workbook_recovery: "ACCEPTED", tenant_isolation: "ACCEPTED" },
              release_authorized: false,
              tester_invitations_authorized: false,
            },
          },
        });
        expect(read("docs/tickets/SU-LP-006.md")).toContain(reviewed);
        return;
      }
      if (state.active_ticket.id === "SU-LP-005") {
        expect(state.active_ticket).toMatchObject({
          status: "IN_PROGRESS",
          branch: "codex/su-lp-005-interactive-learning",
        });
        expect(state.execution_status).toBe("SU_LP_005_IN_PROGRESS");
        expect(state).toMatchObject({
          integration_reviews: {
            m2_staging_verification: { owner_acceptance: "ACCEPTED" },
            m3_private_beta: {
              staging_checks: { workbook_recovery: "ACCEPTED", tenant_isolation: "ACCEPTED" },
              release_authorized: false,
              tester_invitations_authorized: false,
            },
          },
        });
        expect(read("docs/tickets/SU-LP-005.md")).toContain(
          "7468a945da77bb3b56705c52ec4b906c2d204f85",
        );
        return;
      }
      if (state.active_ticket.id === "SU-LP-004") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(state.active_ticket).toMatchObject({
          status: "IN_PROGRESS",
          branch: "codex/su-lp-004-guided-learning",
        });
        expect(state.last_terminal_ticket.id).toBe("SU-EDU-003");
        expect(state.next_ticket).toMatchObject({ id: "SU-TRN-001", authorized_to_start: true });
        expect(state.execution_status).toBe("SU_LP_004_IN_PROGRESS");
        return;
      }
      if (state.active_ticket.id === "SU-EDU-003") {
        expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
        expect(["IN_PROGRESS", "AWAITING_USER_INTERACTIVE_REVIEW"]).toContain(
          state.active_ticket.status,
        );
        expect(state).toMatchObject({
          private_beta: {
            tester_branch: "mus-003-save-codex-interactives",
            verified_baseline_commit: "7500b45ff8ef2868750f1583148127ce73dd0c23",
            implementation_branch: "codex/su-edu-003-first-notes",
          },
          next_ticket: { id: "SU-TRN-001", authorized_to_start: false },
          protected_closeout: {
            id: "JRN-004",
            status: "AWAITING_USER_INTERACTIVE_REVIEW",
            pull_request: 13,
            target_branch: "v1-production",
            next_ticket: { id: "JRN-005", authorized_to_start: false },
          },
        });
        const inProgress = state.active_ticket.status === "IN_PROGRESS";
        expect(state.execution_status).toBe(
          inProgress ? "SU_EDU_003_IN_PROGRESS" : "AWAITING_USER_INTERACTIVE_REVIEW",
        );
        expect(read("docs/tickets/SU-EDU-003.md")).toContain(
          inProgress ? "**Status:** IN PROGRESS" : "**Status:** AWAITING USER INTERACTIVE REVIEW",
        );
        expect(read("docs/tickets/JRN-004.md")).toContain(
          "**Status:** AWAITING USER INTERACTIVE REVIEW",
        );
        return;
      }
      expect(state.active_ticket).toMatchObject({ id: "P5-GATE-001", status: "IN_PROGRESS" });
      expect(state.next_ticket).toBeNull();
      expect(state.execution_status).toBe("P5_GATE_001_IN_PROGRESS");
    } else if (state.phase.id === 5) {
      expect(state.phase.status).toBe("COMPLETE");
      expect(state.next_ticket).toMatchObject({ id: "P6-SCOPE-001", authorized_to_start: false });
      expect(state.execution_status).toBe("AWAITING_EXPLICIT_P6_SCOPE_001_AUTHORIZATION");
    } else {
      expect(state.phase).toEqual({ id: 6, name: "Hardening & Launch", status: "IN_PROGRESS" });
      if (state.last_terminal_ticket.id === "DATA-003") {
        expect(state.next_ticket).toMatchObject({ id: "DATA-004", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_DATA_004_AUTHORIZATION");
      } else if (state.last_terminal_ticket.id === "DATA-004") {
        expect(state.next_ticket).toMatchObject({ id: "SEC-001", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_SEC_001_AUTHORIZATION");
      } else if (state.last_terminal_ticket.id === "SEC-001") {
        expect(state.next_ticket).toMatchObject({ id: "UX-005", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_UX_005_AUTHORIZATION");
      } else if (state.last_terminal_ticket.id === "UX-005") {
        expect(state.next_ticket).toMatchObject({ id: "OPS-001", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_OPS_001_AUTHORIZATION");
      } else if (state.last_terminal_ticket.id === "P6-REBASE-001") {
        expect(state.next_ticket).toMatchObject({ id: "QST-006", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_QST_006_AUTHORIZATION");
        expect(read("docs/tickets/QST-005.md")).toContain("COMPLETE — DESIGN CONTRACT");
        expect(read("docs/tickets/P6-REBASE-001.md")).toContain("**Status:** COMPLETE");
      } else if (state.last_terminal_ticket.id === "QST-006") {
        expect(state.next_ticket).toMatchObject({ id: "QST-007", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_QST_007_AUTHORIZATION");
        expect(read("docs/tickets/QST-006.md")).toContain("**Status:** COMPLETE");
      } else if (state.last_terminal_ticket.id === "QST-007") {
        expect(state.next_ticket).toMatchObject({ id: "UX-006", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_UX_006_AUTHORIZATION");
        expect(read("docs/tickets/QST-007.md")).toContain("**Status:** COMPLETE");
      } else if (state.last_terminal_ticket.id === "UX-006") {
        expect(state.next_ticket).toMatchObject({ id: "CODEX-002", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_CODEX_002_AUTHORIZATION");
        expect(read("docs/tickets/UX-006.md")).toContain("**Status:** COMPLETE");
      } else if (state.last_terminal_ticket.id === "CODEX-002") {
        expect(state.next_ticket).toMatchObject({ id: "QST-008", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_QST_008_AUTHORIZATION");
        expect(read("docs/tickets/CODEX-002.md")).toContain("**Status:** COMPLETE");
      } else if (state.last_terminal_ticket.id === "JRN-001") {
        expect(state.next_ticket).toMatchObject({ id: "JRN-002", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_JRN_002_AUTHORIZATION");
        expect(read("docs/tickets/JRN-001.md")).toContain("**COMPLETE — USER ACCEPTED**");
      } else if (state.last_terminal_ticket.id === "JRN-002") {
        expect(state.active_ticket).toBeNull();
        expect(state.next_ticket).toMatchObject({ id: "JRN-003", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_JRN_003_AUTHORIZATION");
        expect(read("docs/tickets/JRN-002.md")).toContain("**COMPLETE — USER ACCEPTED");
      } else if (state.last_terminal_ticket.id === "JRN-003") {
        expect(state.active_ticket).toBeNull();
        expect(state.next_ticket).toMatchObject({ id: "JRN-004", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_JRN_004_AUTHORIZATION");
        expect(read("docs/tickets/JRN-003.md")).toContain("**COMPLETE — USER ACCEPTED**");
      } else if (state.last_terminal_ticket.id === "SU-EDU-003") {
        expect(state.last_terminal_ticket).toMatchObject({
          status: "COMPLETE",
          accepted_date: "2026-12-03",
          accepted_commit: "86023e9d11a72033d4fbb638dd3984b3c9d913a9",
        });
        expect(state.next_ticket).toMatchObject({ id: "SU-TRN-001", authorized_to_start: true });
        expect(state.execution_status).toBe("SU_TRN_001_AUTHORIZED");
        expect(read("docs/tickets/SU-EDU-003.md")).toContain(
          "**Status:** COMPLETE / OWNER ACCEPTED",
        );
        expect(read("docs/tickets/JRN-004.md")).toContain(
          "**Status:** AWAITING USER INTERACTIVE REVIEW",
        );
      } else if (state.last_terminal_ticket.id === "JRN-000") {
        expect(state.next_ticket).toMatchObject({ id: "JRN-001", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_JRN_001_AUTHORIZATION");
        expect(read("docs/tickets/JRN-000.md")).toContain("**Status:** COMPLETE");
      } else {
        expect(state.next_ticket).toMatchObject({ id: "DATA-003", authorized_to_start: false });
        expect(state.execution_status).toBe("AWAITING_EXPLICIT_DATA_003_AUTHORIZATION");
      }
    }
    expect(state.legacy_branch.production_cutover_authorized).toBe(false);
    expect(read("docs/tickets/ONB-001-R1.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/HIST-001.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/REL-002.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/P2-GATE-001.md")).toContain("**Status:** COMPLETE / PASS");
    expect(read("docs/tickets/PROG-002.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/PROG-003.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/PROG-004.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/TAX-004.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/PROG-005.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/UX-003.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/PROG-006.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/REL-003.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/P3-GATE-001.md")).toContain("**Status:** COMPLETE / PASS");
    expect(read("docs/tickets/TRN-001.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/TRN-002.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/QST-003-R2.md")).toContain("**Status:** COMPLETE");
    expect(read("docs/tickets/TRN-003.md")).toContain("**Status:** COMPLETE");
    expect(plan).toContain("`REL-002` — core-loop integration tests");
    expect(plan).toContain("`P2-GATE-001` — Core Quest Loop integration gate — COMPLETE / PASS");
  });

  it("provides Codex-facing repository instructions", () => {
    const agents = read("AGENTS.md");
    expect(agents).toContain("docs/MASTER-BUILD-PLAN.md");
    expect(agents).toContain("docs/project-state.json");
    expect(agents).toContain("one authorized ticket or remediation at a time");
  });
});
