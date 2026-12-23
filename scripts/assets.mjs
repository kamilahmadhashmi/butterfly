import { copyFileSync, mkdirSync, existsSync } from "node:fs";
for (const [src, to] of [
  ["pdfjs-dist/build/pdf.worker.min.mjs", "pdf.worker.min.mjs"],
  ["tesseract.js/dist/worker.min.js", "ocr/worker.min.js"],
  [
    "tesseract.js-core/tesseract-core-lstm.wasm.js",
    "ocr/tesseract-core-lstm.wasm.js",
  ],
  ["@huggingface/transformers/dist/transformers.min.js", "ml/transformers.mjs"],
  [
    "onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm",
    "ml/ort-wasm-simd-threaded.asyncify.wasm",
  ],
  [
    "onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs",
    "ml/ort-wasm-simd-threaded.asyncify.mjs",
  ],
]) {
  const file = "public/" + to;
  mkdirSync(file.slice(0, file.lastIndexOf("/")), { recursive: true });
  copyFileSync("node_modules/" + src, file);
}
