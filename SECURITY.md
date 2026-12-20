# Reporting a security or privacy problem

**If a file may have exposed private information, stop sharing it and restrict access immediately.** Revoke any exposed credentials with the service that issued them. Removing a link cannot recall downloaded copies.

## Report a software flaw privately

1. Sign in to GitHub and open the project's [security advisories](https://github.com/littlejoeyc/longitudinalhealthvisualizer/security/advisories). Choose **Report a vulnerability**. If that option is unavailable, keep the details private until a secure channel is available.
2. Name the affected part of the project, such as the offline viewer, visit summary or public gallery. Include the version, browser family, expected behavior, observed behavior and possible impact.
3. Give the shortest steps that show the problem using **entirely invented examples**. For an accidental disclosure in the repository, identify the affected revision or release without repeating what was exposed.

Keep real information out of the report, even in attachments. Exclude records, encrypted files, screenshots, personal filenames, logs, identifiers, credentials and passphrases. Never post a vulnerability in a public pull request, issue, discussion or comment.

The project cannot recover a file password or review clinical records. For questions about a result, contact the reporting care team.

## For maintainers

- Pause affected releases and restrict access to exposed downloads. Preserve only necessary evidence privately. Review the scope across Git history, tags, attachments, workflow logs, caches and forks. Revoke exposed credentials promptly. If sensitive information reached GitHub, follow [GitHub's removal guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository) and contact GitHub Support where needed.
- Reproduce the problem with invented data. Check the fix against the affected release and add a regression test. Review the replacement files before publication. Keep sensitive details out of any public advisory.
- Review the entire change, including workflow files and build scripts, before approving an external workflow run. Use GitHub-hosted runners without secrets. The checks run after submission to GitHub, so inspect the [outgoing files and their history](docs/privacy.md#before-publication) locally before any push.
