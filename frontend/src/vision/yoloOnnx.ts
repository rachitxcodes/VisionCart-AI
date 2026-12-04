import { BoundingBox, DetectionItem, Product } from '../types';

export const MODEL_INPUT_SIZE = 640;

export const YOLO_V2_CLASSES: readonly string[] = [
  'Britannia_cake_gobbles_choco',
  'Cadbury_dairy_milk',
  'Coca_cola_can',
  'Diet_coke_can',
  'Everyuth_walnut_scrub',
  'Fun_flips_masala',
  'Jim_jam',
  'Munch_max',
  'amul_butter',
  'hide_n_seek',
  'knorr_hot_sour',
  'maggie',
  'nestle_kit_kat',
  'nestle_milkybar',
  'parachute_coconut_oil',
  'parle_g_gold',
  'parle_happy_happy',
  'rin_bar',
];

export type OnnxExecutionProvider = 'webgpu' | 'wasm';

export interface LoadedYoloSession {
  session: any;
  ort: typeof import('onnxruntime-web');
  provider: OnnxExecutionProvider;
  webgpuError?: string;
  loadMs: number;
  inputName: string;
  outputName: string;
}

export interface LetterboxTransform {
  scale: number;
  resizedW: number;
  resizedH: number;
  padX: number;
  padY: number;
}

let sessionLock: Promise<any> = Promise.resolve();

/**
 * Create an ONNX Runtime Web session preferring WebGPU with automatic WASM fallback.
 * Calls are serialized so React StrictMode double-mounts never collide on initWasm().
 */
export function createYoloSession(
  modelUrl = '/models/VisionCart_18SKU_V2_best.onnx',
  preferWebGpu = true
): Promise<LoadedYoloSession> {
  const task = sessionLock.then(() => _createYoloSessionImpl(modelUrl, preferWebGpu));
  sessionLock = task.catch(() => {});
  return task;
}

async function _createYoloSessionImpl(
  modelUrl: string,
  preferWebGpu: boolean
): Promise<LoadedYoloSession> {
  const ort = await import('onnxruntime-web');
  // Single-threaded WASM avoids requiring Cross-Origin-Opener-Policy / COEP headers on static hosts.
  ort.env.wasm.numThreads = 1;

  const t0 = performance.now();
  let webgpuError: string | undefined;

  if (preferWebGpu && typeof navigator !== 'undefined' && 'gpu' in navigator) {
    try {
      const adapter = await (navigator as any).gpu.requestAdapter();
      if (!adapter) {
        webgpuError = 'navigator.gpu.requestAdapter() returned null';
      } else {
        const session = await ort.InferenceSession.create(modelUrl, {
          executionProviders: ['webgpu'],
          graphOptimizationLevel: 'all',
        });
        return {
          session,
          ort,
          provider: 'webgpu',
          loadMs: Math.round((performance.now() - t0) * 100) / 100,
          inputName: session.inputNames[0],
          outputName: session.outputNames[0],
        };
      }
    } catch (err: any) {
      webgpuError = err?.message || String(err);
    }
  } else if (preferWebGpu) {
    webgpuError = 'WebGPU API (navigator.gpu) unavailable in this browser';
  }

  const wasmStart = performance.now();
  const session = await ort.InferenceSession.create(modelUrl, {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  });
  return {
    session,
    ort,
    provider: 'wasm',
    webgpuError,
    loadMs: Math.round((performance.now() - wasmStart) * 100) / 100,
    inputName: session.inputNames[0],
    outputName: session.outputNames[0],
  };
}

export function computeLetterboxTransform(
  origWidth: number,
  origHeight: number,
  targetSize = MODEL_INPUT_SIZE
): LetterboxTransform {
  const scale = Math.min(targetSize / origWidth, targetSize / origHeight);
  const resizedW = Math.round(origWidth * scale);
  const resizedH = Math.round(origHeight * scale);
  const padX = Math.floor((targetSize - resizedW) / 2);
  const padY = Math.floor((targetSize - resizedH) / 2);
  return { scale, resizedW, resizedH, padX, padY };
}

/** Convert 640x640 RGBA ImageData bytes into planar [1, 3, 640, 640] RGB Float32Array normalized [0, 1]. */
export function rgbaToNchwFloat32(
  rgba: Uint8ClampedArray,
  targetSize = MODEL_INPUT_SIZE,
  reuseBuffer?: Float32Array
): Float32Array {
  const planeSize = targetSize * targetSize;
  const tensorData =
    reuseBuffer && reuseBuffer.length === 3 * planeSize
      ? reuseBuffer
      : new Float32Array(3 * planeSize);

  for (let i = 0; i < planeSize; i++) {
    const rgbaIdx = i * 4;
    tensorData[i] = rgba[rgbaIdx] / 255.0;
    tensorData[planeSize + i] = rgba[rgbaIdx + 1] / 255.0;
    tensorData[2 * planeSize + i] = rgba[rgbaIdx + 2] / 255.0;
  }
  return tensorData;
}

export function computeIou(a: BoundingBox, b: BoundingBox): number {
  const x1 = Math.max(a.x1, b.x1);
  const y1 = Math.max(a.y1, b.y1);
  const x2 = Math.min(a.x2, b.x2);
  const y2 = Math.min(a.y2, b.y2);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const areaA = Math.max(0, a.x2 - a.x1) * Math.max(0, a.y2 - a.y1);
  const areaB = Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
  const union = areaA + areaB - inter;
  return union > 0 ? inter / union : 0;
}

export function applyNms(detections: DetectionItem[], iouThreshold = 0.45): DetectionItem[] {
  const sorted = [...detections].sort((a, b) => b.confidence - a.confidence);
  const kept: DetectionItem[] = [];

  for (const det of sorted) {
    let suppressed = false;
    for (const k of kept) {
      if (k.class_id === det.class_id && computeIou(k.box, det.box) > iouThreshold) {
        suppressed = true;
        break;
      }
    }
    if (!suppressed) {
      kept.push(det);
    }
  }
  return kept;
}

/** Decode Ultralytics YOLO11 [1, 4 + numClasses, numAnchors] output tensor into DetectionItem[]. */
export function postprocessYoloOutput(
  raw: Float32Array,
  dims: readonly number[],
  origWidth: number,
  origHeight: number,
  transform: LetterboxTransform,
  confThreshold = 0.25,
  iouThreshold = 0.45,
  catalogByClass?: Map<string, Product>
): DetectionItem[] {
  if (dims.length < 3 || dims[1] <= 4) {
    return [];
  }
  const channels = dims[1];
  const anchors = dims[2];
  const numClasses = channels - 4;
  const candidates: DetectionItem[] = [];

  for (let a = 0; a < anchors; a++) {
    let bestClass = -1;
    let bestScore = 0;

    for (let c = 0; c < numClasses; c++) {
      const score = raw[(4 + c) * anchors + a];
      if (score > bestScore) {
        bestScore = score;
        bestClass = c;
      }
    }

    if (bestClass < 0 || bestScore < confThreshold) continue;

    const cx = raw[0 * anchors + a];
    const cy = raw[1 * anchors + a];
    const bw = raw[2 * anchors + a];
    const bh = raw[3 * anchors + a];

    const x1 = Math.max(0, Math.min(origWidth, (cx - bw / 2 - transform.padX) / transform.scale));
    const y1 = Math.max(0, Math.min(origHeight, (cy - bh / 2 - transform.padY) / transform.scale));
    const x2 = Math.max(0, Math.min(origWidth, (cx + bw / 2 - transform.padX) / transform.scale));
    const y2 = Math.max(0, Math.min(origHeight, (cy + bh / 2 - transform.padY) / transform.scale));

    if (x2 <= x1 || y2 <= y1) continue;

    const className = YOLO_V2_CLASSES[bestClass] ?? `class_${bestClass}`;
    const mappedProduct = catalogByClass?.get(className.toLowerCase());

    candidates.push({
      class_id: bestClass,
      class_name: className,
      confidence: Math.round(bestScore * 10000) / 10000,
      box: {
        x1: Math.round(x1 * 100) / 100,
        y1: Math.round(y1 * 100) / 100,
        x2: Math.round(x2 * 100) / 100,
        y2: Math.round(y2 * 100) / 100,
      },
      product_id: mappedProduct?.id ?? null,
      product_sku: mappedProduct?.sku ?? null,
      product_name: mappedProduct?.name ?? null,
      price_paise: mappedProduct?.price_paise ?? null,
      stock: mappedProduct?.stock ?? null,
    });
  }

  return applyNms(candidates, iouThreshold);
}

let sharedWorkCanvas: HTMLCanvasElement | null = null;
let sharedTensorBuffer: Float32Array | null = null;

export async function runBrowserYoloDetection(
  loaded: LoadedYoloSession,
  source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  confThreshold = 0.25,
  iouThreshold = 0.45,
  catalogByClass?: Map<string, Product>
): Promise<{
  detections: DetectionItem[];
  frameWidth: number;
  frameHeight: number;
  inferenceTimeMs: number;
}> {
  const tStart = performance.now();

  const origWidth =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth
        : source.width;
  const origHeight =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight
        : source.height;

  if (!origWidth || !origHeight) {
    throw new Error('Camera or canvas frame has zero dimensions.');
  }

  if (!sharedWorkCanvas) {
    sharedWorkCanvas = document.createElement('canvas');
    sharedWorkCanvas.width = MODEL_INPUT_SIZE;
    sharedWorkCanvas.height = MODEL_INPUT_SIZE;
  }
  const ctx = sharedWorkCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not obtain 2D canvas context for YOLO preprocessing.');
  }

  const transform = computeLetterboxTransform(origWidth, origHeight, MODEL_INPUT_SIZE);
  ctx.fillStyle = 'rgb(114, 114, 114)';
  ctx.fillRect(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);
  ctx.drawImage(source, transform.padX, transform.padY, transform.resizedW, transform.resizedH);

  const imageData = ctx.getImageData(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE).data;
  const tensorData = rgbaToNchwFloat32(imageData, MODEL_INPUT_SIZE, sharedTensorBuffer ?? undefined);
  sharedTensorBuffer = tensorData;

  const inputTensor = new loaded.ort.Tensor('float32', tensorData, [
    1,
    3,
    MODEL_INPUT_SIZE,
    MODEL_INPUT_SIZE,
  ]);
  const outputs = await loaded.session.run({ [loaded.inputName]: inputTensor });
  const outputTensor = outputs[loaded.outputName];

  const detections = postprocessYoloOutput(
    outputTensor.data as Float32Array,
    outputTensor.dims,
    origWidth,
    origHeight,
    transform,
    confThreshold,
    iouThreshold,
    catalogByClass
  );

  return {
    detections,
    frameWidth: origWidth,
    frameHeight: origHeight,
    inferenceTimeMs: Math.round(performance.now() - tStart),
  };
}
