#!/bin/bash
# Keeps the tdd skill's two agents apart: test-writer changes only tests, implementer anything else.
# Edit and Write are refused outright. Bash can still write files, so the files an agent must not
# touch are hashed when it starts and compared when it stops.

input=$(cat)
field() { jq -r "$1 // empty" <<<"$input"; }

tests='^(apps|packages)/[^/]+/tests/'

case $(field .agent_type) in
  test-writer)
    off_limits() { grep -vE "$tests"; }
    rule="test-writer may only change files under apps/*/tests/ and packages/*/tests/."
    ;;
  implementer)
    off_limits() { grep -E "$tests"; }
    rule="implementer may not change test files. If a test is wrong, stop and report it."
    ;;
  *) exit 0 ;;
esac

cd "$CLAUDE_PROJECT_DIR" || exit 0

snapshot="${TMPDIR:-/tmp}/tdd-guard-$(field .agent_id)"

hashes() {
  git -c core.quotePath=false ls-files -co --exclude-standard | sort -u | off_limits |
    while IFS= read -r file; do
      if [ -f "$file" ]; then printf '%s\n' "$file"; fi
    done >"$snapshot.files"
  git hash-object --stdin-paths <"$snapshot.files" | paste -d' ' - "$snapshot.files"
  rm -f "$snapshot.files"
}

case $(field .hook_event_name) in
  SubagentStart) hashes >"$snapshot" ;;

  PreToolUse)
    path=$(field .tool_input.file_path)
    path=${path#"$CLAUDE_PROJECT_DIR"/}

    # Still absolute: outside the repo, such as the scratchpad.
    if [[ $path == /* ]]; then exit 0; fi

    if off_limits <<<"$path" >/dev/null; then
      echo "Refused: $path. $rule" >&2
      exit 2
    fi
    ;;

  SubagentStop)
    if [ ! -f "$snapshot" ]; then exit 0; fi

    changed=$(hashes | diff "$snapshot" - | sed -nE 's/^[<>] [0-9a-f]+ //p' | sort -u)

    if [ -z "$changed" ]; then
      rm -f "$snapshot"
      exit 0
    fi

    # Asked once already. Let the agent stop, since someone else may have made the change.
    if [ "$(field .stop_hook_active)" = true ]; then
      jq -n --arg files "$changed" '{systemMessage: "tdd-guard: off-limits files changed while the agent ran:\n\($files)"}'
      rm -f "$snapshot"
      exit 0
    fi

    printf 'Off-limits files changed while you ran:\n%s\n%s\nUndo your changes to them. If you did not make them, say so in your report.\n' "$changed" "$rule" >&2
    exit 2
    ;;
esac
