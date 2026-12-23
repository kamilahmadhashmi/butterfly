let extractor;
const bank = [
  [
    "freeze recruitment",
    "cancel all hiring",
    "hire nobody",
    "stop adding employees",
    "no hires",
  ],
  [
    "reduce engineering recruitment",
    "hire five developers",
    "halve the new team",
    "hire fewer people",
  ],
  [
    "postpone the intake",
    "delay hiring until september",
    "defer new employees for three months",
  ],
  [
    "reduce marketing spend",
    "lower advertising costs",
    "cut the campaign budget",
  ],
  ["delay the product launch", "release our product later", "ship in October"],
];
self.onmessage = async ({ data }) => {
  const groups = typeof data === "string" ? bank : data.groups;
  const text = typeof data === "string" ? data : data.question;
  try {
    if (!extractor) {
      const { pipeline, env } = await import("./ml/transformers.mjs");
      env.allowRemoteModels = false;
      env.allowLocalModels = true;
      env.localModelPath = "/models/";
      env.backends.onnx.wasm.wasmPaths = location.origin + "/ml/";
      env.backends.onnx.wasm.numThreads = 1;
      extractor = await pipeline("feature-extraction", "minilm", {
        device: "wasm",
        dtype: "q8",
      });
    }
    const v = (
      await extractor([text, ...groups.flat()], {
        pooling: "mean",
        normalize: true,
      })
    ).tolist();
    const q = v.shift();
    const ranked = groups
      .map((group, i) => ({
        i,
        s: Math.max(
          ...group.map(() => v.shift().reduce((s, x, j) => s + x * q[j], 0)),
        ),
      }))
      .sort((a, b) => b.s - a.s);
    postMessage({
      id:
        ranked[0].s > 0.43 && ranked[0].s - ranked[1].s > 0.06
          ? ranked[0].i
          : -1,
    });
  } catch (e) {
    console.warn(e.message);
    postMessage({ error: true });
  }
};
