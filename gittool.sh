#!/usr/bin/env bash
# gittool.sh — quick git helper for this repo
#   ./gittool.sh stat            show repo state (branch, remote, changes, last commits)
#   ./gittool.sh push [message]  add everything, commit (auto message if none), push

cmd="${1:-stat}"

repo="$(git rev-parse --show-toplevel 2>/dev/null)"
if [ -z "$repo" ]; then
  echo "error: not in a git repo (run this from inside the project folder)"
  exit 1
fi

case "$cmd" in
  stat)
    echo "repo:   $repo"
    echo "branch: $(git -C "$repo" branch --show-current)"
    echo "remote: $(git -C "$repo" remote get-url origin 2>/dev/null || echo 'none')"
    echo
    echo "--- status ---"
    if git -C "$repo" status --porcelain | grep -q .; then
      git -C "$repo" status -s
    else
      echo "(working tree clean)"
    fi
    echo
    echo "--- last 3 commits ---"
    git -C "$repo" log --oneline -3 2>/dev/null || echo "(no commits yet)"
    ;;

  push)
    shift
    msg="${1:-}"
    if [ -z "$msg" ]; then
      msg="update $(date +'%Y-%m-%d %H:%M')"
    fi
    git -C "$repo" add -A
    if git -C "$repo" diff --cached --quiet; then
      echo "nothing to commit — working tree clean"
    else
      git -C "$repo" commit -m "$msg"
      echo "committed: $(git -C "$repo" log -1 --oneline)"
    fi
    git -C "$repo" push
    echo "pushed to $(git -C "$repo" remote get-url origin 2>/dev/null || echo 'origin')"
    ;;

  *)
    echo "usage: ./gittool.sh stat | ./gittool.sh push [message]"
    exit 1
    ;;
esac
