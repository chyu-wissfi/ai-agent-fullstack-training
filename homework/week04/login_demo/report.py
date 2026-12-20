import json
import sys
from pathlib import Path

name = sys.argv[1]
events = [json.loads(s) for s in Path(f".pi-home/{name}.events").read_text().splitlines()]
print("pi", name, "session", events[0]["id"])
for e in events:
    if e["type"] == "tool_execution_end":
        print(e["toolName"], str(e["result"]["content"][0]["text"])[:200])
    if e["type"] == "message_end" and e["message"]["role"] == "assistant":
        msg = e["message"]
        if msg["stopReason"] == "error":
            raise RuntimeError(msg["errorMessage"])
        for part in msg["content"]:
            if part["type"] == "text":
                print(part["text"])
