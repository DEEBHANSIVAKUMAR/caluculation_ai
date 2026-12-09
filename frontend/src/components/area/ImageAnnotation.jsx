import { useRef, useEffect, useState, useCallback } from 'react';
import { fabric } from 'fabric';
import clsx from 'clsx';
import { getImageUrl } from '../../services/api';

export default function ImageAnnotation({
  imageUrl,
  mode = 'view',
  boundaries = [],
  onMeasurement,
  scale = 1,
}) {
  const canvasRef = useRef(null);
  const canvasContainerRef = useRef(null);
  const [canvas, setCanvas] = useState(null);
  const [imageElement, setImageElement] = useState(null);
  const [calibrationPoints, setCalibrationPoints] = useState([]);
  const [fabricImage, setFabricImage] = useState(null);

  useEffect(() => {
    if (!canvasContainerRef.current || !imageUrl) return;

    const initCanvas = async () => {
      const container = canvasContainerRef.current;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = getImageUrl(imageUrl);

      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const containerWidth = container.clientWidth;
      const containerHeight = container.clientHeight;
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const containerAspect = containerWidth / containerHeight;

      let displayWidth, displayHeight;
      if (imgAspect > containerAspect) {
        displayWidth = containerWidth;
        displayHeight = containerWidth / imgAspect;
      } else {
        displayHeight = containerHeight;
        displayWidth = containerHeight * imgAspect;
      }

      const fabricCanvas = new fabric.Canvas(canvasRef.current, {
        width: displayWidth,
        height: displayHeight,
        backgroundColor: '#f1f5f9',
        selection: false,
        hoverCursor: mode === 'calibrate' ? 'crosshair' : 'default',
      });

      const fabricImg = new fabric.Image(img, {
        left: 0,
        top: 0,
        selectable: false,
        evented: false,
        scaleX: displayWidth / img.naturalWidth,
        scaleY: displayHeight / img.naturalHeight,
      });

      fabricCanvas.add(fabricImg);
      fabricCanvas.renderAll();

      setCanvas(fabricCanvas);
      setFabricImage(fabricImg);
      setImageElement(img);
    };

    initCanvas();

    return () => {
      if (canvas) {
        canvas.dispose();
      }
    };
  }, [imageUrl, mode]);

  useEffect(() => {
    if (!canvas || !fabricImage || !imageElement) return;

    canvas.clear();
    canvas.add(fabricImage);

    boundaries.forEach((boundary, index) => {
      if (boundary.length < 3) return;

      const points = boundary.flatMap(v => [v.x * fabricImage.scaleX, v.y * fabricImage.scaleY]);
      const polygon = new fabric.Polygon(points, {
        fill: 'rgba(14, 165, 233, 0.15)',
        stroke: '#0ea5e9',
        strokeWidth: 2 / fabricImage.scaleX,
        selectable: false,
        evented: false,
        objectCaching: false,
      });
      canvas.add(polygon);

      boundary.forEach((vertex, i) => {
        const circle = new fabric.Circle({
          left: vertex.x * fabricImage.scaleX,
          top: vertex.y * fabricImage.scaleY,
          radius: 4 / fabricImage.scaleX,
          fill: '#0ea5e9',
          stroke: '#fff',
          strokeWidth: 1.5 / fabricImage.scaleX,
          selectable: false,
          evented: false,
          originX: 'center',
          originY: 'center',
        });
        canvas.add(circle);

        const text = new fabric.Text(`${i + 1}`, {
          left: vertex.x * fabricImage.scaleX,
          top: vertex.y * fabricImage.scaleY - 12 / fabricImage.scaleY,
          fontSize: 10 / fabricImage.scaleY,
          fill: '#0ea5e9',
          fontFamily: 'JetBrains Mono',
          selectable: false,
          evented: false,
          originX: 'center',
        });
        canvas.add(text);
      });
    });

    calibrationPoints.forEach((point, index) => {
      const circle = new fabric.Circle({
        left: point.x,
        top: point.y,
        radius: 8 / fabricImage.scaleX,
        fill: index === 0 ? '#22c55e' : '#ef4444',
        stroke: '#fff',
        strokeWidth: 2 / fabricImage.scaleX,
        selectable: false,
        evented: false,
        originX: 'center',
        originY: 'center',
      });
      canvas.add(circle);

      if (calibrationPoints.length === 2) {
        const line = new fabric.Line(
          [calibrationPoints[0].x, calibrationPoints[0].y, calibrationPoints[1].x, calibrationPoints[1].y],
          {
            stroke: '#22c55e',
            strokeWidth: 2 / fabricImage.scaleX,
            strokeDashArray: [5 / fabricImage.scaleX, 5 / fabricImage.scaleX],
            selectable: false,
            evented: false,
          }
        );
        canvas.add(line);

        const midX = (calibrationPoints[0].x + calibrationPoints[1].x) / 2;
        const midY = (calibrationPoints[0].y + calibrationPoints[1].y) / 2;
        const distance = Math.sqrt(
          Math.pow(calibrationPoints[1].x - calibrationPoints[0].x, 2) +
          Math.pow(calibrationPoints[1].y - calibrationPoints[0].y, 2)
        );

        const text = new fabric.Text(`${distance.toFixed(1)} px`, {
          left: midX,
          top: midY - 15 / fabricImage.scaleY,
          fontSize: 12 / fabricImage.scaleY,
          fill: '#22c55e',
          fontFamily: 'JetBrains Mono',
          fontWeight: 'bold',
          selectable: false,
          evented: false,
          originX: 'center',
          backgroundColor: 'rgba(255,255,255,0.9)',
          padding: 4,
          borderRadius: 4,
        });
        canvas.add(text);
      }
    });

    canvas.renderAll();
  }, [canvas, fabricImage, boundaries, calibrationPoints, imageElement]);

  const handleMouseDown = useCallback((opt) => {
    if (mode !== 'calibrate' || !canvas || !fabricImage) return;

    const pointer = canvas.getPointer(opt.e);
    const newPoint = { x: pointer.x, y: pointer.y };

    setCalibrationPoints(prev => {
      const updated = prev.length >= 2 ? [newPoint] : [...prev, newPoint];
      if (updated.length === 2 && onMeasurement) {
        const distance = Math.sqrt(
          Math.pow(updated[1].x - updated[0].x, 2) +
          Math.pow(updated[1].y - updated[0].y, 2)
        );
        onMeasurement(Math.round(distance / fabricImage.scaleX));
      }
      return updated;
    });
  }, [mode, canvas, fabricImage, onMeasurement]);

  useEffect(() => {
    if (!canvas) return;

    if (mode === 'calibrate') {
      canvas.on('mouse:down', handleMouseDown);
    } else {
      canvas.off('mouse:down', handleMouseDown);
    }

    return () => {
      canvas.off('mouse:down', handleMouseDown);
    };
  }, [canvas, mode, handleMouseDown]);

  return (
    <div
      ref={canvasContainerRef}
      className={clsx('relative rounded-lg bg-secondary-100 overflow-hidden', mode === 'calibrate' ? 'ring-2 ring-primary-500' : '')}
      style={{ minHeight: '300px' }}
    >
      <canvas ref={canvasRef} className="block" />

      {mode === 'calibrate' && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-sm rounded-lg px-4 py-2 shadow-lg border border-secondary-200 text-center">
          <p className="text-sm font-medium text-secondary-900">
            {calibrationPoints.length === 0
              ? 'Click to set first calibration point'
              : calibrationPoints.length === 1
              ? 'Click to set second calibration point'
              : 'Two points set - measurement complete'}
          </p>
        </div>
      )}

      {boundaries.length > 0 && mode === 'view' && (
        <div className="absolute bottom-4 right-4 bg-white/95 backdrop-blur-sm rounded-lg px-3 py-1.5 shadow-lg border border-secondary-200">
          <span className="text-xs font-medium text-secondary-700">
            {boundaries.length} boundary{boundaries.length > 1 ? 's' : ''} detected
          </span>
        </div>
      )}
    </div>
  );
}