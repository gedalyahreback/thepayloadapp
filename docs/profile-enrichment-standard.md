# The Payload — company profile enrichment standard v1.0
Effective 2026-12-14. Applies to existing and new records, web and Android.
## Required research dimensions
1. Identity: legal/trading names, aliases, founding date, origin, official website and LinkedIn, organization type and category.
2. Brand: authentic current logo image, provenance, successful image load and visual check; never use a generic favicon as a verified logo.
3. Locations: public corporate office addresses only; separate origin and office roles.
4. Leadership: founders and current executives, roles as of a stated date, individual source URLs; distinguish historical roles.
5. Capital: dated individual rounds with amount, currency, stage, named investors and links; distinguish closed rounds, proposed fundraising, cumulative totals, grants, IPOs and acquisitions. Never sum overlapping totals.
6. Workforce: dated count or range with source; do not imply an old estimate is current.
7. Offerings: separate products and services, canonical names, general purpose, category/type and official links; avoid duplicate variants and internal editorial links as substitutes for public sources.
8. Markets and relationships: public commercial markets, parent/subsidiary, partners, investors and publicly disclosed customers with claim-level sources. Distinguish announced MOUs from contracts. Do not infer relationships.
9. Certifications and milestones: dated, sourced and scoped to the entity or offering actually certified.
10. Research provenance: source labels, links, dates and uncertainty; preserve source registry internally while displaying references inline. Record missing, conflicting and inaccessible fields explicitly.
## Completeness
Basic: identity and primary source. Developed: identity plus substantive sourced research in leadership, capital, workforce, offerings and relationships where available. Comprehensive: all dimensions investigated, each material claim attributable, gaps explicitly recorded, authentic logo and live UI verified. A populated field is not proof of verification. Unknown is acceptable; fabricated details are not.
## Data and QA
Use directory.json as canonical. Match stable IDs and aliases; preserve existing data unless correcting with evidence. Increment revision, validate JSON, unique IDs, schema compatibility and unchanged non-target records; read back commit. Keep optional fields backward compatible. Validate actual web and Android rendering separately, including links, logo loading and mobile layout. Report saved versus tested separately.
## Research workflow
Use official sites, filings and registries first, reputable reporting second; search in local language and English. Reconcile conflicts, retain dates and currencies, record research date and blockers. Do not expose private contact details or nonpublic operational locations. Keep profiles at public commercial/product-overview level.
