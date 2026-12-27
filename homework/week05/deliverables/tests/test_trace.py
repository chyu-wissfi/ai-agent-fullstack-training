import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "deliverables"))
from trace_cli import main, parse, capture


class TraceTest(unittest.TestCase):
    def setUp(self):
        self.log = ROOT / "examples/events.jsonl"
        self.events = list(map(json.loads, self.log.read_text().splitlines()))

    def test_replay(self):
        run = parse(self.events)
        self.assertEqual(run, json.loads((ROOT / "examples/trace.json").read_text()))
        self.assertEqual(run["end"] - run["start"], 7490)
        self.assertEqual(run["turns"], 3)
        self.assertEqual([c["end"] - c["start"] for c in run["calls"]],
                         [3246, 6, 4, 1922, 1, 2311])

    def test_parallel_reverse_completion_and_error(self):
        a, b, _ = [e for e in self.events if e["type"] == "tool_execution_end"]
        a["isError"] = True
        i = self.events.index(a)
        self.events[i:i+2] = [b, a]
        calls = parse(self.events)["calls"]
        self.assertTrue(calls[1]["error"])
        self.assertIn("单价", calls[1]["output"])
        self.assertFalse(calls[2]["error"])
        self.assertLess(calls[2]["start"], calls[1]["end"])

    def test_invalid(self):
        for events in [self.events[:-2], [{"type": "agent_start"}], self.events * 2,
                       [e for e in self.events if e["type"] != "tool_execution_end"],
                       [e for e in self.events if e["type"] != "turn_end"],
                       [e for e in self.events if e["type"] != "turn_start"],
                       self.events[:2] * 2, self.events[:2] + self.events[1:]]:
            with self.assertRaises(ValueError):
                parse(events)

    def test_clock(self):
        log = io.StringIO()
        capture(['{"type":"agent_start"}','{"type":"message_update"}','{"type":"agent_end"}'],log)
        first, last = map(json.loads, log.getvalue().splitlines())
        self.assertLessEqual(first["at"], last["at"])

    def test_commands(self):
        with tempfile.TemporaryDirectory() as folder:
            log, out = Path(folder)/"events", Path(folder)/"trace"
            with patch.object(sys,"argv",["cli","capture",str(log),str(out)]), \
                 patch.object(sys,"stdin",io.StringIO(self.log.read_text())):
                main()
            self.assertEqual(json.loads(out.read_text())["turns"],3)
            with patch.object(sys,"argv",["cli","parse",str(self.log),str(out)]):
                main()
            self.assertEqual(out.read_bytes(), (ROOT/"examples/trace.json").read_bytes())
