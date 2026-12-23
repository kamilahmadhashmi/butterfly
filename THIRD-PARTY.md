# Asset inventory

- [MiniLM ONNX](https://huggingface.co/Xenova/all-MiniLM-L6-v2) from sentence-transformers/all-MiniLM-L6-v2, Apache 2.0. Quantized ONNX SHA256 afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1.
- [Tesseract English fast data](https://github.com/tesseract-ocr/tessdata_fast), Apache 2.0. SHA256 7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2.
- [Transformers.js](https://github.com/huggingface/transformers.js), [Tesseract.js](https://github.com/naptha/tesseract.js) and [PDF.js](https://github.com/mozilla/pdf.js), Apache 2.0. ONNX Runtime is MIT, Microsoft Corporation. Assets copied by scripts/assets.mjs.
- Instrument Serif and Geist are SIL OFL 1.1. Preserve notices with fonts. Remaining dependency versions are in package-lock.json. Review third-party notices in dependencies before distributing compiled bundles.

Optional local generation uses HuggingFaceTB/SmolLM2-360M-Instruct, Apache 2.0, revision a10cc1512eabd3dde888204e902eca88bddb4951. Model weights are downloaded on demand from https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct and are not bundled in this archive.
