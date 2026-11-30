#!/usr/bin/env bash
# Keeps the public release channel (github.com/Mithtech-Bengaluru/mithtech-claude-kit) in step with the
# source on Forgejo (git.po5.in/mithtech/mithtech-claude-kit). Runs every 15 minutes from launchd on the
# maintainer Mac (maint/in.po5.kit-github-sync.plist), with that Mac's own logins: GitHub through gh
# (account KIT_SYNC_GH_USER, default suparikoli, a repo admin) and Forgejo through the git credential
# store. Installs update from GitHub release tags and push lesson entries (kit/scripts/contribute.mjs)
# straight to GitHub main, so main syncs both ways:
#   - GitHub behind  -> fast-forward GitHub main
#   - Forgejo behind -> fast-forward Forgejo main (inbox entries)
#   - both moved     -> one merge commit, pushed to both
# Release tags (v*) go only from Forgejo to GitHub; an existing GitHub tag is never moved.
# Never force-pushes. (GitHub deploy keys are disabled for the org, so this does not run in Forgejo CI.)
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
export GIT_TERMINAL_PROMPT=0
FJ="${KIT_SYNC_FORGEJO:-https://git.po5.in/mithtech/mithtech-claude-kit.git}"
GH="${KIT_SYNC_GITHUB:-https://github.com/Mithtech-Bengaluru/mithtech-claude-kit.git}"
WORK="${KIT_SYNC_DIR:-$HOME/Library/Caches/kit-github-sync}"
GH_TOKEN="$(gh auth token -u "${KIT_SYNC_GH_USER:-suparikoli}")"; export GH_TOKEN
# GitHub login for this job only: gh's own helper reads GH_TOKEN. It replaces the Mac's github.com helper
# inside this process, so no global setting gives other git commands this account.
export GIT_CONFIG_COUNT=2
export GIT_CONFIG_KEY_0=credential.https://github.com.helper GIT_CONFIG_VALUE_0=
export GIT_CONFIG_KEY_1=credential.https://github.com.helper GIT_CONFIG_VALUE_1='!gh auth git-credential'

[ -d "$WORK/.git" ] || git init -q -b main "$WORK"
cd "$WORK"
git config user.name "kit github-sync"
git config user.email "kit-sync@noreply.git.po5.in"
git fetch -q "$FJ" +refs/heads/main:refs/remotes/fj/main '+refs/tags/v*:refs/tags/v*'
git fetch -q --no-tags "$GH" +refs/heads/main:refs/remotes/gh/main
if [ "$(git rev-parse fj/main)" = "$(git rev-parse gh/main)" ]; then
  echo "$(date '+%F %T') main: in sync"
elif git merge-base --is-ancestor gh/main fj/main; then
  git push -q "$GH" refs/remotes/fj/main:refs/heads/main && echo "$(date '+%F %T') main: GitHub fast-forwarded"
elif git merge-base --is-ancestor fj/main gh/main; then
  git push -q "$FJ" refs/remotes/gh/main:refs/heads/main && echo "$(date '+%F %T') main: Forgejo fast-forwarded (inbox entries)"
else
  git checkout -q -f -B main fj/main
  git merge -q --no-edit -m "Merge GitHub main (inbox entries) into main" gh/main
  git push -q "$FJ" main:refs/heads/main
  git push -q "$GH" main:refs/heads/main
  echo "$(date '+%F %T') main: merged GitHub into Forgejo and pushed both"
fi
have=$(git ls-remote --tags "$GH" 'refs/tags/v*' | awk '{print $2}' | grep -v '\^{}$' || true)
for t in $(git tag -l 'v*'); do
  grep -qx "refs/tags/$t" <<<"$have" || { git push -q "$GH" "refs/tags/$t"; echo "$(date '+%F %T') tag $t: pushed to GitHub"; }
done
