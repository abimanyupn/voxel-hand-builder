import { useEffect, useRef, useState, useCallback } from "react";
import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

const PINCH_THRESHOLD = 0.06;

// index landmark MediaPipe: tip & pip per jari (selain jempol)
const FINGERS = [
  { tip: 8, pip: 6 },   // telunjuk
  { tip: 12, pip: 10 }, // tengah
  { tip: 16, pip: 14 }, // manis
  { tip: 20, pip: 18 }, // kelingking
];

function isFist(landmarks) {
  // fist = semua 4 jari (selain jempol) menekuk, tip.y > pip.y (lebih rendah di layar)
  return FINGERS.every(({ tip, pip }) => landmarks[tip].y > landmarks[pip].y);
}

function isOpenPalm(landmarks) {
  // open palm = semua 4 jari lurus, tip.y < pip.y
  return FINGERS.every(({ tip, pip }) => landmarks[tip].y < landmarks[pip].y);
}

export function useHandTracking() {
  const videoRef = useRef(null);
  const landmarkerRef = useRef(null);
  const rafRef = useRef(null);
  const wasPinchingRef = useRef(false);
  const wasFistRef = useRef(false);
  const wasOpenPalmRef = useRef(false);

  const [pinchPoint, setPinchPoint] = useState(null);
  const [isPinching, setIsPinching] = useState(false);
  const [pinchEvent, setPinchEvent] = useState(null);
  const [fistEvent, setFistEvent] = useState(null); // trigger hapus 1 voxel
  const [clearEvent, setClearEvent] = useState(null); // trigger hapus semua
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream;

    async function init() {
      const filesetResolver = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
      );

      landmarkerRef.current = await HandLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numHands: 1,
      });

      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;

        await new Promise((resolve) => {
          videoRef.current.onloadeddata = () => resolve();
        });

        await videoRef.current.play();
        setReady(true);
        loop();
      }
    }

    function loop() {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;

      if (!video || !landmarker || video.readyState < 2 || video.videoWidth === 0) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      const now = performance.now();
      const result = landmarker.detectForVideo(video, now);

      if (result.landmarks && result.landmarks.length > 0) {
        const lm = result.landmarks[0];
        const thumbTip = lm[4];
        const indexTip = lm[8];

        const dx = thumbTip.x - indexTip.x;
        const dy = thumbTip.y - indexTip.y;
        const dz = thumbTip.z - indexTip.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const pinching = dist < PINCH_THRESHOLD;

        const midX = 1 - (thumbTip.x + indexTip.x) / 2;
        const midY = (thumbTip.y + indexTip.y) / 2;
        const midZ = (thumbTip.z + indexTip.z) / 2;

        setPinchPoint({ x: midX, y: midY, z: midZ });
        setIsPinching(pinching);

        if (pinching && !wasPinchingRef.current) {
          setPinchEvent({ x: midX, y: midY, z: midZ, t: now });
        }
        wasPinchingRef.current = pinching;

        // deteksi fist -> hapus voxel terdekat (sekali per transisi)
        const fist = isFist(lm);
        if (fist && !wasFistRef.current) {
          setFistEvent({ x: midX, y: midY, z: midZ, t: now });
        }
        wasFistRef.current = fist;

        // deteksi open palm ditahan -> nanti di-debounce di App buat clear all
        const openPalm = isOpenPalm(lm);
        if (openPalm && !wasOpenPalmRef.current) {
          setClearEvent({ t: now });
        }
        wasOpenPalmRef.current = openPalm;
      } else {
        setIsPinching(false);
        wasPinchingRef.current = false;
        wasFistRef.current = false;
        wasOpenPalmRef.current = false;
      }

      rafRef.current = requestAnimationFrame(loop);
    }

    init();

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      landmarkerRef.current?.close();
    };
  }, []);

  return {
    videoRef,
    pinchPoint,
    isPinching,
    pinchEvent,
    fistEvent,
    clearEvent,
    ready,
  };
}