let model;
self.onmessage = async ({ data }) => {
  try {
    const { pipeline, env, TextStreamer } =
      await import("./ml/transformers.mjs");
    if (!model) {
      env.allowLocalModels = false;
      env.backends.onnx.wasm.wasmPaths = location.origin + "/ml/";
      env.backends.onnx.wasm.numThreads = 1;
      model = await pipeline(
        "text-generation",
        "HuggingFaceTB/SmolLM2-360M-Instruct",
        {
          revision: "a10cc1512eabd3dde888204e902eca88bddb4951",
          dtype: "q4",
          device: "wasm",
          progress_callback: (e) => {
            if (e.status === "progress" && e.file.endsWith(".onnx"))
              postMessage({ progress: Math.floor(e.progress) });
          },
        },
      );
    }
    postMessage({ ready: true });
    const facts = data.summary || data.facts;
    const messages = [
      {
        role: "system",
        content:
          "Give a short qualitative explanation in plain English. Use no digits, amounts or currency symbols. Do not speculate. If a cause is unknown, say so.",
      },
      ...data.turns.slice(-4).map((content, i) => ({
        role: i % 2 ? "assistant" : "user",
        content: content.slice(0, 500),
      })),
      {
        role: "user",
        content: "Facts: " + facts + "\nQuestion: " + data.question,
      },
    ];
    const streamer = new TextStreamer(model.tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: () => postMessage({ chunk: true }),
    });
    const output = await model(messages, {
      max_new_tokens: 68,
      no_repeat_ngram_size: 4,
      repetition_penalty: 1.2,
      do_sample: false,
      streamer,
    });
    const answer = output[0].generated_text.at(-1).content;
    if (!answer?.trim()) throw Error();
    const phrases = answer.toLowerCase().match(/[a-z]+/g) || [];
    const seen = new Set();
    const repeats = phrases.some((_, i) => {
      if (i < 5) return false;
      const key = phrases.slice(i - 5, i + 1).join(" ");
      if (seen.has(key)) return true;
      seen.add(key);
      return false;
    });
    const unsupported =
      /[\p{N}\p{Sc}%]|\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|million|crore|lakh|percent)\b/iu.test(
        answer,
      );
    if (repeats || unsupported || !/[.!?]["']?$/.test(answer.trim()))
      postMessage({ rejected: true });
    else postMessage({ answer });
  } catch (e) {
    postMessage({ error: true, kind: e.name });
  }
};
