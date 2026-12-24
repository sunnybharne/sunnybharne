---
title: "How I built my practice cloud"
description: "Five Azure accounts set up the way a large company would do it, so I can try ideas without touching anyone’s real systems."
date: 2026-12-06
tags:
  - azure
  - landing-zones
  - azure-policy
  - developer-tools
draft: false
---

I wanted a place to try ideas from start to finish, away from my employer’s systems. So I built a small copy of what a big company runs on Azure, Microsoft’s cloud. Engineers call this a **landing zone**: the network, sign-in and safety rules are ready before the first app arrives.

It has five accounts, which Azure calls subscriptions. Everything is written as code and kept in Git, so I can see each change and undo it.

## What’s inside

- **Accounts.** New ones come with cost labels, a monthly budget and a separate identity for each app. They are sorted the way Microsoft suggests: platform, apps, experiments and closed. *Made with Terraform (`azurerm` and `azapi`), HCP Terraform and Entra ID, following the Cloud Adoption Framework.*
- **Networks.** One main network joins four others: one to try things, one to test, one for live apps and one to share. Each has its own fixed range of addresses, and every change is checked for overlaps. *Hub-and-spoke VNets (dev, test, prod and shared), after comparing Virtual WAN and trying AVNM IPAM.*
- **Safety rules.** 34 rules stop things from being open to the internet. An exception needs a review and has an end date. Windows and Linux servers fix their own settings. *Azure Policy, Machine Configuration and PowerShell DSC.*
- **A list of the rules.** When a rule changes, a small program fetches the details, checks them and updates the list. *Event Grid, Event Hubs, Python Azure Functions and GitHub pull requests.*
- **AI.** AI models run on a private network, with filters on what they can say. You sign in as yourself, because shared keys are switched off. *Microsoft Foundry, `Microsoft.DefaultV2` content filters and an `ai-private-network` policy.*
- **A front page.** One web page shows what is running and which rules are on. You can ask for an exception there too. *Backstage with Entra ID sign-in.*

## How I keep it safe

- **No stored passwords.** More than 25 automatic jobs sign in to Azure with short-lived passes (GitHub Actions with OIDC).
- **No surprise deletions.** A check stops any change that would remove something by accident.
- **No quiet changes.** Another check compares the real cloud with the code and tells me when they differ.
- **Tests and reviews.** The web page is tested in a real browser, and I go through the security of each part.

For the other things I’ve made, see [Projects](/projects/). For the technical detail, see my [resume](/resume/).
