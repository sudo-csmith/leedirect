# Security policy

## Reporting a vulnerability

Please do not report security problems in public issues, pull requests or discussions.

Report them privately instead: open this repository's **Security** tab and click **Report a
vulnerability**, or go straight to
<https://github.com/sudo-csmith/leedirect/security/advisories/new>. Only you and the
maintainers can see the report.

It helps to include:

- what the problem is and what someone could do with it;
- the steps to reproduce it;
- the commit you tested and your browser and its version.

Please allow reasonable time for a fix before you disclose the problem publicly.

## What matters most

leedirect redirects pages in your browser, so these are the most important kinds of problem:

- a way to make it redirect a sign-in page, or redirect anywhere other than a rule's own
  destination;
- a way for a website, or an imported rules file, to change your rules, run code, or reach pages
  the extension was not allowed on;
- access to any site you have not allowed, or to anything beyond tab addresses;
- any network request made by the extension, which should never happen.

Fixes go into the latest version on the `main` branch.
