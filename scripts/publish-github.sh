#!/usr/bin/env bash
# Publishes a version of this repository to its public copy on GitHub. Run it
# from Git Bash, anywhere inside the repository:
#
#   scripts/publish-github.sh                 rewrite main, scan it, push it
#   scripts/publish-github.sh --dry-run       rewrite and scan only, push nothing
#   scripts/publish-github.sh [--dry-run] REF publish REF instead of main
#
# The public history began as a cleaned copy of this one: its tip, PUBLIC_BASE,
# holds exactly the same files as LOCAL_BASE here, but the commits before it
# were rewritten by hand and differ from the local ones. So only the commits
# after LOCAL_BASE are published. They are rewritten onto PUBLIC_BASE, with
# every author and committer set to one GitHub account's name and no-reply
# address, so GitHub credits each commit to that account and no personal email
# goes out. Nothing else in a commit changes: trees, messages and dates stay as
# they are. Rewriting the same commits therefore always gives the same hashes,
# and each later publish is a plain fast-forward of the public main. The push
# is never forced: if the public main has moved some other way, the push is
# refused and nothing is overwritten.
#
# The rewrite runs in a throwaway bare repository. This repository, its
# branches and every other ref in it are left untouched, and it needs no remote
# for GitHub.
#
# Before pushing, the script scans every commit that would go out and stops if
#   - a commit carries any identity other than the publishing one,
#   - a file looks like a database, an environment file or a private key,
#   - a file or message holds a private key block, a token-shaped string, a real
#     private network (tailnet) name, any email address that authored local
#     history, or a pattern from the deny file below.
#
# Settings, all optional:
#   PUBLISH_REPO   GitHub owner/name to push to   (default Sandman-OC/letterway)
#   PUBLISH_NAME   name on every commit           (default Sandman-OC)
#   PUBLISH_EMAIL  email on every commit          (default that account's no-reply
#                  address, id+login@users.noreply.github.com, as GitHub's
#                  GET /user gives the id)
#   PUBLISH_URL    where to fetch the public main from and push to instead of
#                  GitHub, such as a local bare repository for a trial run
#   PUBLISH_DENY   file of extra extended regexes, one a line, matched without
#                  regard to case, that must not be published, such as people's
#                  names. It stays out of the published tree because the values
#                  in it are the private ones. (default .git/info/publish-deny in
#                  the main repository; a missing file is an error, an empty one
#                  is allowed)
set -euo pipefail

repo=${PUBLISH_REPO:-Sandman-OC/letterway}
name=${PUBLISH_NAME:-Sandman-OC}
email=${PUBLISH_EMAIL:-317534032+Sandman-OC@users.noreply.github.com}
url=${PUBLISH_URL:-https://github.com/$repo.git}

# The last local commit whose files are already public, and the public commit
# holding the same files. Changing either changes every published hash after
# them, so they stay fixed.
LOCAL_BASE=252355f90ea1b7806cec031da83d12bcced560fe
PUBLIC_BASE=6fb74dbccc7a98140cb5e1e37bb94f06ac9824b6

fail() { echo "publish: $*" >&2; exit 1; }
step() { printf '\n== %s\n' "$*"; }

dry_run=0
ref=main
for arg in "$@"; do
  case $arg in
    --dry-run) dry_run=1 ;;
    -*) fail "unknown option $arg" ;;
    *) ref=$arg ;;
  esac
done

root=$(git rev-parse --show-toplevel)
deny=${PUBLISH_DENY:-$(git rev-parse --path-format=absolute --git-common-dir)/info/publish-deny}
[[ -f $deny ]] || fail "no deny file at $deny; create it (it may be empty) or set PUBLISH_DENY"
commit=$(git rev-parse --verify "$ref^{commit}") || fail "$ref is not a commit"
git merge-base --is-ancestor "$LOCAL_BASE" "$commit" \
  || fail "$ref does not build on $LOCAL_BASE, the last commit already public"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

step "Fetching the public main from $url"
git init -q --bare "$work"
git -C "$work" fetch -q --no-tags "$url" main:refs/heads/public || fail "could not fetch main from $url"
public=$(git -C "$work" rev-parse public)
git -C "$work" merge-base --is-ancestor "$PUBLIC_BASE" public \
  || fail "the public main ($public) does not contain $PUBLIC_BASE"
echo "  public main is $public"

git -C "$work" fetch -q --no-tags "$root" "$commit:refs/heads/main"
[[ $(git -C "$work" rev-parse "$LOCAL_BASE^{tree}") == $(git -C "$work" rev-parse "$PUBLIC_BASE^{tree}") ]] \
  || fail "$LOCAL_BASE and $PUBLIC_BASE no longer hold the same files"

new=$(git -C "$work" rev-list --count "$LOCAL_BASE..main")
step "Rewriting the $new commits after $LOCAL_BASE in $ref onto $PUBLIC_BASE as $name <$email>"
# Every email that authored or committed REF's whole local history, including
# the commits before LOCAL_BASE that never go out: none of them may appear
# anywhere in what goes out, unless it is the publishing one.
mapfile -t local_emails < <(git log --format='%ae%n%ce' "$commit" | sort -u | grep -vxF "$email" || true)
if (( new == 0 )); then
  git -C "$work" update-ref refs/heads/main "$PUBLIC_BASE"
else
  export PUBLISH_NAME_=$name PUBLISH_EMAIL_=$email LOCAL_BASE PUBLIC_BASE
  # filter-branch fails in a non-bare repository here ("Needed a single
  # revision"), so $work is bare. Only the first commit after LOCAL_BASE has it
  # as a parent; the parent filter points that commit at PUBLIC_BASE instead.
  FILTER_BRANCH_SQUELCH_WARNING=1 git -C "$work" filter-branch -f \
    --parent-filter 'sed "s/$LOCAL_BASE/$PUBLIC_BASE/g"' \
    --env-filter '
      export GIT_AUTHOR_NAME=$PUBLISH_NAME_ GIT_AUTHOR_EMAIL=$PUBLISH_EMAIL_
      export GIT_COMMITTER_NAME=$PUBLISH_NAME_ GIT_COMMITTER_EMAIL=$PUBLISH_EMAIL_
    ' -- "$LOCAL_BASE..main" >/dev/null 2>&1 || fail "the rewrite failed"
fi
pub=$(git -C "$work" rev-parse main)
[[ $(git -C "$work" rev-parse "main^{tree}") == $(git rev-parse "$commit^{tree}") ]] \
  || fail "the rewritten tip's files differ from $ref"
git -C "$work" merge-base --is-ancestor "$PUBLIC_BASE" main || fail "the rewrite lost $PUBLIC_BASE"
echo "  rewritten tip is $pub"

if git -C "$work" merge-base --is-ancestor main public; then
  step "Nothing new: the public main already holds $ref as $pub"
  exit 0
fi
git -C "$work" merge-base --is-ancestor public main \
  || fail "the public main $public has commits this rewrite lacks; it moved some other way, so nothing is pushed"

step "Scanning the $(git -C "$work" rev-list --count public..main) commits that would be published"
problems=0
report() { echo "  FOUND: $*"; problems=$((problems + 1)); }

identities=$(git -C "$work" log --format='%an <%ae>%n%cn <%ce>' public..main | sort -u)
if [[ $identities != "$name <$email>" ]]; then
  report "identities other than $name <$email>:"; sed 's/^/    /' <<<"$identities"
fi
echo "  identities: $(wc -l <<<"$identities") ($identities)"

# quotePath off keeps non-ASCII names unquoted, so a closing quote cannot hide
# an extension from the $ anchors below.
names=$(git -C "$work" -c core.quotePath=false log --format= --name-only public..main | sort -u | grep . || true)
bad_paths=$(printf '%s\n' "$names" \
  | grep -iE '\.(db|sqlite3?)(-wal|-shm|-journal)?$|(^|/)\.env($|\.)|\.(pem|key|p12|pfx)$|(^|/)id_(rsa|ecdsa|ed25519)' \
  | grep -vE '(^|/)\.env\.example$' || true)
[[ -z $bad_paths ]] || { report "files that must not be published:"; sed 's/^/    /' <<<"$bad_paths"; }
echo "  file names checked: $(grep -c . <<<"$names" || true)"

patterns=$work/.patterns
{
  echo '-----BEGIN [A-Z ]*PRIVATE KEY-----'
  echo '(^|[^A-Za-z0-9])gh[pousr]_[A-Za-z0-9]{30,}'
  echo 'github_pat_[A-Za-z0-9_]{20,}'
  echo 'AKIA[0-9A-Z]{16}'
  echo '(^|[^A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}'
  echo 'xox[abprs]-[A-Za-z0-9-]{10,}'
  # Every SQLite database starts with this header, so a copy of a real one is
  # caught whatever it is named. The bracket keeps this line from matching itself.
  echo 'SQLite[ ]format 3'
  # Real tailnet names are tail plus six hex digits.
  echo 'tail[0-9a-f]{6}\.ts\.net'
  for e in "${local_emails[@]}"; do printf '%s\n' "$e" | sed 's/[][\.*^$+?(){}|]/\\&/g'; done
  # A deny file saved with Windows line endings would leave a carriage return
  # on every pattern, and none of them would ever match.
  tr -d '\r' <"$deny" | grep -vE '^[[:space:]]*(#|$)' || true
} >"$patterns"
echo "  patterns: $(grep -c . "$patterns") ($(( ${#local_emails[@]} )) local emails, $(tr -d '\r' <"$deny" | grep -cvE '^[[:space:]]*(#|$)' || true) from $deny)"

# grep exits 1 for no match and 2 for an error; an error must stop the publish,
# never read as a clean result. Binary files are searched too, but only for text
# stored uncompressed in them: compressed picture or PDF metadata is not read.
# Each commit's whole tree is searched, so files it inherits from public
# commits are covered as well. Commits go 200 to a call because Windows limits
# a command line to 32,767 characters, about 790 commit hashes.
mapfile -t revs < <(git -C "$work" rev-list public..main)
hits=
for (( i = 0; i < ${#revs[@]}; i += 200 )); do
  rc=0
  batch=$(git -C "$work" grep -l -i -E -f "$patterns" "${revs[@]:i:200}" --) || rc=$?
  (( rc <= 1 )) || fail "the content search failed"
  hits+=$batch$'\n'
done
hits=$(sed 's/^[0-9a-f]*://' <<<"$hits" | sort -u | grep . || true)
[[ -z $hits ]] || { report "files holding a denied pattern in some commit:"; sed 's/^/    /' <<<"$hits"; }
git -C "$work" log --format=%B public..main >"$work/.messages"
rc=0
msg_hits=$(grep -c -i -E -f "$patterns" "$work/.messages") || rc=$?
(( rc <= 1 )) || fail "the message search failed"
[[ $msg_hits == 0 ]] || report "$msg_hits commit message lines hold a denied pattern"
echo "  contents of ${#revs[@]} commits and their messages searched"

(( problems == 0 )) || fail "$problems problem(s) found; nothing was pushed"
echo "  clean"

if (( dry_run )); then
  step "Dry run: would push $public..$pub to $url main"
  exit 0
fi

step "Pushing $public..$pub to $url main"
git -C "$work" push "$url" main:refs/heads/main
echo "Published $ref as $pub"
