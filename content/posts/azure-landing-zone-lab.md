---
title: "Azure Enterprise Landing Zone & AI Lab"
description: "Reference 5-subscription CAF Azure Landing Zone, Microsoft Foundry AI platform, event-driven policy inventory, and Backstage developer portal."
date: 2026-12-06
tags:
  - azure
  - landing-zones
  - azure-policy
  - developer-tools
draft: false
---

To test enterprise cloud patterns end to end outside employer environments, I built a personal five-subscription **Azure Enterprise Landing Zone & AI Lab** aligned with the Microsoft Cloud Adoption Framework (CAF).

## Platform architecture

| Layer | Implementation |
| --- | --- |
| **Management groups & vending** | CAF-aligned hierarchy (`Platform`, `Landing zones`, `Sandboxes`, `Decommissioned`) across five subscriptions with Terraform (`azurerm` + `azapi`), HCP Terraform workspaces, mandatory FinOps tags, monthly budgets, and per-workload Entra OIDC managed identities. |
| **Networking & IPAM** | Evaluated Azure Virtual WAN and classic hub-and-spoke peering; transitioned from AVNM IPAM to deterministic non-overlapping CIDRs (`dev`, `test`, `prod`, `shared`) with CI overlap validation and zero spoke renumbering. |
| **Policy & OS hardening** | 34-control `deny-public-access` initiative, `Modify` private-disk policies, GitOps time-bound exemptions, and custom PowerShell DSC Machine Configuration baselines for Windows and Ubuntu Linux. |
| **Event-driven policy inventory** | Azure Event Grid System Topics → Event Hubs → Python Azure Functions fetching authoritative ARM records and opening validated auto-merge PRs into a central inventory repository. |
| **AI Landing Zone & Foundry** | Microsoft Foundry account, project, and model deployments with `Microsoft.DefaultV2` content filters, Entra-only auth (API keys disabled), VNet service endpoints, and custom `ai-private-network` policy. |
| **Developer portal (IDP)** | Backstage portal integrated with Microsoft Entra ID SSO, live Azure resource/policy inventory views, and self-service GitOps policy exemption PR workflows. |

## Verification & governance

The lab runs 25+ GitHub Actions workflows using passwordless OIDC federation, pinned Terraform provider lockfiles, custom plan-safety guards blocking unintended deletions, live Azure-vs-Terraform drift checks, Playwright smoke tests, and structured security reviews.

See the full summary on [Projects](/projects/) or my technical scope on [Resume](/resume/).
