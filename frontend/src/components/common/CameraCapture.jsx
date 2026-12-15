import { useRef, useState, useEffect, useCallback } from 'react';
import { Camera, VideoOff, RefreshCw } from 'lucide-react';
import Button from './Button';

export default function CameraCapture({ onCapture, disabled = false }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [facingMode, setFacingMode] = useState('environment');
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async (mode = facingMode) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera API is not supported in this browser or requires HTTPS.');
      return;
    }
    setStarting(true);
    setError(null);
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      setError(err?.message || 'Unable to access camera. Please allow camera permission.');
    } finally {
      setStarting(false);
    }
  }, [facingMode, stopStream]);

  useEffect(() => {
    if (isOpen) {
      startCamera(facingMode);
    } else {
      stopStream();
    }
    return () => stopStream();
  }, [isOpen, facingMode, startCamera, stopStream]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
      onCapture?.([file]);
      setIsOpen(false);
    }, 'image/jpeg', 0.92);
  };

  if (!isOpen) {
    return (
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => setIsOpen(true)}
          disabled={disabled}
          leftIcon={<Camera className="w-4 h-4" />}
        >
          Capture with Camera
        </Button>
        <span className="text-xs text-secondary-500">Take a real-time photo using webcam or phone camera</span>
      </div>
    );
  }

  return (
    <div className="border border-secondary-200 rounded-lg p-4 bg-secondary-50 space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-secondary-900 flex items-center gap-2">
          <Camera className="w-4 h-4 text-primary-600" />
          Live Camera Capture
        </h4>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Flip Camera
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsOpen(false)}
            leftIcon={<VideoOff className="w-3.5 h-3.5" />}
          >
            Close
          </Button>
        </div>
      </div>

      {error ? (
        <div className="p-4 bg-danger-50 border border-danger-200 rounded-lg text-sm text-danger-700">
          {error}
        </div>
      ) : (
        <div className="relative rounded-lg overflow-hidden bg-black flex items-center justify-center max-h-80">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full max-h-80 object-contain"
          />
          {starting && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white text-sm">
              Starting camera...
            </div>
          )}
        </div>
      )}

      <div className="flex justify-end">
        <Button
          type="button"
          onClick={handleCapture}
          disabled={disabled || starting || !!error}
          leftIcon={<Camera className="w-4 h-4" />}
        >
          Take Photo &amp; Upload
        </Button>
      </div>
    </div>
  );
}
