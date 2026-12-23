import { trials } from "./engine";
self.onmessage = (e) =>
  self.postMessage(trials(e.data.plan, e.data.ledger, e.data.seed));
