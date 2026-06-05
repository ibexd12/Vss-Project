import React, { useRef, useEffect, useState } from "react";
import * as faceapi from "face-api.js";
import { Camera, Shield, RefreshCw, AlertCircle, Settings } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * FaceVerification Component
 * Handles both registration (capturing a descriptor) and verification (comparing against a stored descriptor).
 */
const FaceVerification = ({ mode = "verify", storedDescriptor = null, onComplete }) => {
  const videoRef = useRef();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const loadModels = async () => {
      try {
        setLoading(true);
        const MODEL_URL = "https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights";
        
        // Add a timeout to model loading
        const loadPromise = Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);

        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error("Model loading timed out")), 15000)
        );

        await Promise.race([loadPromise, timeoutPromise]);
        
        if (isMounted) {
          setModelsLoaded(true);
          const hasDevices = await getDevices();
          if (!hasDevices) {
            setLoading(false);
            setError("No camera found. Please connect a camera and refresh.");
          }
        }
      } catch (err) {
        if (isMounted) {
          setError("Failed to load models. Check your connection.");
          setLoading(false);
          console.error(err);
        }
      }
    };
    loadModels();
    return () => { isMounted = false; };
  }, []);

  const getDevices = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
        return false;
      }
      
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = allDevices.filter(device => device.kind === "videoinput");
      setDevices(videoDevices);
      
      if (videoDevices.length > 0) {
        if (!selectedDeviceId) {
          setSelectedDeviceId(videoDevices[0].deviceId);
        }
        return true;
      }
      return false;
    } catch (err) {
      console.error("Error enumerating devices:", err);
      return false;
    }
  };

  useEffect(() => {
    if (selectedDeviceId && modelsLoaded) {
      startVideo();
    }
  }, [selectedDeviceId, modelsLoaded]);

  const startVideo = async () => {
    setLoading(true);
    setError(null);

    // 1. Clean up existing stream thoroughly
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }

    // 2. Small delay to let the hardware/driver release
    await new Promise(resolve => setTimeout(resolve, 200));

    // 3. Try to get the new stream
    const constraints = {
      video: selectedDeviceId 
        ? { deviceId: { exact: selectedDeviceId } } 
        : { facingMode: "user" }
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        
        // Listen for both onLoadedMetadata and onPlay with a timeout
        return new Promise((resolve) => {
          const timeoutId = setTimeout(() => {
            console.warn("Camera ready timeout - forcing start");
            setLoading(false);
            resolve();
          }, 5000);

          const handleVideoReady = async () => {
            clearTimeout(timeoutId);
            try {
              if (videoRef.current) {
                await videoRef.current.play();
              }
              setLoading(false);
              resolve();
            } catch (playErr) {
              console.error("Play error:", playErr);
              setLoading(false);
              resolve();
            }
          };

          if (videoRef.current) {
            videoRef.current.onloadedmetadata = handleVideoReady;
            // Fallback if metadata already loaded
            if (videoRef.current.readyState >= 2) {
              handleVideoReady();
            }
          } else {
            clearTimeout(timeoutId);
            setLoading(false);
            resolve();
          }
        });
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error("Primary Camera Error:", err);
      
      // Fallback: If 'exact' failed (common with some virtual drivers), try 'ideal'
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { ideal: selectedDeviceId } }
        });
        if (videoRef.current) {
          videoRef.current.srcObject = fallbackStream;
          await videoRef.current.play();
          setLoading(false);
        } else {
          setLoading(false);
        }
      } catch (fallbackErr) {
        setError("Could not switch to selected camera. Ensure it's not in use by another app.");
        console.error("Fallback Camera Error:", fallbackErr);
        setLoading(false);
      }
    }
  };

  const handleCapture = async () => {
    if (!videoRef.current || isCapturing) return;

    try {
      setIsCapturing(true);
      const detections = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions({ inputSize: 128, scoreThreshold: 0.3 }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detections) {
        setError("No face detected. Please ensure good lighting.");
        setIsCapturing(false);
        return;
      }

      setError(null);

      if (mode === "register") {
        onComplete(Array.from(detections.descriptor));
      } else if (mode === "verify" && storedDescriptor) {
        const faceMatcher = new faceapi.FaceMatcher(
          new faceapi.LabeledFaceDescriptors("user", [new Float32Array(storedDescriptor)]),
          0.6
        );
        const match = faceMatcher.findBestMatch(detections.descriptor);
        
        if (match.label !== "unknown") {
          onComplete(true);
        } else {
          setError("Face verification failed. Try again.");
        }
      }
    } catch (err) {
      console.error("Face detection error:", err);
      setError("An error occurred. Please try again.");
    } finally {
      setIsCapturing(false);
    }
  };

  return (
    <div className="flex flex-col items-center space-y-6">
      <div className="relative rounded-2xl overflow-hidden bg-slate-900 w-full max-w-sm aspect-[4/3] shadow-2xl border border-white/10 group">
        {loading && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/90 backdrop-blur-sm">
            <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mb-4" />
            <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Initializing AI</span>
          </div>
        )}
        
        <video
          key={selectedDeviceId}
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-cover"
        />

        {!loading && !error && (
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute inset-x-0 h-[2px] bg-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.5)] animate-scan" />
            <div className="absolute inset-0 border-[20px] border-slate-900/20" />
            <div className="absolute top-4 left-4 p-2 bg-slate-950/60 rounded-lg backdrop-blur-md">
              <Camera className="w-4 h-4 text-white" />
            </div>
          </div>
        )}

        {/* Camera Selector & Refresh */}
        {!loading && (
          <div className="absolute top-4 right-4 flex gap-2 z-30">
            <button 
              onClick={() => startVideo()}
              className="p-2 bg-slate-950/60 rounded-lg backdrop-blur-md text-white hover:bg-slate-900/80 transition-colors"
              title="Refresh Camera"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            {devices.length > 1 && (
              <button 
                onClick={() => setShowSettings(!showSettings)}
                className="p-2 bg-slate-950/60 rounded-lg backdrop-blur-md text-white hover:bg-slate-900/80 transition-colors"
                title="Camera Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        <AnimatePresence>
          {showSettings && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute top-14 right-4 left-4 z-40 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-xl p-4 shadow-2xl"
            >
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-2">Switch Camera</label>
              <select 
                value={selectedDeviceId}
                onChange={(e) => {
                  setSelectedDeviceId(e.target.value);
                  setShowSettings(false);
                  setLoading(true);
                }}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                {devices.map((device, index) => (
                  <option key={device.deviceId} value={device.deviceId} className="bg-slate-900">
                    {device.label || `Camera ${index + 1}`}
                  </option>
                ))}
              </select>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-red-500/10 backdrop-blur-md p-6 text-center"
          >
            <AlertCircle className="w-10 h-10 text-red-500 mb-4" />
            <p className="text-white font-bold text-sm mb-4">{error}</p>
            <button 
              onClick={() => { setError(null); startVideo(); }}
              className="px-4 py-2 bg-white text-slate-950 rounded-lg text-xs font-black uppercase"
            >
              Retry
            </button>
          </motion.div>
        )}
      </div>
      
      <div className="w-full space-y-4">
        <button
          onClick={handleCapture}
          disabled={loading || !modelsLoaded || isCapturing}
          className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50 flex items-center justify-center gap-3"
        >
          {isCapturing ? (
            <RefreshCw className="w-5 h-5 animate-spin" />
          ) : (
            <>
              <Shield className="w-5 h-5" />
              {mode === "register" ? "Confirm Identity" : "Authorize Login"}
            </>
          )}
        </button>
        
        <p className="text-[10px] text-slate-500 text-center font-bold uppercase tracking-wider">
          {mode === "register" 
            ? "We store a biometric hash for encrypted secure authentication." 
            : "Keep your face centered and well-lit."}
        </p>
      </div>
    </div>
  );
};

export default FaceVerification;
