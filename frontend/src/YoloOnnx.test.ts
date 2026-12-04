import { describe, it, expect } from 'vitest';
import {
  MODEL_INPUT_SIZE,
  YOLO_V2_CLASSES,
  applyNms,
  computeLetterboxTransform,
  postprocessYoloOutput,
  rgbaToNchwFloat32,
} from './vision/yoloOnnx';

describe('Browser YOLO11 ONNX Pipeline', () => {
  it('preserves all 18 trained class names and exact indices', () => {
    expect(YOLO_V2_CLASSES).toHaveLength(18);
    expect(YOLO_V2_CLASSES[0]).toBe('Britannia_cake_gobbles_choco');
    expect(YOLO_V2_CLASSES[8]).toBe('amul_butter');
    expect(YOLO_V2_CLASSES[11]).toBe('maggie');
    expect(YOLO_V2_CLASSES[12]).toBe('nestle_kit_kat');
    expect(YOLO_V2_CLASSES[13]).toBe('nestle_milkybar');
    expect(YOLO_V2_CLASSES[15]).toBe('parle_g_gold');
    expect(YOLO_V2_CLASSES[17]).toBe('rin_bar');
  });

  it('computes accurate 640x640 letterbox transform and NCHW tensor layout', () => {
    const tf = computeLetterboxTransform(640, 480, MODEL_INPUT_SIZE);
    expect(tf.scale).toBe(1);
    expect(tf.resizedW).toBe(640);
    expect(tf.resizedH).toBe(480);
    expect(tf.padX).toBe(0);
    expect(tf.padY).toBe(80);

    // 2x2 RGBA test
    const rgba = new Uint8ClampedArray([
      255, 0, 128, 255,
      0, 255, 0, 255,
      0, 0, 255, 255,
      255, 255, 255, 255,
    ]);
    const nchw = rgbaToNchwFloat32(rgba, 2);
    expect(nchw).toHaveLength(12);
    expect(nchw[0]).toBeCloseTo(1.0); // R[0]
    expect(nchw[4]).toBeCloseTo(0.0); // G[0]
    expect(nchw[8]).toBeCloseTo(128 / 255); // B[0]
    expect(nchw[5]).toBeCloseTo(1.0); // G[1]
  });

  it('decodes [1, 22, 8400] tensor, filters confidence, runs NMS, and un-letterboxes boxes', () => {
    const anchors = 8400;
    const channels = 22; // 4 box + 18 classes
    const raw = new Float32Array(channels * anchors);
    const tf = computeLetterboxTransform(640, 480, 640); // padY = 80

    // Anchor 0: amul_butter (class 8), conf=0.88, centered at (320, 320) -> original (320, 240)
    raw[0 * anchors + 0] = 320;
    raw[1 * anchors + 0] = 320;
    raw[2 * anchors + 0] = 100;
    raw[3 * anchors + 0] = 80;
    raw[(4 + 8) * anchors + 0] = 0.88;

    // Anchor 1: overlapping amul_butter duplicate, conf=0.72 -> suppressed by NMS
    raw[0 * anchors + 1] = 324;
    raw[1 * anchors + 1] = 322;
    raw[2 * anchors + 1] = 100;
    raw[3 * anchors + 1] = 80;
    raw[(4 + 8) * anchors + 1] = 0.72;

    // Anchor 2: maggie (class 11), conf=0.38 -> retained at 0.25, filtered out at 0.50
    raw[0 * anchors + 2] = 150;
    raw[1 * anchors + 2] = 200;
    raw[2 * anchors + 2] = 60;
    raw[3 * anchors + 2] = 60;
    raw[(4 + 11) * anchors + 2] = 0.38;

    const detsReview = postprocessYoloOutput(raw, [1, 22, anchors], 640, 480, tf, 0.25, 0.45);
    expect(detsReview).toHaveLength(2);
    expect(detsReview[0].class_name).toBe('amul_butter');
    expect(detsReview[0].confidence).toBeCloseTo(0.88);
    expect(detsReview[0].box.x1).toBeCloseTo(270);
    expect(detsReview[0].box.y1).toBeCloseTo(200); // 320 - 40 - padY(80)
    expect(detsReview[0].box.x2).toBeCloseTo(370);
    expect(detsReview[0].box.y2).toBeCloseTo(280);
    expect(detsReview[1].class_name).toBe('maggie');

    const detsStrict = postprocessYoloOutput(raw, [1, 22, anchors], 640, 480, tf, 0.5, 0.45);
    expect(detsStrict).toHaveLength(1);
    expect(detsStrict[0].class_name).toBe('amul_butter');
  });

  it('keeps overlapping detections of distinct classes during NMS', () => {
    const kept = applyNms(
      [
        { class_id: 8, class_name: 'amul_butter', confidence: 0.9, box: { x1: 0, y1: 0, x2: 100, y2: 100 } },
        { class_id: 11, class_name: 'maggie', confidence: 0.8, box: { x1: 5, y1: 5, x2: 100, y2: 100 } },
      ],
      0.45
    );
    expect(kept).toHaveLength(2);
  });
});
