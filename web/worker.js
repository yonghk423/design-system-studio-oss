import { scan } from "../core/scan";
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ report: scan(data) });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
