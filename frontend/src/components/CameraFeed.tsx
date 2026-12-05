import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { cartApi } from '../api/cart';
import { productsApi } from '../api/products';
import { DetectionItem, Product } from '../types';
import {
  LoadedYoloSession,
  OnnxExecutionProvider,
  createYoloSession,
  runBrowserYoloDetection,
} from '../vision/yoloOnnx';
import { Camera, CameraOff, Video, AlertCircle, RefreshCw, HelpCircle } from 'lucide-react';

const rawRunner = ((import.meta as any).env?.VITE_DETECTOR_RUNNER || 'backend').trim().toLowerCase();
const DETECTOR_RUNNER: 'browser' | 'backend' = rawRunner === 'browser' ? 'browser' : 'backend';
const ONNX_MODEL_URL =
  ((import.meta as any).env?.VITE_ONNX_MODEL_URL || '/models/VisionCart_18SKU_V2_best.onnx').trim();
const parsedConf = parseFloat((import.meta as any).env?.VITE_CONFIDENCE_THRESHOLD || '');
const BROWSER_CONF_THRESHOLD =
  Number.isFinite(parsedConf) && parsedConf >= 0.05 && parsedConf <= 0.95 ? parsedConf : 0.25;

interface CameraFeedProps {
  onDetections: (detections: DetectionItem[]) => void;
  onFrameCaptured?: (frameDataUrl: string, width: number, height: number) => void;
  isProcessingCart: boolean;
}

export const CameraFeed: React.FC<CameraFeedProps> = ({
  onDetections,
  onFrameCaptured,
  isProcessingCart,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detectorError, setDetectorError] = useState<string | null>(null);
  const [detectorMode, setDetectorMode] = useState<string>(
    DETECTOR_RUNNER === 'browser' ? 'browser' : 'real'
  );
  const [browserModelStatus, setBrowserModelStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    DETECTOR_RUNNER === 'browser' ? 'loading' : 'idle'
  );
  const [browserProvider, setBrowserProvider] = useState<OnnxExecutionProvider | null>(null);
  const [isMockStreaming, setIsMockStreaming] = useState(false);
  const [lastInferenceTime, setLastInferenceTime] = useState<number | null>(null);
  const [detectionCount, setDetectionCount] = useState<number>(0);
  const streamRef = useRef<MediaStream | null>(null);
  const isInferringRef = useRef<boolean>(false);
  const onnxSessionRef = useRef<LoadedYoloSession | null>(null);
  const catalogByClassRef = useRef<Map<string, Product>>(new Map());

  // Initialize either browser ONNX model or backend /health check depending on VITE_DETECTOR_RUNNER
  useEffect(() => {
    let active = true;

    if (DETECTOR_RUNNER === 'browser') {
      setBrowserModelStatus('loading');
      productsApi
        .list()
        .then((prods) => {
          if (!active) return;
          const map = new Map<string, Product>();
          for (const p of prods) {
            if (p.is_active && p.detector_class) {
              map.set(p.detector_class.trim().toLowerCase(), p);
            }
          }
          catalogByClassRef.current = map;
        })
        .catch((err) => {
          console.warn('Failed to preload product catalog for browser overlay:', err);
        });

      createYoloSession(ONNX_MODEL_URL, true)
        .then((loaded) => {
          if (!active) return;
          onnxSessionRef.current = loaded;
          setBrowserProvider(loaded.provider);
          setBrowserModelStatus('ready');
          setDetectorMode(`browser-${loaded.provider}`);
          setDetectorError(null);
        })
        .catch((err: any) => {
          if (!active) return;
          setBrowserModelStatus('error');
          setDetectorError(err?.message || 'Failed to load browser ONNX YOLO model.');
        });

      return () => {
        active = false;
      };
    }

    api.get('/health')
      .then((res) => {
        if (!active) return;
        const mode = res.data?.detector || res.data?.detector_mode;
        if (mode) setDetectorMode(mode);
      })
      .catch((err) => {
        console.warn('Failed to fetch detector health:', err);
      });

    return () => {
      active = false;
    };
  }, []);

  // Clear detections and overlay immediately
  const clearOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    setDetectionCount(0);
    setLastInferenceTime(null);
    onDetections([]);
  }, [onDetections]);

  // Stop camera media stream and clear overlay immediately
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    clearOverlay();
  }, [clearOverlay]);

  // Start live webcam with granular error handling
  const startCamera = async () => {
    setCameraError(null);
    setDetectorError(null);
    clearOverlay();
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Webcam API is not supported in this browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setIsCameraActive(true);
      setIsMockStreaming(false);
    } catch (err: any) {
      console.warn('Camera access failed:', err);
      let errorMsg = 'Could not access webcam. You can use Simulation mode.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        errorMsg = 'Camera permission was denied. Please allow camera access in your browser or click Simulate Feed.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        errorMsg = 'No camera hardware found on this computer. Click Simulate Feed below to test live recognition.';
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        errorMsg = 'Camera is already in use by another program. Close other apps or use Simulate Feed.';
      } else if (err.message) {
        errorMsg = err.message;
      }
      setCameraError(errorMsg);
      setIsCameraActive(false);
      clearOverlay();
    }
  };

  // Draw bounding boxes on the overlay canvas scaled to actual displayed video size
  const drawDetections = (
    detections: DetectionItem[],
    frameWidth: number,
    frameHeight: number
  ) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Dynamically match internal resolution to client display size
    const displayWidth = canvas.clientWidth || 640;
    const displayHeight = canvas.clientHeight || 480;
    if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
      canvas.width = displayWidth;
      canvas.height = displayHeight;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scaleX = canvas.width / (frameWidth || 640);
    const scaleY = canvas.height / (frameHeight || 480);

    detections.forEach((det) => {
      const x1 = det.box.x1 * scaleX;
      const y1 = det.box.y1 * scaleY;
      const x2 = det.box.x2 * scaleX;
      const y2 = det.box.y2 * scaleY;
      const boxWidth = x2 - x1;
      const boxHeight = y2 - y1;

      // Draw box boundary
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#10B981'; // Emerald
      ctx.fillStyle = 'rgba(16, 185, 129, 0.15)';
      ctx.strokeRect(x1, y1, boxWidth, boxHeight);
      ctx.fillRect(x1, y1, boxWidth, boxHeight);

      // Label background & text
      const labelText = `${det.product_name || det.class_name} (${Math.round(det.confidence * 100)}%)`;
      ctx.font = 'bold 12px Inter, system-ui, sans-serif';
      const textMetrics = ctx.measureText(labelText);
      const textHeight = 16;
      const textWidth = textMetrics.width;

      ctx.fillStyle = '#10B981';
      ctx.fillRect(x1, Math.max(0, y1 - textHeight - 4), textWidth + 8, textHeight + 4);

      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(labelText, x1 + 4, Math.max(textHeight, y1 - 4));

      // Price badge
      if (det.price_paise) {
        const priceText = `₹${(det.price_paise / 100).toFixed(2)}`;
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(x1, y2 - 20, 60, 20);
        ctx.fillStyle = '#38BDF8';
        ctx.font = 'bold 11px Inter, sans-serif';
        ctx.fillText(priceText, x1 + 4, y2 - 6);
      }
    });
  };

  // Capture frame and send to backend
  const captureAndDetect = useCallback(async () => {
    if (isInferringRef.current || isProcessingCart) return;

    let base64Image = '';
    let inputWidth = 640;
    let inputHeight = 480;

    if (isCameraActive && videoRef.current && videoRef.current.readyState === 4) {
      const canvas = canvasRef.current || document.createElement('canvas');
      inputWidth = videoRef.current.videoWidth || 640;
      inputHeight = videoRef.current.videoHeight || 480;
      canvas.width = inputWidth;
      canvas.height = inputHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      base64Image = canvas.toDataURL('image/jpeg', 0.8);
    } else if (isMockStreaming && !isCameraActive) {
      // Generate synthetic frame ONLY when real camera is off
      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = inputWidth;
      canvas.height = inputHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Dark background
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, inputWidth, inputHeight);

      // Draw grid
      ctx.strokeStyle = '#1e293b';
      for (let i = 0; i < inputWidth; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, inputHeight);
        ctx.stroke();
      }
      for (let i = 0; i < inputHeight; i += 40) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(inputWidth, i);
        ctx.stroke();
      }

      // Draw placeholder items
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(200, 240, 45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('Banana', 178, 245);

      ctx.fillStyle = '#0284c7';
      ctx.fillRect(380, 180, 60, 120);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('Bottle', 393, 245);

      base64Image = canvas.toDataURL('image/jpeg', 0.8);
    } else {
      return;
    }

    try {
      isInferringRef.current = true;

      if (DETECTOR_RUNNER === 'browser') {
        if (!onnxSessionRef.current) {
          return;
        }
        const sourceEl: HTMLVideoElement | HTMLCanvasElement | null =
          isCameraActive && videoRef.current
            ? videoRef.current
            : canvasRef.current;
        if (!sourceEl) return;

        const browserRes = await runBrowserYoloDetection(
          onnxSessionRef.current,
          sourceEl,
          BROWSER_CONF_THRESHOLD,
          0.45,
          catalogByClassRef.current
        );

        // If user stopped feed while request was in-flight, discard results
        if (!isCameraActive && !isMockStreaming) {
          clearOverlay();
          return;
        }

        setDetectorError(null);
        setLastInferenceTime(browserRes.inferenceTimeMs);
        setDetectionCount(browserRes.detections.length);
        drawDetections(browserRes.detections, browserRes.frameWidth, browserRes.frameHeight);
        onFrameCaptured?.(base64Image, browserRes.frameWidth, browserRes.frameHeight);
        onDetections(browserRes.detections);
        return;
      }

      const startTime = performance.now();
      const res = await cartApi.detectBase64(base64Image);
      const elapsed = Math.round(performance.now() - startTime);

      // If user stopped feed while request was in-flight, discard results
      if (!isCameraActive && !isMockStreaming) {
        clearOverlay();
        return;
      }

      setDetectorError(null);
      const activeMode = res.detector_mode;
      if (activeMode) {
        setDetectorMode(activeMode);
      }
      setLastInferenceTime(elapsed);
      setDetectionCount(res.count ?? res.detections?.length ?? 0);
      drawDetections(res.detections, inputWidth, inputHeight);
      onFrameCaptured?.(base64Image, inputWidth, inputHeight);
      onDetections(res.detections);
    } catch (err: any) {
      console.error('Detection request failed:', err);
      const errMsg = err.response?.data?.detail || err.message || 'Detector communication error';
      setDetectorError(errMsg);
      clearOverlay();
    } finally {
      isInferringRef.current = false;
    }
  }, [isCameraActive, isMockStreaming, isProcessingCart, onDetections, clearOverlay]);

  // Periodic frame loop (~3.3 FPS = 300ms)
  useEffect(() => {
    if (!isCameraActive && !isMockStreaming) return;
    const interval = setInterval(() => {
      captureAndDetect();
    }, 300);
    return () => clearInterval(interval);
  }, [isCameraActive, isMockStreaming, captureAndDetect]);

  // Clean up media streams and clear canvas on unmount
  useEffect(() => {
    return () => {
      stopCamera();
      clearOverlay();
    };
  }, [stopCamera, clearOverlay]);

  return (
    <div className="rv-glass rv-top-glow-line rounded-[14px] overflow-hidden flex flex-col h-full">
      {/* Feed Header */}
      <div className="px-4 py-3 bg-black/40 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center space-x-2">
          <div className="relative flex h-3 w-3">
            {(isCameraActive || isMockStreaming) && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#45b558] opacity-75"></span>
            )}
            <span
              className={`relative inline-flex rounded-full h-3 w-3 ${
                isCameraActive || isMockStreaming ? 'bg-[#45b558]' : 'bg-[#b8b5c0]/50'
              }`}
            ></span>
          </div>
          <span className="font-semibold text-sm text-[#f7f7f8]">Live AI Vision Scanner</span>

          {/* Active Detector Mode / Error Badge */}
          {detectorError ? (
            <span className="text-[10px] font-bold text-white bg-[#f03b2a] px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse flex items-center space-x-1">
              <span>DETECTOR ERROR</span>
            </span>
          ) : DETECTOR_RUNNER === 'browser' ? (
            browserModelStatus === 'ready' && browserProvider ? (
              <span className="text-[10px] font-bold text-emerald-950 bg-emerald-400 px-2 py-0.5 rounded-full uppercase tracking-wider">
                BROWSER • {browserProvider.toUpperCase()}
              </span>
            ) : (
              <span className="text-[10px] font-bold text-sky-950 bg-sky-300 px-2 py-0.5 rounded-full uppercase tracking-wider">
                LOADING ONNX...
              </span>
            )
          ) : isMockStreaming || detectorMode === 'mock' ? (
            <span className="text-[10px] font-bold text-[#f7f7f8] bg-[#9312ff]/30 border border-[#9312ff]/50 px-2 py-0.5 rounded-full uppercase tracking-wider">
              MOCK
            </span>
          ) : (
            <span className="text-[10px] font-bold text-[#45b558] bg-[#45b558]/15 border border-[#45b558]/40 px-2 py-0.5 rounded-full uppercase tracking-wider">
              REAL
            </span>
          )}

          {lastInferenceTime !== null && (
            <span className="text-[11px] font-mono text-[#b8b5c0] bg-white/[0.04] px-2 py-0.5 rounded-full border border-white/10">
              {lastInferenceTime}ms | {detectionCount} items
            </span>
          )}
        </div>

        {/* Camera Controls */}
        <div className="flex items-center space-x-2">
          <Link
            to="/guide#guide-2"
            className="text-[#b8b5c0] hover:text-[#c77dff] p-1.5 rounded-full hover:bg-white/[0.06] transition-colors"
            title="Camera Scanning Guide"
          >
            <HelpCircle className="w-4 h-4" />
          </Link>

          {isCameraActive ? (
            <button
              onClick={stopCamera}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#f03b2a]/15 hover:bg-[#f03b2a]/25 text-[#f03b2a] border border-[#f03b2a]/40 flex items-center space-x-1.5 transition-colors"
            >
              <CameraOff className="w-3.5 h-3.5" />
              <span>Stop Camera</span>
            </button>
          ) : (
            <button
              onClick={startCamera}
              className="rv-btn-primary px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center space-x-1.5"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Start Camera</span>
            </button>
          )}

          <button
            onClick={() => {
              if (isCameraActive) stopCamera();
              clearOverlay();
              setIsMockStreaming(!isMockStreaming);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors flex items-center space-x-1.5 ${
              isMockStreaming
                ? 'bg-[#9312ff]/25 text-[#d8b4fe] border-[#9312ff]/50'
                : 'bg-white/[0.04] hover:bg-white/[0.08] text-[#b8b5c0] hover:text-[#f7f7f8] border-white/10'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>{isMockStreaming ? 'Stop Simulation' : 'Simulate Feed'}</span>
          </button>
        </div>
      </div>

      {/* Video Viewport with Overlay */}
      <div className="relative flex-1 min-h-[260px] w-full bg-black flex items-center justify-center overflow-hidden">
        <div className="relative w-full aspect-[4/3] lg:w-auto lg:h-full lg:max-w-full max-h-full flex items-center justify-center">
          {/* HTML5 Video element */}
          <video
            ref={videoRef}
            playsInline
            muted
            className={`absolute inset-0 w-full h-full object-cover ${
              isCameraActive ? 'block' : 'hidden'
            }`}
          />

          {/* Hidden processing canvas */}
          <canvas ref={canvasRef} className="hidden" />

          {/* Transparent Bounding Box Overlay Canvas */}
          <canvas
            ref={overlayCanvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none z-10"
          />

          {/* Offline / Idle State */}
          {!isCameraActive && !isMockStreaming && (
            <div className="text-center p-6 max-w-sm z-0">
              <div className="w-14 h-14 rounded-2xl bg-[#9312ff]/15 text-[#c77dff] flex items-center justify-center mx-auto mb-3 border border-[#9312ff]/35 shadow-inner">
                <Camera className="w-7 h-7" />
              </div>
              <h3 className="text-base font-semibold text-[#f7f7f8] mb-1">Camera Feed Inactive</h3>
              <p className="text-xs text-[#b8b5c0] mb-4 leading-relaxed">
                Start the camera or toggle simulation mode to recognize products placed in front of the scanner.
              </p>
              <div className="flex justify-center gap-2.5">
                <button
                  onClick={startCamera}
                  className="rv-btn-primary px-4 py-2 rounded-full text-xs font-medium"
                >
                  Turn On Camera
                </button>
                <button
                  onClick={() => {
                    clearOverlay();
                    setIsMockStreaming(true);
                  }}
                  className="rv-btn-secondary px-4 py-2 rounded-full text-xs font-medium"
                >
                  Simulate Demo
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Simulation Mode Indicator */}
        {isMockStreaming && (
          <div className="absolute top-3 left-3 z-20 bg-amber-500/90 text-slate-950 text-[11px] font-bold px-2.5 py-1 rounded-md shadow-md uppercase tracking-wider flex items-center space-x-1">
            <RefreshCw className="w-3 h-3 animate-spin" />
            <span>AI Simulation Mode (MOCK)</span>
          </div>
        )}

        {/* Detector Error Notification */}
        {detectorError && (
          <div className="absolute top-3 inset-x-3 z-30 bg-rose-950/95 border border-rose-700 text-rose-200 text-xs p-3 rounded-xl flex items-start space-x-2.5 shadow-2xl backdrop-blur-md">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-rose-100 flex items-center space-x-2">
                <span>DETECTOR ERROR</span>
              </p>
              <p className="text-rose-200 text-[11px] mt-0.5 leading-relaxed font-mono">{detectorError}</p>
            </div>
          </div>
        )}

        {/* Camera Hardware/Permission Notification */}
        {cameraError && (
          <div className="absolute bottom-3 inset-x-3 z-20 bg-rose-950/95 border border-rose-800 text-rose-200 text-xs p-3 rounded-xl flex items-start space-x-2.5 shadow-xl backdrop-blur-md">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-white">Camera Notice</p>
              <p className="text-rose-200 text-[11px] mt-0.5 leading-relaxed">{cameraError}</p>
              <div className="mt-2 flex items-center space-x-3">
                <button
                  onClick={() => {
                    setCameraError(null);
                    clearOverlay();
                    setIsMockStreaming(true);
                  }}
                  className="px-2.5 py-1 rounded bg-rose-900/60 hover:bg-rose-900 text-[11px] text-white font-medium transition-colors"
                >
                  Switch to Simulate Feed
                </button>
                <Link
                  to="/guide#guide-3"
                  className="text-[11px] text-rose-300 hover:text-white underline"
                >
                  Troubleshooting Guide →
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Helper footer */}
      <div className="px-4 py-2.5 bg-black/50 text-[#b8b5c0] text-[11px] border-t border-white/[0.07] flex items-center justify-between shrink-0">
        <span>Framerate: ~3 FPS with temporal smoothing</span>
        <span className="font-mono text-[#45b558]">
          {detectorError ? (
            <span className="text-[#f03b2a]">Detector Error</span>
          ) : DETECTOR_RUNNER === 'browser' ? (
            browserModelStatus === 'ready' && browserProvider ? (
              `YOLO11 V2 Browser (${browserProvider.toUpperCase()})`
            ) : (
              <span className="text-[#c77dff]">Loading Browser ONNX Model...</span>
            )
          ) : isMockStreaming || detectorMode === 'mock' ? (
            <span className="text-[#c77dff]">Mock / Synthetic Stream</span>
          ) : (
            'YOLO11 V2 Real-time Inference'
          )}
        </span>
      </div>
    </div>
  );
};
