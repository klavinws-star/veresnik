# Recovery notes

The browser-facing files were recovered from the public Netlify production deployment on 2026-11-29. An older local archive dated 2026-10-25 was used to discover asset names; the published bytes were fetched from Netlify, not replaced with the older versions.

The publicly readable catalog API returned 35 records, including two marked hidden. The local read-only snapshot includes 33 visible entries, updated 2026-11-03 according to the response. The production API implementation, authorization, cloud storage configuration, deployment secrets and unpublished assets are not included. No production records were edited.

The local preview exposes only GET and HEAD and serves the visible catalog snapshot. It does not simulate cloud writes or represent a production-ready administration backend. The live site remains independent of this repository.

Artwork, workshop photography and video are included as published website media. No general open-source or media reuse license is asserted.

## Repository refactoring

The second repository revision moves the original styles and scripts into src/styles and src/js, formats the source without changing the cascade or script order, and moves public API snapshots to data/. The Netlify-injected hosting comment was removed and a duplicate HTML ID was corrected. Chrome screenshots before and after the refactoring were identical for all 14 captured views. No fake development history or original server implementation was reconstructed.
