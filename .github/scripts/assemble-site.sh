#!/usr/bin/env bash
set -euo pipefail

: "${GITHUB_REPOSITORY:?Set GITHUB_REPOSITORY to owner/repository.}"
: "${1:?Usage: assemble-site.sh OUTPUT_FOLDER}"

output=${1%/}
repo="repos/$GITHUB_REPOSITORY"
limit=900000000

mkdir -p "$(dirname "$output")"
if [[ -e "$output" || -L "$output" ]]; then
  if [[ -L "$output" ]] || ! rmdir "$output"; then
    echo "::error::The output folder must be empty: $output" >&2
    exit 1
  fi
fi
work=$(mktemp -d "$(dirname "$output")/.assemble-site.XXXXXX")
trap 'rm -rf "$work"' EXIT

repo_id=$(gh api "$repo" --jq '.id')
list_artifacts() {
  gh api --paginate "$repo/actions/artifacts?per_page=100" |
    jq -s --argjson repo_id "$repo_id" '
      [.[] | .artifacts[] | select(.expired == false and .workflow_run.head_repository_id == $repo_id)]
      | group_by([.name, .workflow_run.head_branch])
      | map(max_by([.workflow_run.id, .id]))
    ' > "$work/artifacts.json"
}

# GitHub can take a moment to list a new artifact. Without this, the site would go back to the version before.
oldest_run=${OLDEST_RUN:-0}
for attempt in 1 2 3 4 5 6; do
  list_artifacts
  run=$(jq -r '[.[] | select(.name == "game" and .workflow_run.head_branch == "main") | .workflow_run.id] | max // 0' "$work/artifacts.json")
  if (( run >= oldest_run )); then break; fi
  if (( attempt == 6 )); then
    echo "::error::The official game of run $oldest_run is not listed yet. Run this job again." >&2
    exit 1
  fi
  sleep "${LIST_WAIT:-10}"
done

artifact_id() {
  jq -r --arg name "$1" --arg branch "$2" '
    .[] | select(.name == $name and .workflow_run.head_branch == $branch) | .id
  ' "$work/artifacts.json"
}

download() {
  local id=$1 destination=$2
  mkdir "$destination" &&
    gh api "$repo/actions/artifacts/$id/zip" > "$work/artifact.zip" &&
    unzip -q "$work/artifact.zip" -d "$destination" &&
    [[ -f "$destination/index.html" ]] &&
    [[ -z "$(find "$destination" ! -type d ! -type f -print -quit)" ]]
}

# The artifact API reports compressed bytes, while Pages limits the unpacked site.
stat_size=(-c %s)
if [[ "$(uname -s)" == Darwin ]]; then stat_size=(-f %z); fi
size_bytes() {
  find "$1" -type f -exec stat "${stat_size[@]}" {} + |
    awk '{size += $1} END {printf "%.0f\n", size}'
}

official=$(artifact_id game main)
if [[ -z "$official" ]]; then
  echo '::error::No unexpired official game artifact. Run "Publish to GitHub Pages" by hand.' >&2
  exit 1
fi
site="$work/site"
if ! download "$official" "$site" || [[ ! -f "$site/version.json" ]]; then
  echo '::error::Unable to unpack the official game. Run "Publish to GitHub Pages" by hand.' >&2
  exit 1
fi
total=$(size_bytes "$site")
: > "$work/published"

if gh api --paginate "$repo/pulls?state=open&per_page=100" |
  jq -cs --argjson repo_id "$repo_id" '
    [.[][] | select(.head.repo.id == $repo_id)]
    | sort_by(.updated_at) | reverse | .[]
  ' > "$work/pulls"; then
  while IFS= read -r pull; do
    number=$(jq -r '.number' <<< "$pull")
    branch=$(jq -r '.head.ref' <<< "$pull")
    id=$(artifact_id "preview-$number" "$branch")
    if [[ -z "$id" ]]; then
      echo "::notice::No unexpired preview artifact for pull request #$number."
      continue
    fi

    stage="$work/preview-$number"
    if ! download "$id" "$stage" || ! size=$(size_bytes "$stage"); then
      echo "::warning::Unable to unpack the preview for pull request #$number."
      rm -rf "$stage"
      continue
    fi
    if (( total + size >= limit )); then
      echo "::warning::Leaving out pull request #$number to keep the site under 900 MB."
      rm -rf "$stage"
      continue
    fi
    if [[ -e "$site/$number" ]] || ! mv "$stage" "$site/$number"; then
      echo "::warning::Unable to add the preview for pull request #$number."
      rm -rf "$stage"
      continue
    fi
    total=$((total + size))
    printf '%s\n' "$number" >> "$work/published"
  done < "$work/pulls"
else
  echo '::warning::Unable to list open pull requests. Publishing the official game alone.'
fi

mv "$site" "$output"
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  previews=$(jq -Rsc 'split("\n") | map(select(length > 0) | tonumber)' "$work/published")
  printf 'previews=%s\n' "$previews" >> "$GITHUB_OUTPUT"
fi
