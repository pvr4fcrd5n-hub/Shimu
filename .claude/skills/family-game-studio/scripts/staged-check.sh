#!/bin/bash
# What is about to be committed, checked for things that must not reach a public repository.
#
#   PRIVATE_WORDS='name1|name2|school name|site\.address' bash staged-check.sh [repo-dir]
#
# PRIVATE_WORDS is a regular expression of the family's private words (names, school, the site's
# address, account ids). The list is private itself: pass it in from the session or keep it in a
# file outside the repository; never commit it. E-mail addresses, scratch paths and session links
# are always looked for. Exit code 1 when something is found (known harmless hits: read the line).
dir=${1:-.}
pat='[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}|/tmp/|session_[0-9A-Za-z]{8,}'
[ -n "$PRIVATE_WORDS" ] && pat="$PRIVATE_WORDS|$pat"
hits=$(git -C "$dir" diff --cached -U0 | grep '^+' | grep -v '^+++' | grep -inE "$pat" | grep -v 'noreply@' | cut -c1-200)
if [ -n "$hits" ]; then
  echo "staged-check: look at these lines before committing:"
  echo "$hits"
  exit 1
fi
echo "staged-check: nothing private found in $(git -C "$dir" diff --cached --name-only | wc -l) staged file(s)"
