import {
  optimizeProjection,
  type Projection,
  type SearchAxis,
  type SearchLimits,
  type SearchMethod,
} from "./projection";
const worker = globalThis as unknown as {
  onmessage: (
    e: MessageEvent<{
      s: Projection;
      index: number;
      fork: number;
      axes: SearchAxis[];
      limits: SearchLimits;
      objective: "cash" | "revenue" | "minimum";
      method: SearchMethod;
      budget: number;
    }>,
  ) => void;
  postMessage: (value: unknown) => void;
};
worker.onmessage = ({ data }) => {
  try {
    worker.postMessage({
      result: optimizeProjection(
        data.s,
        data.index,
        data.fork,
        data.axes,
        data.limits,
        data.objective,
        data.method,
        data.budget,
      ),
    });
  } catch (e) {
    worker.postMessage({
      error: e instanceof Error ? e.message : "Search failed.",
    });
  }
};
