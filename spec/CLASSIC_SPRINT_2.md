# Classic sprint 2 — Posting and account actions

Both composers use the server’s quote permissions and default approval policy. Quote and request-to-quote actions live in the original post menu. The composer retains the target ID through a failed submission and offers an author confirmation before revocation.

| Action | Classic integration |
| --- | --- |
| Edit a post | Blue Classic uses its existing editor and imports the server’s saved post. |
| Follow a hashtag | The Blue Classic tag header reads and changes the signed-in viewer’s follow state. |
| Translate | Blue Classic offers translation and restores the original text. Both clients read the instance capability. |
| Remove a follower | Both profile menus confirm removal and update the stored relationship. |
| Describe media | Both composers open the existing description editor from the reminder. Adding alt text receives initial focus. Posting anyway remains available. |

The focused gate covers quote payloads, retry state, permissions and composer limits. Firefox cases exercise quote publication and revocation, both editors, hashtag following, translation, media descriptions and follower removal against the local mock or a controlled translation response. Historical emoji data stays with each release.
