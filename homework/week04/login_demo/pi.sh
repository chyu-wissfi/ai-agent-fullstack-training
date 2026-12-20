#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PI_CODING_AGENT_DIR="$PWD/.pi-home" OKF_MEMORY_ROOT="$PWD/okf"
mkdir -p "$PI_CODING_AGENT_DIR"
source .venv/bin/activate
node -e 'const env=process.env;require("fs").writeFileSync(".pi-home/models.json",JSON.stringify({providers:{course:{baseUrl:env.ANTHROPIC_BASE_URL,api:"anthropic-messages",apiKey:"$ANTHROPIC_AUTH_TOKEN",authHeader:true,models:[{id:env.ANTHROPIC_MODEL}]}}}))'
exec node_modules/.bin/pi --no-context-files --no-skills --no-prompt-templates -e ./node_modules/pi-okf/extensions/okf.ts -e ./node_modules/pi-okf-memory/src/pi/index.ts --model "course/$ANTHROPIC_MODEL" "$@"
