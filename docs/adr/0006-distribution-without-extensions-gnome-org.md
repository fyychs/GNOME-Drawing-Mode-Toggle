# 0006: Distribution without extensions.gnome.org

- **Status:** superseded by 0007 on 2026-12-02 (accepted earlier that day; it superseded 0005)
- **Context:** ADR 0005 planned releases on extensions.gnome.org. The condition for that was that no rule there excludes code written with AI. The review guidelines have such a rule, "Extensions must not be AI-generated", added in December 2025 (gjs.guide, "Review Guidelines"; the reasons in "AI and GNOME Shell Extensions" on blogs.gnome.org, 2025-12-06). They allow AI as a learning aid or a development tool such as code completion, but expect the developer to justify and explain the submitted code. Coding agents wrote this extension under human direction, so an upload would go against the rule's intent, and nothing should hide where the code comes from.
- **Decision:** We will not publish the extension on extensions.gnome.org.
  - The public repository `github.com/fyychs/GNOME-Drawing-Mode-Toggle` carries the source of each release. People install it with `make install`, or with `gnome-extensions install` and a zip built from it by `make pack`.
  - Builds go to the shared folder of S31, named `Drawing-Mode-Toggle-<version>.zip`.
  - No GitHub releases.
  - The README says plainly that the extension is not on extensions.gnome.org, and why.
- **Consequences:** There are no automatic updates through the GNOME Extensions website or Extension Manager; people update with `git pull` and `make install`. The integer `version` in `metadata.json` is extensions.gnome.org's field and stays 1; `version-name` stays the one version source (S4). ADR 0004 still holds for its other reason: the source is public, so a minified zip would hide nothing. Should the rule change, or a person take over who can justify the code line by line, this ADR is revisited.
