---
title: "Papliba — Azure Enterprise Platform"
description: "My personal 5-subscription Azure Landing Zone, AI platform, event-driven policy inventory, and Backstage developer portal."
date: 2026-12-06
tags:
  - papliba
  - azure
  - landing-zones
  - azure-policy
  - developer-tools
draft: false
---

**Papliba** is my personal cloud platform and product lab, built to apply enterprise Azure Landing Zone, AI governance, and internal developer platform patterns end to end.

## Platform architecture

| Layer | Implementation |
| --- | --- |
| **Management groups & vending** | CAF-aligned hierarchy (`Platform`, `Landing zones`, `Sandboxes`, `Decommissioned`) across five subscriptions with Terraform (`azurerm` + `azapi`), HCP Terraform workspaces, mandatory FinOps tags, monthly budgets, and per-workload Entra OIDC managed identities. |
| **Networking & IPAM** | Evaluated Azure Virtual WAN and classic hub-and-spoke peering; transitioned from AVNM IPAM to deterministic non-overlapping CIDRs (`dev`, `test`, `prod`, `shared`) with CI overlap validation and zero spoke renumbering. |
| **Policy & OS hardening** | 34-control `deny-public-access` initiative, `Modify` private-disk policies, GitOps time-bound exemptions, and custom PowerShell DSC Machine Configuration baselines for Windows and Ubuntu Linux. |
| **Event-driven policy inventory** | Azure Event Grid System Topics → Event Hubs (`platform-events`) → Python Azure Functions fetching ARM records and opening validated auto-merge PRs into `landing-zone-inventory`. |
| **AI Landing Zone & Foundry** | Microsoft Foundry account, project, and model deployments with `Microsoft.DefaultV2` content filters, Entra-only auth (API keys disabled), VNet service endpoints, and custom `ai-private-network` policy. |
| **Developer portal & apps** | Backstage IDP with Microsoft Entra SSO and self-service policy exemption PRs, plus .NET 10 web/desktop apps (Triggers, Call Assistant, Mail), SwiftUI Relay, and Static Web Apps. |

## Verification & governance

The platform runs 25+ GitHub Actions workflows using passwordless OIDC federation, pinned Terraform provider lockfiles, custom plan-safety guards blocking unintended deletions, live Azure-vs-Terraform drift checks, Playwright production smoke tests, and formal multi-repository security reviews.

See the full project breakdown on [Projects](/projects/) or my technical scope on [Resume](/resume/).
