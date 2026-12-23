# ASTRO commerce integrity test report

- Generated: 2026-12-23T19:48:04.804Z
- Results: 322 PASS, 0 FAIL
- Stopped early: no
- Cleanup: PASS

| Area | Test | Result |
| --- | --- | --- |
| Location scope | Scoped employee reads orders at assigned location | PASS |
| Location scope | Scoped employee cannot read orders with another location | PASS |
| Location scope | Scoped employee cannot read orders with no location | PASS |
| Location scope | Scoped employee reads order_items at assigned location | PASS |
| Location scope | Scoped employee cannot read order_items with another location | PASS |
| Location scope | Scoped employee cannot read order_items with no location | PASS |
| Location scope | Scoped employee reads shipments at assigned location | PASS |
| Location scope | Scoped employee cannot read shipments with another location | PASS |
| Location scope | Scoped employee cannot read shipments with no location | PASS |
| Location scope | Scoped employee reads payments at assigned location | PASS |
| Location scope | Scoped employee cannot read payments with another location | PASS |
| Location scope | Scoped employee cannot read payments with no location | PASS |
| Location scope | Scoped employee adds shipments at assigned location | PASS |
| Location scope | Scoped employee cannot add shipments at another location | PASS |
| Location scope | Scoped employee adds payments at assigned location | PASS |
| Location scope | Scoped employee cannot add payments at another location | PASS |
| Location scope | Scoped employee cannot update shipments at another location | PASS |
| Location scope | Scoped employee sees stock only at assigned location | PASS |
| Location scope | Scoped employee cannot create an order with another location | PASS |
| Location scope | Scoped employee cannot adjust stock with another location | PASS |
| Location scope | Scoped employee cannot create an order with no location | PASS |
| Location scope | Scoped employee cannot adjust stock with no location | PASS |
| Location scope | Deactivated location hides orders from its employee | PASS |
| Location scope | Deactivated location hides order_items from its employee | PASS |
| Location scope | Deactivated location blocks new orders by its employee | PASS |
| Projects | Company-wide manager reads the located project they created | PASS |
| Projects | Company-wide manager edits the located project they created | PASS |
| Projects | Company-wide manager still needs project membership | PASS |
| Projects | Company-wide manager assigns a company-wide employee | PASS |
| Projects | Scoped employee without the location still cannot be assigned | PASS |
| Tenant isolation | Company B owner reads no company data from calendar_events | PASS |
| Tenant isolation | Company B owner reads no company data from categories | PASS |
| Tenant isolation | Company B owner reads no company data from company_invitations | PASS |
| Tenant isolation | Company B owner reads no company data from company_member_permissions | PASS |
| Tenant isolation | Company B owner reads no company data from company_members | PASS |
| Tenant isolation | Company B owner reads no company data from customers | PASS |
| Tenant isolation | Company B owner reads no company data from expenses | PASS |
| Tenant isolation | Company B owner reads no company data from integration_audit_logs | PASS |
| Tenant isolation | Company B owner reads no company data from integration_connections | PASS |
| Tenant isolation | Company B owner reads no company data from integration_sync_runs | PASS |
| Tenant isolation | Company B owner reads no company data from integration_webhook_events | PASS |
| Tenant isolation | Company B owner reads no company data from inventory_balances | PASS |
| Tenant isolation | Company B owner reads no company data from inventory_movements | PASS |
| Tenant isolation | Company B owner reads no company data from location_members | PASS |
| Tenant isolation | Company B owner reads no company data from locations | PASS |
| Tenant isolation | Company B owner reads no company data from order_items | PASS |
| Tenant isolation | Company B owner reads no company data from orders | PASS |
| Tenant isolation | Company B owner reads no company data from payments | PASS |
| Tenant isolation | Company B owner reads no company data from product_variants | PASS |
| Tenant isolation | Company B owner reads no company data from products | PASS |
| Tenant isolation | Company B owner reads no company data from project_members | PASS |
| Tenant isolation | Company B owner reads no company data from projects | PASS |
| Tenant isolation | Company B owner reads no company data from sales_channels | PASS |
| Tenant isolation | Company B owner reads no company data from shipments | PASS |
| Tenant isolation | Company B owner reads no company data from sync_conflicts | PASS |
| Tenant isolation | Company B owner reads no company data from tasks | PASS |
| Tenant isolation | Company B owner is refused by adjust_inventory_stock | PASS |
| Tenant isolation | Company B owner is refused by create_order_with_items | PASS |
| Tenant isolation | Company B owner is refused by import_external_orders | PASS |
| Tenant isolation | Company B owner is refused by get_company_bi_summary | PASS |
| Tenant isolation | Company B owner is refused by get_bi_channel_performance | PASS |
| Tenant isolation | Company B owner is refused by get_bi_product_performance | PASS |
| Tenant isolation | Company B owner is refused by get_company_settings | PASS |
| Tenant isolation | Company B owner is refused by create_project_with_membership | PASS |
| Tenant isolation | Company B owner is refused by transfer_company_ownership | PASS |
| Tenant isolation | Suspended member reads no company data from calendar_events | PASS |
| Tenant isolation | Suspended member reads no company data from categories | PASS |
| Tenant isolation | Suspended member reads no company data from company_invitations | PASS |
| Tenant isolation | Suspended member reads no company data from company_member_permissions | PASS |
| Tenant isolation | Suspended member reads no company data from company_members | PASS |
| Tenant isolation | Suspended member reads no company data from customers | PASS |
| Tenant isolation | Suspended member reads no company data from expenses | PASS |
| Tenant isolation | Suspended member reads no company data from integration_audit_logs | PASS |
| Tenant isolation | Suspended member reads no company data from integration_connections | PASS |
| Tenant isolation | Suspended member reads no company data from integration_sync_runs | PASS |
| Tenant isolation | Suspended member reads no company data from integration_webhook_events | PASS |
| Tenant isolation | Suspended member reads no company data from inventory_balances | PASS |
| Tenant isolation | Suspended member reads no company data from inventory_movements | PASS |
| Tenant isolation | Suspended member reads no company data from location_members | PASS |
| Tenant isolation | Suspended member reads no company data from locations | PASS |
| Tenant isolation | Suspended member reads no company data from order_items | PASS |
| Tenant isolation | Suspended member reads no company data from orders | PASS |
| Tenant isolation | Suspended member reads no company data from payments | PASS |
| Tenant isolation | Suspended member reads no company data from product_variants | PASS |
| Tenant isolation | Suspended member reads no company data from products | PASS |
| Tenant isolation | Suspended member reads no company data from project_members | PASS |
| Tenant isolation | Suspended member reads no company data from projects | PASS |
| Tenant isolation | Suspended member reads no company data from sales_channels | PASS |
| Tenant isolation | Suspended member reads no company data from shipments | PASS |
| Tenant isolation | Suspended member reads no company data from sync_conflicts | PASS |
| Tenant isolation | Suspended member reads no company data from tasks | PASS |
| Tenant isolation | Suspended member is refused by adjust_inventory_stock | PASS |
| Tenant isolation | Suspended member is refused by create_order_with_items | PASS |
| Tenant isolation | Suspended member is refused by import_external_orders | PASS |
| Tenant isolation | Suspended member is refused by get_company_bi_summary | PASS |
| Tenant isolation | Suspended member is refused by get_bi_channel_performance | PASS |
| Tenant isolation | Suspended member is refused by get_bi_product_performance | PASS |
| Tenant isolation | Suspended member is refused by get_company_settings | PASS |
| Tenant isolation | Suspended member is refused by create_project_with_membership | PASS |
| Tenant isolation | Suspended member is refused by transfer_company_ownership | PASS |
| Tenant isolation | Pending member reads no company data from calendar_events | PASS |
| Tenant isolation | Pending member reads no company data from categories | PASS |
| Tenant isolation | Pending member reads no company data from company_invitations | PASS |
| Tenant isolation | Pending member reads no company data from company_member_permissions | PASS |
| Tenant isolation | Pending member reads no company data from company_members | PASS |
| Tenant isolation | Pending member reads no company data from customers | PASS |
| Tenant isolation | Pending member reads no company data from expenses | PASS |
| Tenant isolation | Pending member reads no company data from integration_audit_logs | PASS |
| Tenant isolation | Pending member reads no company data from integration_connections | PASS |
| Tenant isolation | Pending member reads no company data from integration_sync_runs | PASS |
| Tenant isolation | Pending member reads no company data from integration_webhook_events | PASS |
| Tenant isolation | Pending member reads no company data from inventory_balances | PASS |
| Tenant isolation | Pending member reads no company data from inventory_movements | PASS |
| Tenant isolation | Pending member reads no company data from location_members | PASS |
| Tenant isolation | Pending member reads no company data from locations | PASS |
| Tenant isolation | Pending member reads no company data from order_items | PASS |
| Tenant isolation | Pending member reads no company data from orders | PASS |
| Tenant isolation | Pending member reads no company data from payments | PASS |
| Tenant isolation | Pending member reads no company data from product_variants | PASS |
| Tenant isolation | Pending member reads no company data from products | PASS |
| Tenant isolation | Pending member reads no company data from project_members | PASS |
| Tenant isolation | Pending member reads no company data from projects | PASS |
| Tenant isolation | Pending member reads no company data from sales_channels | PASS |
| Tenant isolation | Pending member reads no company data from shipments | PASS |
| Tenant isolation | Pending member reads no company data from sync_conflicts | PASS |
| Tenant isolation | Pending member reads no company data from tasks | PASS |
| Tenant isolation | Pending member is refused by adjust_inventory_stock | PASS |
| Tenant isolation | Pending member is refused by create_order_with_items | PASS |
| Tenant isolation | Pending member is refused by import_external_orders | PASS |
| Tenant isolation | Pending member is refused by get_company_bi_summary | PASS |
| Tenant isolation | Pending member is refused by get_bi_channel_performance | PASS |
| Tenant isolation | Pending member is refused by get_bi_product_performance | PASS |
| Tenant isolation | Pending member is refused by get_company_settings | PASS |
| Tenant isolation | Pending member is refused by create_project_with_membership | PASS |
| Tenant isolation | Pending member is refused by transfer_company_ownership | PASS |
| Tenant isolation | Signed-out visitor cannot read profiles | PASS |
| Tenant isolation | Signed-out visitor cannot read companies | PASS |
| Tenant isolation | Signed-out visitor cannot read calendar_events | PASS |
| Tenant isolation | Signed-out visitor cannot read categories | PASS |
| Tenant isolation | Signed-out visitor cannot read company_invitations | PASS |
| Tenant isolation | Signed-out visitor cannot read company_member_permissions | PASS |
| Tenant isolation | Signed-out visitor cannot read company_members | PASS |
| Tenant isolation | Signed-out visitor cannot read customers | PASS |
| Tenant isolation | Signed-out visitor cannot read expenses | PASS |
| Tenant isolation | Signed-out visitor cannot read integration_audit_logs | PASS |
| Tenant isolation | Signed-out visitor cannot read integration_connections | PASS |
| Tenant isolation | Signed-out visitor cannot read integration_sync_runs | PASS |
| Tenant isolation | Signed-out visitor cannot read integration_webhook_events | PASS |
| Tenant isolation | Signed-out visitor cannot read inventory_balances | PASS |
| Tenant isolation | Signed-out visitor cannot read inventory_movements | PASS |
| Tenant isolation | Signed-out visitor cannot read location_members | PASS |
| Tenant isolation | Signed-out visitor cannot read locations | PASS |
| Tenant isolation | Signed-out visitor cannot read order_items | PASS |
| Tenant isolation | Signed-out visitor cannot read orders | PASS |
| Tenant isolation | Signed-out visitor cannot read payments | PASS |
| Tenant isolation | Signed-out visitor cannot read product_variants | PASS |
| Tenant isolation | Signed-out visitor cannot read products | PASS |
| Tenant isolation | Signed-out visitor cannot read project_members | PASS |
| Tenant isolation | Signed-out visitor cannot read projects | PASS |
| Tenant isolation | Signed-out visitor cannot read sales_channels | PASS |
| Tenant isolation | Signed-out visitor cannot read shipments | PASS |
| Tenant isolation | Signed-out visitor cannot read sync_conflicts | PASS |
| Tenant isolation | Signed-out visitor cannot read tasks | PASS |
| Tenant isolation | Rejects a product in another company's category | PASS |
| Tenant isolation | Rejects a variant of another company's product | PASS |
| Tenant isolation | Rejects a channel at another company's location | PASS |
| Tenant isolation | Rejects a expense on another company's channel | PASS |
| Tenant isolation | Rejects a expense at another company's location | PASS |
| Tenant isolation | Rejects a shipment for another company's order | PASS |
| Tenant isolation | Rejects a payment for another company's order | PASS |
| Tenant isolation | Rejects a integration on another company's channel | PASS |
| Tenant isolation | Rejects a permission for another company's member | PASS |
| Tenant isolation | Order cannot use another company's customer | PASS |
| Tenant isolation | Order cannot use another company's channel | PASS |
| Tenant isolation | Order cannot use another company's location | PASS |
| Tenant isolation | Order cannot use another company's variant | PASS |
| Roles | Employee cannot promote themselves | PASS |
| Roles | Employee cannot widen their own scope | PASS |
| Roles | Outsider cannot join a company | PASS |
| Roles | Employee cannot raise their own permissions | PASS |
| Permission matrix | no sales permission: read denied | PASS |
| Permission matrix | no sales permission: write denied | PASS |
| Permission matrix | no sales permission: delete denied | PASS |
| Permission matrix | sales read: read allowed | PASS |
| Permission matrix | sales read: write denied | PASS |
| Permission matrix | sales read: delete denied | PASS |
| Permission matrix | sales read+write: read allowed | PASS |
| Permission matrix | sales read+write: write allowed | PASS |
| Permission matrix | sales read+write: delete denied | PASS |
| Permission matrix | sales read+delete: read allowed | PASS |
| Permission matrix | sales read+delete: write denied | PASS |
| Permission matrix | sales read+delete: delete allowed | PASS |
| Permission matrix | sales read+approve: read allowed | PASS |
| Permission matrix | sales read+approve: write denied | PASS |
| Permission matrix | sales read+approve: delete denied | PASS |
| Permission matrix | no inventory permission: read denied | PASS |
| Permission matrix | no inventory permission: write denied | PASS |
| Permission matrix | no inventory permission: delete denied | PASS |
| Permission matrix | inventory read: read allowed | PASS |
| Permission matrix | inventory read: write denied | PASS |
| Permission matrix | inventory read: delete denied | PASS |
| Permission matrix | inventory read+write: read allowed | PASS |
| Permission matrix | inventory read+write: write allowed | PASS |
| Permission matrix | inventory read+write: delete denied | PASS |
| Permission matrix | inventory read+delete: read allowed | PASS |
| Permission matrix | inventory read+delete: write denied | PASS |
| Permission matrix | inventory read+delete: delete allowed | PASS |
| Permission matrix | inventory read+approve: read allowed | PASS |
| Permission matrix | inventory read+approve: write denied | PASS |
| Permission matrix | inventory read+approve: delete denied | PASS |
| Permission matrix | no customers permission: read denied | PASS |
| Permission matrix | no customers permission: write denied | PASS |
| Permission matrix | no customers permission: delete denied | PASS |
| Permission matrix | customers read: read allowed | PASS |
| Permission matrix | customers read: write denied | PASS |
| Permission matrix | customers read: delete denied | PASS |
| Permission matrix | customers read+write: read allowed | PASS |
| Permission matrix | customers read+write: write allowed | PASS |
| Permission matrix | customers read+write: delete denied | PASS |
| Permission matrix | customers read+delete: read allowed | PASS |
| Permission matrix | customers read+delete: write denied | PASS |
| Permission matrix | customers read+delete: delete allowed | PASS |
| Permission matrix | customers read+approve: read allowed | PASS |
| Permission matrix | customers read+approve: write denied | PASS |
| Permission matrix | customers read+approve: delete denied | PASS |
| Permission matrix | no finance permission: read denied | PASS |
| Permission matrix | no finance permission: write denied | PASS |
| Permission matrix | no finance permission: delete denied | PASS |
| Permission matrix | finance read: read allowed | PASS |
| Permission matrix | finance read: write denied | PASS |
| Permission matrix | finance read: delete denied | PASS |
| Permission matrix | finance read+write: read allowed | PASS |
| Permission matrix | finance read+write: write allowed | PASS |
| Permission matrix | finance read+write: delete denied | PASS |
| Permission matrix | finance read+delete: read allowed | PASS |
| Permission matrix | finance read+delete: write denied | PASS |
| Permission matrix | finance read+delete: delete allowed | PASS |
| Permission matrix | finance read+approve: read allowed | PASS |
| Permission matrix | finance read+approve: write denied | PASS |
| Permission matrix | finance read+approve: delete denied | PASS |
| Permission matrix | no integrations permission: read denied | PASS |
| Permission matrix | no integrations permission: write denied | PASS |
| Permission matrix | no integrations permission: delete denied | PASS |
| Permission matrix | integrations read: read allowed | PASS |
| Permission matrix | integrations read: write denied | PASS |
| Permission matrix | integrations read: delete denied | PASS |
| Permission matrix | integrations read+write: read allowed | PASS |
| Permission matrix | integrations read+write: write allowed | PASS |
| Permission matrix | integrations read+write: delete denied | PASS |
| Permission matrix | integrations read+delete: read allowed | PASS |
| Permission matrix | integrations read+delete: write denied | PASS |
| Permission matrix | integrations read+delete: delete allowed | PASS |
| Permission matrix | integrations read+approve: read allowed | PASS |
| Permission matrix | integrations read+approve: write denied | PASS |
| Permission matrix | integrations read+approve: delete denied | PASS |
| Permission matrix | no orders permission: read denied | PASS |
| Permission matrix | no orders permission: write denied | PASS |
| Permission matrix | no orders permission: delete denied | PASS |
| Permission matrix | orders read: read allowed | PASS |
| Permission matrix | orders read: write denied | PASS |
| Permission matrix | orders read: delete denied | PASS |
| Permission matrix | orders read+write: read allowed | PASS |
| Permission matrix | orders read+write: write allowed | PASS |
| Permission matrix | orders read+write: delete denied | PASS |
| Permission matrix | orders read+delete: read allowed | PASS |
| Permission matrix | orders read+delete: write denied | PASS |
| Permission matrix | orders read+delete: delete allowed | PASS |
| Permission matrix | orders read+approve: read allowed | PASS |
| Permission matrix | orders read+approve: write denied | PASS |
| Permission matrix | orders read+approve: delete denied | PASS |
| Provenance | Imported customers cannot be edited | PASS |
| Provenance | Imported customers cannot be deleted | PASS |
| Provenance | Imported expenses cannot be edited | PASS |
| Provenance | Imported expenses cannot be deleted | PASS |
| Provenance | Imported orders cannot be edited | PASS |
| Provenance | Imported orders cannot be deleted | PASS |
| Provenance | Users cannot label their own record as imported | PASS |
| Provenance | Native record can be edited by an authorized user | PASS |
| Stock | New order reserves stock | PASS |
| Stock | Stock cannot be adjusted below the reserved quantity | PASS |
| Stock | Cancelling releases the reservation | PASS |
| Stock | Cancelling twice releases once | PASS |
| Stock | A cancelled order cannot be reopened | PASS |
| Stock | Shipping deducts stock and clears the reservation | PASS |
| Stock | Delivering after shipping does not deduct again | PASS |
| Stock | A delivered order cannot be cancelled | PASS |
| Stock | A delivered order cannot be deleted | PASS |
| Stock | A delivered order can be returned without automatic restocking | PASS |
| Stock | Delivering directly deducts stock once | PASS |
| Stock | Deleting an open order releases its reservation | PASS |
| Stock | A failed order leaves no order and no reservation | PASS |
| Stock | Users cannot post reservation movements by hand | PASS |
| Stock | Every balance equals the sum of its movements | PASS |
| Stock | Changing the discount recalculates the order total | PASS |
| History | Cannot delete an order with payments | PASS |
| History | Cannot delete a product with stock history | PASS |
| History | Cannot delete a variant with stock history | PASS |
| History | Cannot delete a location with stock history | PASS |
| Imports | Bad rows fail alone and good rows are kept | PASS |
| Imports | A partly failed import is recorded with its reasons | PASS |
| Imports | Missing status is not assumed delivered and paid | PASS |
| Imports | Importing the same rows again adds nothing | PASS |
| Imports | The same external ID from another source is a separate order | PASS |
| Imports | The same external ID in another company is a separate order | PASS |
| Imports | Another company's connection cannot be used | PASS |
| Imports | An order number collision is stored as a conflict | PASS |
| Imports | Conflict resolution records the real user | PASS |
| Imports | Scoped employee cannot import company-wide orders | PASS |
| Imports | A paused connection cannot import | PASS |
| Imports | A connection with imported orders cannot be deleted | PASS |
| Imports | Credential reference is unreadable (select=vault_secret_id) | PASS |
| Imports | Credential reference is unreadable (vault_secret_id=is.null) | PASS |
| Imports | Credential reference is unreadable (order=vault_secret_id) | PASS |
| Imports | Users cannot insert webhook events | PASS |
| Reporting | Scoped analytics counts only the assigned location | PASS |
| Reporting | Materialized sales view is not readable by app users | PASS |
| Schema | anon_functions is zero | PASS |
| Schema | anon_table_grants is zero | PASS |
| Schema | tables_without_rls is zero | PASS |
| Schema | unindexed_foreign_keys is zero | PASS |
| Schema | unsafe_functions is zero | PASS |
| Schema | unvalidated_constraints is zero | PASS |
