---
name: work-on-ticket
description: Implement a Trakwyn Linear ticket end-to-end — move it to In Progress, work in a worktree under .claude/worktrees, implement only what the ticket says with tests, capture before screenshots for UI changes, open a PR, move the issue to In Review, then have fresh-context code and security reviewer subagents review the PR and fix their comments, and last build the Before / After PDF. Use when the user gives a Linear issue key (for example JEF-208) and asks to work on, implement, pick up, or ship it.
model: sonnet
---

# Work on ticket

Given a Linear issue key (for example `JEF-208`). The repo's `CLAUDE.md` is the
source of truth for the Linear lifecycle, branch and worktree naming, test
conventions and PR rules; this skill sequences them. Where they differ, follow
`CLAUDE.md`.

## Steps

1. **Read the ticket.** Fetch the issue with the Linear MCP server
   (`get_issue`, then `list_comments`), and restate the scope in one paragraph.
   Ask before expanding scope. If the ticket is still in Backlog, Planned or
   Todo, that is expected; step 2 moves it.
   - **Name the session.** The agent cannot run `/rename` (it is a
     user-typed command), so right after fetching the issue, and before
     anything else in the reply, print one line in this exact form:
     `Session name: <KEY>-<brief-feature>`, for example
     `Session name: JEF-208-dark-mode-toggle`. Use the uppercase issue key and
     a 2–5 word lowercase kebab-case summary of the feature (not the full
     title; drop filler words), matching the brief name in the branch. Follow
     it with the ready-to-paste `/rename <KEY>-<brief-feature>`. Start the
     narration after that line with the same name, so the job list picks it up.

2. **Set it to In Progress** before any code. Never code while the issue is in
   Backlog, Planned or Todo.

3. **Create the worktree** per `CLAUDE.md`:
   - Branch: `<feat|fix|chore|…>/<lowercase-linear-id>-<brief-name>`, for
     example `feat/jef-67-multi-provider-llm`.
   - Path: `.claude/worktrees/<branch with / replaced by ->`. Never a sibling
     path such as `../trakwyn-<KEY>`.
   - `git worktree add .claude/worktrees/<name> -b <branch> main`, then run
     `pnpm setup:worktree` inside it. Run `terraform init` in any infra root
     the ticket touches.
   - Check `git worktree list` before reusing a worktree path from earlier in
     the session; it may have moved.

4. **Capture "before" screenshots (UI tickets only; before any code change).**
   Decide which surfaces the ticket changes: **web** and/or **mobile app**.
   Skip surfaces it does not touch (API, CLI, extension-only work) and say
   "Skipping before/after: <reason>" in one line. For each touched surface,
   screenshot the changed flow on the untouched base. Keep files in the job
   tmp dir or `$TMPDIR`, never in the repo. Do not start step 5 until this is
   done or explicitly skipped.
   - **Web:** Playwright against the dev servers, at **wide (1440px)** and
     **narrow (390px)**.
   - **Mobile:** real app screens, taken as described under "Mobile
     screenshots" below. Same screens before and after.
   - Name files `<key>-<surface>-<viewport-or-screen>-before.png`, for example
     `jef-208-web-wide-before.png`.
   - **Check before step 5:** list the `-before.png` files and open each one. A
     missed "before" cannot be taken once the code has changed.

   **Mobile screenshots.** `pnpm e2e:local` starts the API, boots the
   simulator, builds the app, installs it and cleans up, so nothing has to be
   running beforehand.
   - **The only reason to skip mobile** is that the ticket changes nothing any
     mobile screen shows; say which change that is. No booted simulator, no
     build of the app and a slow build are **not** reasons.
   - **Use a simulator of this ticket's own,** never one that is already booted:
     another worktree may be installing its app on it. Create an iPhone 17 on
     the newest iOS 26 or later runtime
     (`xcrun simctl list runtimes`, then
     `xcrun simctl create trakwyn-tmp-<KEY> "iPhone 17" <runtime id>`) and save
     the printed ID in the job tmp dir. If `trakwyn-tmp-<KEY>` already exists,
     reuse it only when no other session is using it; if you cannot tell, ask.
   - **Write one throwaway flow** in the job tmp dir, never the repo. Start with
     the sub-flows in `apps/mobile/.maestro/subflows/`, by absolute path
     (`launch-signed-out.yml`, then `register-new-account.yml`), create the data
     the screens need, go to each changed screen and
     `takeScreenshot: <key>-mobile-<screen>-${MAESTRO_PHASE}`. For a screen that
     does not exist yet, capture the one it will be reached from.
   - **Run it** in the worktree, with `run_in_background` (a first build takes
     10 to 20 minutes), after stopping any `pnpm dev` on the API port:
     `MAESTRO_PHASE=before pnpm e2e:local ios --flow <absolute path> --device <ID>`.
     The PNGs are copied next to the flow file. Do not edit app code until the
     run has finished, or the "before" build may include the edit.
   - Use iOS unless the ticket is specific to Android. For Android, run
     `adb devices` first: the script uses an emulator that is already running,
     which may be another worktree's, so if one is, stop and ask. Otherwise it
     boots one and shuts it down afterwards:
     `MAESTRO_PHASE=before pnpm e2e:local android --flow <absolute path>`.
   - A failing step in your own flow is yours to fix and rerun. If the script
     cannot run it (Xcode, Maestro or a JDK missing, a build error), delete the
     simulator, **stop, and report the error**. Do not carry on without the
     screenshots unless the user says to.

5. **Implement only what the ticket describes.**
   - Follow the new-feature order and layering rules in `CLAUDE.md`, and read
     the nested `CLAUDE.md` of each app you touch.
   - **Tests ship in the same PR** for every new or changed use case,
     resolver, repository, component/page or utility, following the existing
     convention for that layer. An unchecked "tests" item means the issue is
     not done.

6. **Run the full test suite, lint and typecheck:** `pnpm test`,
   `pnpm lint`, `pnpm typecheck` from the monorepo root. Report failures with
   their output; do not hide or skip them.

7. **Check the diff.** `git status`: confirm every intended file is staged
   (assets, LICENSE, migrations included). Screenshots stay out of the repo.

8. **Commit, push, open the PR**, then set the Linear issue to **In Review**
   with the PR link. The user reviews PRs directly and does not merge from the
   CLI, so do not merge. Do not set the issue to Done; that happens after the
   merge or when the user asks.

9. **Get fresh-context reviews.** Once the PR is open, spawn two reviewers
   with the Agent tool, both in the same message so they run in parallel. This
   skill is the user's request for those subagents.
   - **Code reviewer:** `subagent_type: "code-reviewer"`.
   - **Security reviewer:** `subagent_type: "security-reviewer"`. Add to its
     prompt that, in place of the "Comment only on" list below, it reviews only
     for security problems this PR introduces: authentication and authorization, input validation, injection, XSS, SSRF
     (see the outbound URL rule in `CLAUDE.md`), secrets, and sensitive data
     in logs or responses. Run it on every PR, however small.
   - Use `general-purpose` for either type that is not available. **Never
     `fork`:** a fork inherits this conversation, and a reviewer must not be
     influenced by it.
   - Each prompt holds only the inputs below and the reviewer instructions. Do
     **not** add your summary of the change, your reasoning, your plan, test
     results or the spots you think are weak or fine.
   - Inputs: PR number and URL, the worktree's absolute path, the base branch,
     the ticket's key, description and comments copied verbatim (the reviewer
     may not have Linear access), and any scope instructions or answers the
     user gave in this session, also verbatim.
   - Reviewer instructions, to include in the prompt:
     - Work in that worktree. Read the root `CLAUDE.md` and the nested ones for
       the files changed, then review `git diff origin/<base>...HEAD`. The work
       is committed, so the staged and unstaged diffs are empty.
     - Do not edit files, commit or push.
     - The repository is **public**, so the review is world-readable. Do not
       quote ticket or user text beyond what a finding needs. Never post
       secrets, or an exploitable issue that is already on the base branch;
       return those only in your report, for the user.
     - Comment only on what has to change or should improve: bugs, security,
       missing tests, broken repo conventions, scope beyond or short of the
       ticket. No praise and no style preferences.
     - Post **one** GitHub review with inline comments, from the worktree. Open
       the review `body` with `Code review` or `Security review`:
       `gh api repos/{owner}/{repo}/pulls/<n>/reviews --method POST --input <file>`,
       where the JSON file is written to a `mktemp -d` directory, not the repo:

       ```json
       {
         "commit_id": "<head sha>",
         "event": "COMMENT",
         "body": "…",
         "comments": [{ "path": "…", "line": 42, "side": "RIGHT", "body": "…" }]
       }
       ```

       Use `COMMENT`: GitHub rejects "request changes" on your own PR.

     - Start each comment with `[CRITICAL]`, `[HIGH]`, `[MEDIUM]` or `[LOW]`,
       then say what is wrong and what to change.
     - `line` must be inside a diff hunk, or GitHub rejects the whole review.
       Put findings about other lines in the review `body`.
     - With no findings, still post the review, saying so in the `body`.
     - Return the review id, its URL and the count per severity.
   - Wait for both to finish, then confirm both reviews are on the PR. If one
     failed or posted nothing, say which; do not report the PR as having had
     that review.

10. **Fix the review comments** from both reviews.
    - Read them from GitHub, not only from the subagents' reports, once per
      review id:
      `gh api repos/{owner}/{repo}/pulls/<n>/reviews/<review id>` for the body,
      and for the inline ones
      `gh api repos/{owner}/{repo}/pulls/<n>/comments --paginate --jq '.[] | select(.pull_request_review_id == <review id>)'`
      (the per-review comments endpoint returns no line numbers).
    - Check each against the code before acting. Fix every `CRITICAL` and
      `HIGH`, and the rest too, unless the comment is wrong or asks for work
      outside the ticket and the user's scope decisions. Report anything out of
      scope to the user instead of doing it.
    - Re-run step 6, then commit and push to the same branch.
    - Reply to every inline comment, with the fixing commit or the reason for
      not changing it:
      `gh api repos/{owner}/{repo}/pulls/<n>/comments/<comment id>/replies -F body=@<file>`.
      Answer findings from the review body in one
      `gh pr comment <n> --body-file <file>`. Write these files in a `mktemp -d`
      directory, and keep to the reviewer's rule on what may be posted publicly.
      Leave the threads unresolved for the user to check.
    - One review round, with one reviewer of each kind. Do not spawn more unless
      the user asks.

11. **Capture "after" screenshots** (only once the review fixes are pushed)
    of exactly the same screens, viewports and states as step 4, named
    `...-after.png`. Skip when step 4 was skipped. Check no real user data or
    secrets are on screen.
    - **Mobile:** run the same flow file on the same simulator with
      `MAESTRO_PHASE=after`, without `--skip-build`, so the app is rebuilt from
      the changed code. Open each PNG, then delete the simulator with
      `xcrun simctl delete <ID>`.
    - **Android:** the same `adb devices` check, then
      `MAESTRO_PHASE=after pnpm e2e:local android --flow <absolute path>`. There
      is no device to delete.

12. **Build a Before / After PDF**, the last deliverable (mandatory whenever
    step 4 captured any surface):
    - Write a throwaway HTML page in the job tmp dir (never the repo): ticket
      key and a one-line summary, then a section per surface (Web wide, Web
      narrow, Mobile screens) with each before/after pair side by side and
      labelled. Embed the PNGs as `data:` URIs or local `file://` paths.
    - Render with Playwright
      (`page.pdf({ format: 'A4', landscape: true, printBackground: true })`),
      one surface per page where it fits, named `<key>-before-after.pdf`. Open
      it (Read with `pages`) and confirm every image is present and legible.
    - **Upload it to Linear** (`prepare_attachment_upload` /
      `create_attachment_from_upload`, title "Before / After") and **comment on
      the issue** with `save_comment` linking it. Confirm the comment exists.
    - GitHub cannot render a PDF from a PR body, so put the Linear attachment
      link under `## Before / After` in the PR body (`gh pr edit`) and say so.

13. **Stop what you started.** Dev servers, watchers, vitest workers, Playwright
    browsers and simulators from steps 4, 6, 10 and 11 must not outlive the job.
    From the worktree run `pnpm stop:worktree` and confirm it lists nothing
    left (`pnpm stop:worktree --dry-run`). Start servers with
    `run_in_background` so they can be stopped, and never with `nohup`,
    `disown` or a trailing `&`. `pnpm stop:worktree` does not touch simulators:
    if the one created in step 4 still exists, delete that ID, and no other.
