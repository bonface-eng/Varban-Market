# Varban Markets VPS: physical-server integration and operations runbook

**Status: integration design / not production-ready.** VPS purchase and provisioning remain disabled. The customer setup and billing pages read verified catalog and account records only; they do not create VMs, debit wallets, collect payments, or invent resource telemetry.

## 1. Confirm the physical-server platform

Before connecting the host, record:
- Hypervisor/control plane and exact version (Proxmox VE, libvirt/KVM, VMware, or another supported API).
- Physical server CPU model and virtualization support, RAM, NVMe capacity, RAID/filesystem, uplink capacity and public IP.
- Nodes/regions that can be sold, available capacity and maintenance windows.
- OS templates/images, cloud-init support, image licence and Windows licensing where applicable.
- Backup target, retention, restore process, firewall and DDoS controls.

The current integration does not assume that a machine is a VPS host merely because it has a public IP. A hypervisor or provider control plane must expose a secure, auditable VM lifecycle API.

## 2. Recommended network design

1. Keep the hypervisor management plane on a private management VLAN.
2. Do not expose Proxmox port 8006, SSH, or another hypervisor control port directly to the public internet.
3. For Vercel-hosted API routes, provide a narrowly scoped HTTPS control-plane endpoint through a Cloudflare Tunnel/Access service or another authenticated private connectivity gateway.
4. Require TLS validation, an allowlisted route, short request timeouts, request IDs and audit logs. Do not disable certificate verification.
5. The provider endpoint must be reachable from the Vercel server runtime. A private RFC1918 address alone is not reachable from Vercel.
6. Use separate staging and production hosts, tokens and templates.

## 3. Proxmox VE preparation (only if Proxmox is the installed hypervisor)

- Create a dedicated service account and API token; do not use a personal root token.
- Grant only the required permissions for VM clone, configure, start/stop, status, resource metrics and deletion. Scope privileges to the intended pool and templates.
- Use privilege separation and rotate the token. Restrict API access at the firewall to the authenticated gateway.
- Prepare one cloud-init template per supported OS and tested VM configuration.
- Map each advertised location to a real Proxmox node or pool. A location label must never be a fictitious region.
- Verify clone, cloud-init hostname/SSH key injection, IP allocation, start, status polling, metrics, shutdown, deletion and failure cleanup manually before automation.

**Important:** the application currently has no Proxmox API adapter. Do not enter Proxmox credentials and assume that setting environment variables alone enables provisioning. The provider adapter and its integration tests must be implemented for the exact hypervisor version before enabling orders.

## 4. Server-side environment variables

Add these only in Vercel Project → Settings → Environment Variables (Preview first). Never commit values or expose secrets to the browser.

| Variable | Purpose |
|---|---|
| VPS_PROVIDER_TYPE | Exact adapter identifier, e.g. proxmox after that adapter is implemented |
| VPS_PROVIDER_BASE_URL | HTTPS URL of the authenticated provider gateway |
| VPS_PROVIDER_TOKEN_ID | Dedicated provider API token identity |
| VPS_PROVIDER_TOKEN_SECRET | Provider API token secret |
| VPS_PROVIDER_ENABLED | Keep false until all staging and financial checks pass |
| VPS_PROVIDER_WEBHOOK_SECRET | High-entropy secret for signed provider lifecycle callbacks, if supported |

The admin readiness page reports whether these settings are present; presence is not proof that the provider is reachable or correctly permissioned. Never display secret values in the UI or logs.

## 5. VPS catalogue document

The authenticated setup screen reads systemSettings/vpsCatalog from Firestore. The document must be written by a trusted admin process and should follow this shape:

    {
      "enabled": false,
      "currency": "USD",
      "plans": [
        {
          "id": "plan-id",
          "name": "Verified plan name",
          "enabled": false,
          "priceUsd": 0,
          "vcpu": 1,
          "ramGb": 2,
          "storageGb": 40,
          "billingInterval": "monthly",
          "providerTemplateId": "template-id"
        }
      ],
      "locations": [
        {
          "id": "region-id",
          "name": "Verified city / data centre",
          "country": "Country",
          "countryCode": "KE",
          "region": "Africa",
          "providerNodeId": "actual-node-id",
          "enabled": false
        }
      ],
      "operatingSystems": [
        {
          "id": "ubuntu-lts",
          "name": "Ubuntu LTS",
          "family": "linux",
          "providerImageId": "verified-template-id",
          "enabled": false
        }
      ]
    }

Replace all example values with measured, licensed and verified capacity. Do not enable a plan until price, capacity, image, location, quota and backup policy have been checked.

## 6. Data model and ownership

All customer VPS data is scoped below users/{firebaseUid}:
- vpsSetupRequests/{requestId} — validated configuration intent and idempotency key.
- vpsInstances/{instanceId} — provider instance ID, plan/location/image IDs, status, lifecycle timestamps and safe connection metadata.
- vpsBilling/current — current cycle start/end, next invoice date, balance due, billing status and payment method label.
- vpsInvoices/{invoiceId} — immutable line items, tax/discount where applicable, currency, total, issue/due/paid timestamps and settlement reference.
- vpsUsage/{sampleId} — provider timestamp, instance ID, CPU, memory, disk and network counters.

Never store root passwords, private SSH keys, provider API secrets or raw payment credentials in these documents. Inject the user's public SSH key through the provider's cloud-init mechanism. Return one-time credentials only through a secure, short-lived retrieval channel if password login is unavoidable.

## 7. Provisioning lifecycle required before launch

1. Authenticate with Firebase and derive the UID from the verified ID token.
2. Validate enabled plan, region, OS template, hostname, quotas and user ownership server-side.
3. Create an idempotent pending order with a unique request key. Repeated requests must return the same order, not create duplicate servers.
4. Calculate price on the server from the active catalog. Never accept client-supplied price or wallet balance.
5. Collect payment through a verified provider or a trusted wallet ledger transaction. The payment reference must be unique and reconciled exactly once.
6. Provision the VM only after confirmed settlement. Record provider task IDs and reconcile asynchronous completion.
7. If provisioning fails after payment, release reserved capacity and create an auditable refund/credit workflow. Do not silently keep the payment.
8. Persist the provider instance ID and safe connection details. Show Ready only after the provider confirms the VM is running and networking is verified.
9. Implement suspend/resume/cancel/delete with server authorization, ownership checks and audit events.

## 8. Usage and current-cycle billing

- Poll usage from the provider's metrics API on a server-side scheduled worker. Record provider timestamps and source IDs.
- Store CPU, memory, disk and network usage with the correct units and sampling interval. Deduplicate provider samples.
- Derive current-cycle aggregates from persisted samples; never use browser timers or sample values as billing truth.
- Create invoices with immutable line items and an explicit cycle start/end, due date, amount, currency and status.
- Renewals must be idempotent. A payment callback alone is not proof of settlement; query the payment provider or reconcile a trusted ledger event.
- Send renewal reminders and failed-payment notices. Define a grace period and suspend policy before launch.
- Display usage and invoices even when the provider is unavailable, but clearly show the last successful sample time and stale status.

## 9. Payment design and current limitation

The current wallet/payment stack supports selected verified deposit workflows, but it does not yet implement VPS recurring subscriptions, invoice settlement, proration, failed-renewal recovery or provider-linked refunds. M-Pesa wallet top-ups do not automatically create a recurring mandate. Do not advertise automatic recurring billing or enable VPS charges until these paths are implemented and tested.

## 10. Release gates

- Provider adapter implemented for the confirmed hypervisor and version.
- Staging server clone, cloud-init, networking, metrics, suspend, resume, delete and duplicate-request tests pass.
- Payment settlement, invoice creation, renewal idempotency, insufficient-funds handling, refund and ledger reconciliation pass.
- Usage aggregation matches provider metrics and billing cycle boundaries.
- Admin role + PIN checks, customer UID isolation, rate limits and audit logging are verified.
- Backups and restore drills, support escalation and incident response are documented.
- Only then set the provider/catalogue enabled flags and VPS_PROVIDER_ENABLED=true, redeploy, and perform a controlled low-value production test.
