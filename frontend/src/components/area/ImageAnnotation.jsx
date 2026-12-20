import { useRef, useEffect, useState, useCallback } from 'react';
import { fabric } from 'fabric';
import clsx from 'clsx';
import { getImageUrl } from '../../services/api';

export default function ImageAnnotation({
  imageUrl,
  mode = 'view',
  boundaries = [],
  onMeasurement,
  drawPoints = [],
  onDrawPointsChange,
  scale = 1,
}) {
  const canvasRef = useRef(null);
  const canvasContainerRef = useRef(null);
  const [canvas, setCanvas] = useState(null);
  const [imageElement, setImageElement] = useState(null);
  const [calibrationPoints, setCalibrationPoints] = useState([]);
  const [fabricImage, setFabricImage] = useState(null);
  const onMeasurementRef = useRef(onMeasurement);
  const drawPointsRef = useRef(drawPoints);
  const onDrawPointsChangeRef = useRef(onDrawPointsChange);

  useEffect(() => {
    onMeasurementRef.current = onMeasurement;
  }, [onMeasurement]);

  useEffect(() => {
    drawPointsRef.current = drawPoints;
  }, [drawPoints]);

  useEffect(() => {
    onDrawPointsChangeRef.current = onDrawPointsChange;
  }, [onDrawPointsChange]);

  useEffect(() => {
    if (!canvasContainerRef.current || !imageUrl) return;

    let isDisposed = false;
    let fabricCanvasInstance = null;

    const initCanvas = async () => {
      const container = canvasContainerRef.current;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = getImageUrl(imageUrl);

      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      if (isDisposed || !canvasRef.current) return;

      const containerWidth = container.clientWidth || 800;
      const containerHeight = container.clientHeight || 420;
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

      fabricCanvasInstance = new fabric.Canvas(canvasRef.current, {
        width: displayWidth,
        height: displayHeight,
        backgroundColor: '#f1f5f9',
        selection: false,
        hoverCursor: mode === 'calibrate' || mode === 'draw' ? 'crosshair' : 'default',
      });

      const fabricImg = new fabric.Image(img, {
        left: 0,
        top: 0,
        selectable: false,
        evented: false,
        scaleX: displayWidth / img.naturalWidth,
        scaleY: displayHeight / img.naturalHeight,
      });

      fabricCanvasInstance.add(fabricImg);
      fabricCanvasInstance.renderAll();

      setCanvas(fabricCanvasInstance);
      setFabricImage(fabricImg);
      setImageElement(img);
    };

    initCanvas().catch((err) => {
      console.error('Failed to load annotation image:', err);
    });

    return () => {
      isDisposed = true;
      if (fabricCanvasInstance) {
        fabricCanvasInstance.dispose();
      }
      setCanvas(null);
      setFabricImage(null);
    };
  }, [imageUrl, mode]);

  useEffect(() => {
    if (!canvas || !fabricImage || !imageElement) return;

    canvas.clear();
    canvas.add(fabricImage);

    boundaries.forEach((boundary, index) => {
      if (boundary.length < 3) return;

      const points = boundary.map(v => ({ x: v.x * fabricImage.scaleX, y: v.y * fabricImage.scaleY }));
      const polygon = new fabric.Polygon(points, {
        fill: 'rgba(14, 165, 233, 0.2)',
        stroke: '#0ea5e9',
        strokeWidth: 2,
        selectable: false,
        evented: false,
        objectCaching: false,
      });
      canvas.add(polygon);

      boundary.forEach((vertex, i) => {
        const circle = new fabric.Circle({
          left: vertex.x * fabricImage.scaleX,
          top: vertex.y * fabricImage.scaleY,
          radius: 4,
          fill: '#0ea5e9',
          stroke: '#fff',
          strokeWidth: 1.5,
          selectable: false,
          evented: false,
          originX: 'center',
          originY: 'center',
        });
        canvas.add(circle);

        const text = new fabric.Text(`${i + 1}`, {
          left: vertex.x * fabricImage.scaleX,
          top: vertex.y * fabricImage.scaleY - 14,
          fontSize: 10,
          fill: '#0284c7',
          fontFamily: 'JetBrains Mono, monospace',
          selectable: false,
          evented: false,
          originX: 'center',
        });
        canvas.add(text);
      });
    });

    if (mode === 'draw' && drawPoints.length > 0) {
      const scaledDraw = drawPoints.map(pt => ({
        x: pt.x * fabricImage.scaleX,
        y: pt.y * fabricImage.scaleY,
      }));

      if (scaledDraw.length >= 3) {
        const poly = new fabric.Polygon(scaledDraw, {
          fill: 'rgba(34, 197, 94, 0.2)',
          stroke: '#16a34a',
          strokeWidth: 2.5,
          selectable: false,
          evented: false,
          objectCaching: false,
        });
        canvas.add(poly);
      } else if (scaledDraw.length === 2) {
        const line = new fabric.Line(
          [scaledDraw[0].x, scaledDraw[0].y, scaledDraw[1].x, scaledDraw[1].y],
          {
            stroke: '#16a34a',
            strokeWidth: 2.5,
            selectable: false,
            evented: false,
          }
        );
        canvas.add(line);
      }

      scaledDraw.forEach((pt, i) => {
        const circle = new fabric.Circle({
          left: pt.x,
          top: pt.y,
          radius: 6,
          fill: i === 0 ? '#16a34a' : '#0ea5e9',
          stroke: '#fff',
          strokeWidth: 2,
          selectable: true,
          evented: true,
          hasControls: false,
          hasBorders: false,
          lockRotation: true,
          hoverCursor: 'move',
          data: { vertexIndex: i },
          originX: 'center',
          originY: 'center',
        });
        canvas.add(circle);

        const label = new fabric.Text(`${i + 1}`, {
          left: pt.x,
          top: pt.y - 16,
          fontSize: 11,
          fill: '#15803d',
          fontFamily: 'JetBrains Mono, monospace',
          fontWeight: 'bold',
          backgroundColor: 'rgba(255,255,255,0.85)',
          selectable: false,
          evented: false,
          originX: 'center',
        });
        canvas.add(label);
      });
    }

    calibrationPoints.forEach((point, index) => {
      const circle = new fabric.Circle({
        left: point.x,
        top: point.y,
        radius: 6,
        fill: index === 0 ? '#22c55e' : '#ef4444',
        stroke: '#fff',
        strokeWidth: 2,
        selectable: false,
        evented: false,
        originX: 'center',
        originY: 'center',
      });
      canvas.add(circle);
    });

    if (calibrationPoints.length === 2) {
      const line = new fabric.Line(
        [calibrationPoints[0].x, calibrationPoints[0].y, calibrationPoints[1].x, calibrationPoints[1].y],
        {
          stroke: '#22c55e',
          strokeWidth: 2.5,
          strokeDashArray: [6, 4],
          selectable: false,
          evented: false,
        }
      );
      canvas.add(line);

      const midX = (calibrationPoints[0].x + calibrationPoints[1].x) / 2;
      const midY = (calibrationPoints[0].y + calibrationPoints[1].y) / 2;
      const displayDistance = Math.hypot(
        calibrationPoints[1].x - calibrationPoints[0].x,
        calibrationPoints[1].y - calibrationPoints[0].y
      );
      const imagePixelDistance = Math.round(displayDistance / fabricImage.scaleX);

      const text = new fabric.Text(`${imagePixelDistance} px`, {
        left: midX,
        top: midY - 18,
        fontSize: 13,
        fill: '#15803d',
        fontFamily: 'JetBrains Mono, monospace',
        fontWeight: 'bold',
        selectable: false,
        evented: false,
        originX: 'center',
        backgroundColor: 'rgba(255,255,255,0.92)',
        padding: 4,
      });
      canvas.add(text);
    }

    canvas.renderAll();
  }, [canvas, fabricImage, boundaries, calibrationPoints, drawPoints, mode, imageElement]);

  const handleMouseDown = useCallback((opt) => {
    if (!canvas || !fabricImage) return;

    const pointer = canvas.getPointer(opt.e);

    if (mode === 'calibrate') {
      const newPoint = { x: pointer.x, y: pointer.y };
      setCalibrationPoints(prev => (prev.length >= 2 ? [newPoint] : [...prev, newPoint]));
    } else if (mode === 'draw' && onDrawPointsChangeRef.current) {
      if (opt.target?.data?.vertexIndex !== undefined) return;
      const origPoint = {
        x: Math.round(pointer.x / fabricImage.scaleX),
        y: Math.round(pointer.y / fabricImage.scaleY),
      };
      onDrawPointsChangeRef.current([...drawPointsRef.current, origPoint]);
    }
  }, [mode, canvas, fabricImage]);

  const handleObjectModified = useCallback((opt) => {
    if (mode !== 'draw' || !fabricImage || !onDrawPointsChangeRef.current) return;
    const idx = opt.target?.data?.vertexIndex;
    if (idx === undefined) return;
    const updated = [...drawPointsRef.current];
    updated[idx] = {
      x: Math.round(opt.target.left / fabricImage.scaleX),
      y: Math.round(opt.target.top / fabricImage.scaleY),
    };
    onDrawPointsChangeRef.current(updated);
  }, [mode, fabricImage]);

  useEffect(() => {
    if (mode === 'calibrate' && calibrationPoints.length === 2 && fabricImage && onMeasurementRef.current) {
      const displayDistance = Math.hypot(
        calibrationPoints[1].x - calibrationPoints[0].x,
        calibrationPoints[1].y - calibrationPoints[0].y
      );
      onMeasurementRef.current(Math.round(displayDistance / fabricImage.scaleX));
    }
  }, [mode, calibrationPoints, fabricImage]);

  useEffect(() => {
    if (!canvas) return;

    if (mode === 'calibrate' || mode === 'draw') {
      canvas.on('mouse:down', handleMouseDown);
      if (mode === 'draw') {
        canvas.on('object:modified', handleObjectModified);
      }
    } else {
      canvas.off('mouse:down', handleMouseDown);
      canvas.off('object:modified', handleObjectModified);
    }

    return () => {
      canvas.off('mouse:down', handleMouseDown);
      canvas.off('object:modified', handleObjectModified);
    };
  }, [canvas, mode, handleMouseDown, handleObjectModified]);

  return (
    <div
      ref={canvasContainerRef}
      className={clsx('relative rounded-lg bg-secondary-100 overflow-hidden flex items-center justify-center h-[420px]', mode === 'calibrate' ? 'ring-2 ring-primary-500' : '')}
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

      {mode === 'draw' && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-sm rounded-lg px-4 py-2 shadow-lg border border-secondary-200 text-center pointer-events-none">
          <p className="text-sm font-medium text-secondary-900">
            {drawPoints.length === 0
              ? 'Click around your land border to place points'
              : drawPoints.length < 3
              ? `${drawPoints.length} point(s) marked — add at least ${3 - drawPoints.length} more`
              : `${drawPoints.length} border points marked — click more or confirm below`}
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