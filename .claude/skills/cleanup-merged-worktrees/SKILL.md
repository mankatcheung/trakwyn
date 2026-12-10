---
name: cleanup-merged-worktrees
description: Use whenever the user asks to clean up, prune, or remove merged git worktrees and/or their branches — "clean up merged worktrees", "remove branches that are merged", "prune old worktrees". Covers detecting which worktrees/branches under .claude/worktrees have been merged into the default branch, then removing the worktree, local branch, and remote branch.
---

# Cleanup Merged Worktrees

1. **Sync and find the default branch**:

   ```bash
   git fetch origin --prune
   default=$(git remote show origin | grep 'HEAD branch' | awk '{print $NF}')
   ```

2. **List worktrees and check each branch's merge status** against `origin/<default>`:

   ```bash
   git worktree list
   git branch --merged origin/<default>
   ```

   Only worktrees under `.claude/worktrees/` whose branch shows up as merged are candidates — confirm the list with the user before deleting anything if it's non-trivial.

3. **Remove each merged one**:

   ```bash
   git worktree remove .claude/worktrees/<slug>
   git branch -d feature/<slug>
   git push origin --delete feature/<slug>
   ```

4. **Report** what was removed (worktree path, local branch, remote branch) and skip anything that fails (e.g. remote branch already gone) rather than erroring out the whole run.

Use judgment on edge cases — unmerged-but-stale branches, worktrees with uncommitted changes, already-deleted remotes — rather than following a fixed script.
