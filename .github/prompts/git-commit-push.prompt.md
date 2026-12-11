---
name: "Git Commit and Push"
description: "Review repository changes, generate a commit message, commit them, and ask before pushing"
argument-hint: "Optional: commit scope or focus"
agent: "agent"
---
Create a Git commit and optionally push it to the current branch's upstream.

## Inputs

- Optional focus: ${input:focus:No additional focus}
- Repository: workspace root

## Workflow

1. Inspect `git status --short`, `git diff --stat`, and `git diff --staged` to understand the working tree.
2. If staged changes exist, summarize those changes. Otherwise, summarize unstaged and untracked files that should be committed.
3. Check for secrets, generated artifacts, build output, dependencies, local configuration, or unrelated files.
4. Generate a concise Conventional Commit message based on the actual changes. Include the optional focus when useful.
5. Present the proposed message and the files that will be committed.
6. Ask the user to approve the message and file selection. If the user asks for changes, revise and confirm again.
7. Stage exactly the approved files. Do not use `git add .` or `git add -A` unless the user approves all changes.
8. Commit with the approved message.
9. Verify the commit and working tree status.
10. Ask the user before pushing. If approved, run `git push` and report the remote, branch, and result.

## Safety rules

- Never include secrets or credentials in commits.
- Never force-push or rewrite history.
- Never amend an existing commit.
- Do not commit `.env`, credentials, keys, database files, uploads, or build/release output unless the user explicitly confirms that exact file.
- Do not continue if the repository has merge conflicts or pre-commit hooks fail unexpectedly.
- Prefer the current branch's configured upstream. Do not switch branches unless explicitly requested.

## Output

Report:
- Proposed or final commit message
- Files staged and committed
- Commit hash
- Remaining working-tree changes
- Push status: pushed, declined, or not yet attempted
