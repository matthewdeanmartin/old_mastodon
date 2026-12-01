# Service-layer assessment after four independent ports

Do not extract a shared runtime client in this batch. The four original stores,
actions, routing conventions and screen trees remain independent.

| Boundary | Evidence | Recommendation |
| --- | --- | --- |
| WebSocket transport | Four matching transports now use identical discovery, authorization and reconnect rules. Reducer callbacks and polling signatures still differ. | First extraction candidate, once reconnect/security acceptance is stable. Share only transport; keep adapters in each version. |
| OAuth | Similar PKCE/state/session code, but all session keys and lifecycle effects must remain isolated. | Consider a small parameterized helper after account-switch and expiry coverage. |
| HTTP normalization | Common sanitizer/rate-limit rules, with v1 search/media/poll differences and v2 edit-cache behavior. | Extract tested pure utilities before considering a common client. Preserve version-specific response adaptation. |
| Preferences/cache | v1 lacks the newer store/cache structure; original settings APIs differ. | Keep independent until additional account/instance switching cases pass. |
| Interface languages | Build tooling discovers each version's original catalogs; runtime preference/initialization adapters remain independent. | A future pure preference matcher could be shared. Keep catalogs and original message identifiers version-specific. |
| Components/routes/styles | Deliberately different historical products. | Keep separate. No shared replacement UI or visual redesign. |

A future extraction should preserve all four build outputs and behavior matrices,
reduce a demonstrable maintenance burden, and land separately from feature changes.
Use adapter hashes in compatibility reports to identify equivalent code; identical
text alone does not prove identical lifecycle requirements. Rebranding remains a
separate, deferred project.
