# Security policy

## Supported versions

| Version | Supported | Notes |
| ------- | --------- | ----- |
| 1.x     | :white_check_mark: | Fixes ship as a new 1.x patch release (currently 1.1.6). |
| 0.0.x   | :warning: Case by case | The maintainer decides per vulnerability whether 0.0.x gets a fix. 0.0.6 is published under the npm dist-tag `legacy-0.0`. |

A fix is released only as a new version on each supported line; earlier
releases are not patched. Upgrade to the latest release of your line
(1.1.6, or 0.0.6 for 0.0.x).

## Support timeline

1.x is the current line. When 2.0.0 is released, 1.x will receive security
fixes only (no new features or other changes) until at least December 31,
2030. The commitment will then be reviewed, and any change will be
announced here.

## Reporting a vulnerability

Report vulnerabilities through GitHub's
[private vulnerability reporting](https://github.com/kurtmilam/underscoreDeepExtend/security/advisories/new).
Please do not open a public issue or pull request for a suspected vulnerability.

A useful report includes:

- the affected versions of underscore-deep-extend
- the injected library and its version (for example underscore 1.13.8 or lodash 4.18.1)
- the runtime: the Node.js version or the browser
- a minimal proof of concept that runs against a published version
- the expected impact

A suggested fix is welcome in the report itself.

You can expect an acknowledgment within one week. A confirmed vulnerability
is handled in a private GitHub security advisory. The fix is prepared
privately and released on every line that receives it in a single sitting.
The advisory is published the same day.

The CVE is requested through GitHub, so please do not request one from
another CNA. Please hold disclosure until the fixed versions and the
advisory are published.

## Credit and duplicate reports

The first report of a vulnerability is credited on the published advisory.
A later report of the same issue is a duplicate. It receives a reply, stays
open until the advisory is published, and is then closed with a link to it.
Duplicates are not credited. A report that shows a new input, a newly
affected version or another code path counts as a new finding.

Reports prepared with the help of AI tools are welcome, provided the reporter
has run the proof of concept against a published version and confirmed the
result. Please state in the report that you did so. A report without a
reproduced proof of concept waits until the reporter supplies one.

## Published advisories

| Advisory | CVE | Affected | Fixed in |
| -------- | --- | -------- | -------- |
| [GHSA-v972-v5g6-fcg9](https://github.com/kurtmilam/underscoreDeepExtend/security/advisories/GHSA-v972-v5g6-fcg9): Prototype pollution in deepExtend | [CVE-2026-150275](https://www.cve.org/CVERecord?id=CVE-2026-150275) | <= 0.0.5, 1.0.1 – 1.1.5 | 0.0.6, 1.1.6 |
