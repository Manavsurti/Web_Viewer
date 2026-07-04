import { useState, useRef } from 'react';
import type { Annotation, AnnotationType, ToolType, RectAnnotation, OvalAnnotation, CloudAnnotation, ArrowAnnotation, TextAnnotation, InkAnnotation, BaseAnnotation } from '../types';
import { getCloudPath } from '../utils/cloudPath';

interface AnnotationLayerProps {
  pageNumber: number;
  width: number;
  height: number;
  annotations: Annotation[];
  selectedAnnotationId: string | null;
  onSelectAnnotation: (id: string | null) => void;
  onUpdateAnnotation: (ann: Annotation) => void;
  onAddAnnotation: (ann: Annotation) => void;
  activeTool: ToolType;
  drawingStyle: {
    strokeColor: string;
    strokeWidth: number;
    fillColor: string;
    opacity: number;
  };
}

type DragAction = 'move' | 'resize' | 'draw' | null;
type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'start' | 'end';

export const AnnotationLayer: React.FC<AnnotationLayerProps> = ({
  pageNumber,
  width,
  height,
  annotations,
  selectedAnnotationId,
  onSelectAnnotation,
  onUpdateAnnotation,
  onAddAnnotation,
  activeTool,
  drawingStyle,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  
  // Dragging / Resizing / Drawing State
  const [dragAction, setDragAction] = useState<DragAction>(null);
  const [resizeHandle, setResizeHandle] = useState<ResizeHandle | null>(null);
  const [dragStartPoint, setDragStartPoint] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [draggedAnnotationInitial, setDraggedAnnotationInitial] = useState<Annotation | null>(null);
  
  // Real-time drawing state
  const [drawingPoints, setDrawingPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [drawingRect, setDrawingRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [drawingArrow, setDrawingArrow] = useState<{ sx: number; sy: number; ex: number; ey: number } | null>(null);
  
  // Inline text editing state
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  // Filter annotations for this page
  const pageAnnotations = annotations.filter((ann) => ann.pageNumber === pageNumber);
  const selectedAnn = pageAnnotations.find((ann) => ann.id === selectedAnnotationId);

  // Helper to convert screen coordinates to SVG coordinates
  const getSVGCoordinates = (
    e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>
  ) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };

    const rect = svg.getBoundingClientRect();
    
    // Support Touch Events
    let clientX = 0;
    let clientY = 0;
    if ('touches' in e) {
      if (e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else if ('changedTouches' in e && e.changedTouches.length > 0) {
        clientX = e.changedTouches[0].clientX;
        clientY = e.changedTouches[0].clientY;
      }
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;

    const ctm = svg.getScreenCTM();
    if (!ctm) {
      // Fallback
      const scaleX = width / rect.width;
      const scaleY = height / rect.height;
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY,
      };
    }

    const svgPoint = point.matrixTransform(ctm.inverse());
    return { x: svgPoint.x, y: svgPoint.y };
  };

  const handlePointerDown = (e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) => {
    // If double-clicking text or editing text, don't trigger layer click
    if (editingTextId) return;

    // Standard touch / click start
    const coords = getSVGCoordinates(e);
    
    // 1. Drawing Modes
    if (activeTool !== 'select' && activeTool !== 'pan') {
      e.stopPropagation();
      setDragAction('draw');
      setDragStartPoint(coords);
      
      if (activeTool === 'ink') {
        setDrawingPoints([coords]);
      } else if (activeTool === 'arrow') {
        setDrawingArrow({ sx: coords.x, sy: coords.y, ex: coords.x, ey: coords.y });
      } else {
        setDrawingRect({ x: coords.x, y: coords.y, w: 0, h: 0 });
      }
      return;
    }

    // 2. Select Tool
    if (activeTool === 'select') {
      // Check if clicked on a handle or selected annotation
      const target = e.target as SVGElement;
      const isHandle = target.classList.contains('annotation-handle');
      
      if (isHandle) {
        e.stopPropagation();
        const handle = target.getAttribute('data-handle') as ResizeHandle;
        setDragAction('resize');
        setResizeHandle(handle);
        setDragStartPoint(coords);
        if (selectedAnn) {
          setDraggedAnnotationInitial(JSON.parse(JSON.stringify(selectedAnn)));
        }
        return;
      }

      // Check if clicked an annotation
      const annId = target.getAttribute('data-ann-id');
      if (annId) {
        e.stopPropagation();
        onSelectAnnotation(annId);
        const clickedAnn = pageAnnotations.find((ann) => ann.id === annId);
        if (clickedAnn) {
          setDragAction('move');
          setDragStartPoint(coords);
          setDraggedAnnotationInitial(JSON.parse(JSON.stringify(clickedAnn)));
        }
      } else {
        // Clicked background, deselect
        onSelectAnnotation(null);
      }
    }
  };

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) => {
    if (!dragAction) return;
    e.stopPropagation();

    const coords = getSVGCoordinates(e);
    const dx = coords.x - dragStartPoint.x;
    const dy = coords.y - dragStartPoint.y;

    if (dragAction === 'draw') {
      if (activeTool === 'ink') {
        setDrawingPoints((prev) => [...prev, coords]);
      } else if (activeTool === 'arrow') {
        setDrawingArrow((prev) => prev ? { ...prev, ex: coords.x, ey: coords.y } : null);
      } else {
        // rect, oval, cloud, text
        setDrawingRect({
          x: Math.min(dragStartPoint.x, coords.x),
          y: Math.min(dragStartPoint.y, coords.y),
          w: Math.abs(coords.x - dragStartPoint.x),
          h: Math.abs(coords.y - dragStartPoint.y),
        });
      }
    } else if (dragAction === 'move' && draggedAnnotationInitial && selectedAnn) {
      // Move annotation
      const updated = { ...selectedAnn };
      
      if (updated.type === 'arrow') {
        const arrow = updated as ArrowAnnotation;
        const init = draggedAnnotationInitial as ArrowAnnotation;
        arrow.startX = init.startX + dx;
        arrow.startY = init.startY + dy;
        arrow.endX = init.endX + dx;
        arrow.endY = init.endY + dy;
      } else if (updated.type === 'ink') {
        const ink = updated as InkAnnotation;
        const init = draggedAnnotationInitial as InkAnnotation;
        ink.points = init.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
      } else {
        // rect, oval, cloud, text
        const shape = updated as RectAnnotation | OvalAnnotation | CloudAnnotation | TextAnnotation;
        const init = draggedAnnotationInitial as RectAnnotation | OvalAnnotation | CloudAnnotation | TextAnnotation;
        shape.x = init.x + dx;
        shape.y = init.y + dy;
      }
      
      // Update state in real-time (without pushing history yet)
      onUpdateAnnotation(updated);
    } else if (dragAction === 'resize' && draggedAnnotationInitial && selectedAnn && resizeHandle) {
      // Resize annotation
      const updated = { ...selectedAnn };

      if (updated.type === 'arrow') {
        const arrow = updated as ArrowAnnotation;
        if (resizeHandle === 'start') {
          arrow.startX = coords.x;
          arrow.startY = coords.y;
        } else if (resizeHandle === 'end') {
          arrow.endX = coords.x;
          arrow.endY = coords.y;
        }
      } else if (updated.type !== 'ink') {
        // shapes and text
        const shape = updated as RectAnnotation | OvalAnnotation | CloudAnnotation | TextAnnotation;
        const init = draggedAnnotationInitial as RectAnnotation | OvalAnnotation | CloudAnnotation | TextAnnotation;

        let newX = init.x;
        let newY = init.y;
        let newW = init.width;
        let newH = init.height;

        // Apply resize constraints based on handle
        if (resizeHandle.includes('e')) {
          newW = Math.max(5, init.width + dx);
        }
        if (resizeHandle.includes('w')) {
          const possibleW = init.width - dx;
          if (possibleW > 5) {
            newW = possibleW;
            newX = init.x + dx;
          }
        }
        if (resizeHandle.includes('s')) {
          newH = Math.max(5, init.height + dy);
        }
        if (resizeHandle.includes('n')) {
          const possibleH = init.height - dy;
          if (possibleH > 5) {
            newH = possibleH;
            newY = init.y + dy;
          }
        }

        shape.x = newX;
        shape.y = newY;
        shape.width = newW;
        shape.height = newH;
      }

      onUpdateAnnotation(updated);
    }
  };

  const handlePointerUp = (e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) => {
    if (!dragAction) return;
    e.stopPropagation();

    if (dragAction === 'draw') {
      const id = `${activeTool}-${Date.now()}`;
      const base: BaseAnnotation = {
        id,
        pageNumber,
        type: activeTool as AnnotationType,
        strokeColor: drawingStyle.strokeColor,
        strokeWidth: drawingStyle.strokeWidth,
        fillColor: drawingStyle.fillColor,
        opacity: drawingStyle.opacity,
        createdAt: Date.now(),
      };

      if (activeTool === 'ink' && drawingPoints.length > 1) {
        const inkAnn: InkAnnotation = {
          ...base,
          type: 'ink',
          points: drawingPoints,
        };
        onAddAnnotation(inkAnn);
      } else if (activeTool === 'arrow' && drawingArrow) {
        const dx = drawingArrow.ex - drawingArrow.sx;
        const dy = drawingArrow.ey - drawingArrow.sy;
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len > 5) {
          const arrowAnn: ArrowAnnotation = {
            ...base,
            type: 'arrow',
            startX: drawingArrow.sx,
            startY: drawingArrow.sy,
            endX: drawingArrow.ex,
            endY: drawingArrow.ey,
          };
          onAddAnnotation(arrowAnn);
        }
      } else if (drawingRect && (drawingRect.w > 3 || drawingRect.h > 3)) {
        if (activeTool === 'text') {
          const textAnn: TextAnnotation = {
            ...base,
            type: 'text',
            x: drawingRect.x,
            y: drawingRect.y,
            width: drawingRect.w,
            height: drawingRect.h,
            text: '',
            fontSize: Math.max(12, Math.min(24, Math.round(drawingRect.h * 0.4))),
          };
          onAddAnnotation(textAnn);
          // Auto-trigger text edit mode for newly created text box
          setEditingTextId(id);
        } else {
          const shapeAnn = {
            ...base,
            x: drawingRect.x,
            y: drawingRect.y,
            width: drawingRect.w,
            height: drawingRect.h,
          } as RectAnnotation | OvalAnnotation | CloudAnnotation;
          onAddAnnotation(shapeAnn);
        }
      } else if (activeTool === 'text' && dragStartPoint) {
        // Simple click-to-add text box
        const textAnn: TextAnnotation = {
          ...base,
          type: 'text',
          x: dragStartPoint.x,
          y: dragStartPoint.y,
          width: 160,
          height: 40,
          text: '',
          fontSize: 16,
        };
        onAddAnnotation(textAnn);
        setEditingTextId(id);
      }

      // Reset drawing states
      setDrawingPoints([]);
      setDrawingRect(null);
      setDrawingArrow(null);
    } else if (dragAction === 'move' || dragAction === 'resize') {
      // Commit state change to trigger push history
      if (selectedAnn) {
        onUpdateAnnotation(selectedAnn);
      }
    }

    setDragAction(null);
    setResizeHandle(null);
    setDraggedAnnotationInitial(null);
  };

  const handleAnnotationClick = (ann: Annotation, e: React.MouseEvent) => {
    e.stopPropagation();
    onSelectAnnotation(ann.id);
  };

  const handleTextDoubleClick = (ann: TextAnnotation) => {
    setEditingTextId(ann.id);
  };

  const handleTextEditBlur = (ann: TextAnnotation, val: string) => {
    setEditingTextId(null);
    if (!val.trim()) {
      // If text is empty, we delete the annotation by updating state. 
      // The parent will handle deletion. In our case, we can pass it with an empty text or we can let App.tsx filter it out.
      // Let's set it as empty, and we will clean up in App.tsx or just update it.
      const updated = { ...ann, text: '' };
      onUpdateAnnotation(updated);
    } else {
      const updated = { ...ann, text: val };
      onUpdateAnnotation(updated);
    }
  };

  // Convert points array to SVG path for freehand ink drawing
  const getInkPath = (points: Array<{ x: number; y: number }>) => {
    if (points.length === 0) return '';
    return `M ${points[0].x} ${points[0].y} ` + points.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ');
  };

  // Render programmatic arrowhead (shaft line and head triangle)
  const renderArrow = (ann: ArrowAnnotation, isPreview = false) => {
    const { startX: x1, startY: y1, endX: x2, endY: y2, strokeColor, strokeWidth, opacity, id } = ann;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);

    if (len < 5) return null;

    const ux = dx / len;
    const uy = dy / len;

    // Arrowhead size depends slightly on strokeWidth
    const headLen = Math.min(20, Math.max(10, strokeWidth * 4));
    const headWidth = headLen * 0.65;

    // Base point of head
    const bx = x2 - headLen * ux;
    const by = y2 - headLen * uy;

    // Normal vector
    const px = -uy;
    const py = ux;

    // Left and right corners of arrow base
    const lx = bx + headWidth * px;
    const ly = by + headWidth * py;
    const rx = bx - headWidth * px;
    const ry = by - headWidth * py;

    return (
      <g
        key={id}
        data-ann-id={isPreview ? undefined : id}
        className={`annotation-shape-group ${selectedAnnotationId === id ? 'selected' : ''}`}
      >
        {/* Thick invisible line for easier clicking/hovering */}
        {!isPreview && (
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="transparent"
            strokeWidth={Math.max(14, strokeWidth + 4)}
            data-ann-id={id}
            onClick={(e) => handleAnnotationClick(ann, e)}
            style={{ cursor: 'pointer' }}
          />
        )}
        {/* Shaft */}
        <line
          x1={x1}
          y1={y1}
          x2={bx}
          y2={by}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          opacity={opacity}
          pointerEvents="none"
        />
        {/* Head */}
        <polygon
          points={`${x2},${y2} ${lx},${ly} ${rx},${ry}`}
          fill={strokeColor}
          opacity={opacity}
          pointerEvents="none"
        />
      </g>
    );
  };

  // Render bounding box selection outline and resize handles
  const renderSelectionUI = () => {
    if (!selectedAnn) return null;

    if (selectedAnn.type === 'arrow') {
      const arrow = selectedAnn as ArrowAnnotation;
      return (
        <g>
          {/* Dash line outline */}
          <line
            x1={arrow.startX}
            y1={arrow.startY}
            x2={arrow.endX}
            y2={arrow.endY}
            stroke={drawingStyle.strokeColor === '#6366f1' ? '#3b82f6' : '#6366f1'}
            strokeWidth="1"
            strokeDasharray="3 3"
            fill="none"
          />
          {/* Start Point Handle */}
          <circle
            cx={arrow.startX}
            cy={arrow.startY}
            r="6"
            className="annotation-handle"
            data-handle="start"
          />
          {/* End Point Handle */}
          <circle
            cx={arrow.endX}
            cy={arrow.endY}
            r="6"
            className="annotation-handle"
            data-handle="end"
          />
        </g>
      );
    }

    if (selectedAnn.type === 'ink') {
      // For freehand drawing, we just show bounding box outline without resize handles (move only)
      const ink = selectedAnn as InkAnnotation;
      if (ink.points.length === 0) return null;

      const xs = ink.points.map((p) => p.x);
      const ys = ink.points.map((p) => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);

      return (
        <rect
          x={minX - 4}
          y={minY - 4}
          width={maxX - minX + 8}
          height={maxY - minY + 8}
          className="annotation-selection-rect"
        />
      );
    }

    // Shapes: rect, oval, cloud, text
    const shape = selectedAnn as RectAnnotation | OvalAnnotation | CloudAnnotation | TextAnnotation;
    const { x, y, width: w, height: h } = shape;

    const handles: Array<{ type: ResizeHandle; cx: number; cy: number; cursor: string }> = [
      { type: 'nw', cx: x, cy: y, cursor: 'nwse-resize' },
      { type: 'n', cx: x + w / 2, cy: y, cursor: 'ns-resize' },
      { type: 'ne', cx: x + w, cy: y, cursor: 'nesw-resize' },
      { type: 'e', cx: x + w, cy: y + h / 2, cursor: 'ew-resize' },
      { type: 'se', cx: x + w, cy: y + h, cursor: 'nwse-resize' },
      { type: 's', cx: x + w / 2, cy: y + h, cursor: 'ns-resize' },
      { type: 'sw', cx: x, cy: y + h, cursor: 'nesw-resize' },
      { type: 'w', cx: x, cy: y + h / 2, cursor: 'ew-resize' },
    ];

    return (
      <g>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          className="annotation-selection-rect"
        />
        {/* Draw Resizing Handles */}
        {handles.map((hnd) => (
          <circle
            key={hnd.type}
            cx={hnd.cx}
            cy={hnd.cy}
            r="5"
            className="annotation-handle"
            data-handle={hnd.type}
            style={{ cursor: hnd.cursor }}
          />
        ))}
      </g>
    );
  };

  return (
    <svg
      ref={svgRef}
      className="pdf-annotation-svg"
      viewBox={`0 0 ${width} ${height}`}
      onMouseDown={handlePointerDown}
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onTouchStart={handlePointerDown}
      onTouchMove={handlePointerMove}
      onTouchEnd={handlePointerUp}
    >
      {/* 1. Render existing shapes */}
      {pageAnnotations.map((ann) => {
        const { id, type, strokeColor, strokeWidth, fillColor, opacity } = ann;
        const isSelected = selectedAnnotationId === id;

        if (type === 'rect') {
          const rect = ann as RectAnnotation;
          return (
            <rect
              key={id}
              x={rect.x}
              y={rect.y}
              width={rect.width}
              height={rect.height}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              fill={fillColor}
              opacity={opacity}
              data-ann-id={id}
              onClick={(e) => handleAnnotationClick(ann, e)}
              className={`annotation-shape ${isSelected ? 'selected' : ''}`}
            />
          );
        }

        if (type === 'oval') {
          const oval = ann as OvalAnnotation;
          return (
            <ellipse
              key={id}
              cx={oval.x + oval.width / 2}
              cy={oval.y + oval.height / 2}
              rx={oval.width / 2}
              ry={oval.height / 2}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              fill={fillColor}
              opacity={opacity}
              data-ann-id={id}
              onClick={(e) => handleAnnotationClick(ann, e)}
              className={`annotation-shape ${isSelected ? 'selected' : ''}`}
            />
          );
        }

        if (type === 'cloud') {
          const cloud = ann as CloudAnnotation;
          return (
            <path
              key={id}
              d={getCloudPath(cloud.x, cloud.y, cloud.width, cloud.height, 12)}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              fill={fillColor}
              opacity={opacity}
              data-ann-id={id}
              onClick={(e) => handleAnnotationClick(ann, e)}
              className={`annotation-shape ${isSelected ? 'selected' : ''}`}
            />
          );
        }

        if (type === 'arrow') {
          return renderArrow(ann as ArrowAnnotation);
        }

        if (type === 'ink') {
          const ink = ann as InkAnnotation;
          return (
            <g key={id}>
              {/* Thick transparent path for click target */}
              <path
                d={getInkPath(ink.points)}
                stroke="transparent"
                strokeWidth={Math.max(14, strokeWidth + 4)}
                fill="none"
                data-ann-id={id}
                onClick={(e) => handleAnnotationClick(ann, e)}
                style={{ cursor: 'pointer' }}
              />
              <path
                d={getInkPath(ink.points)}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={opacity}
                pointerEvents="none"
                className={`annotation-shape ${isSelected ? 'selected' : ''}`}
              />
            </g>
          );
        }

        if (type === 'text') {
          const textAnn = ann as TextAnnotation;
          const isEditing = editingTextId === id;

          return (
            <foreignObject
              key={id}
              x={textAnn.x}
              y={textAnn.y}
              width={textAnn.width}
              height={textAnn.height}
              className={`annotation-text-foreignobject ${isSelected && !isEditing ? 'selected' : ''}`}
              data-ann-id={id}
              onClick={(e) => handleAnnotationClick(ann, e)}
            >
              {isEditing ? (
                <textarea
                  className="annotation-text-input"
                  style={{
                    fontSize: `${textAnn.fontSize}px`,
                    color: strokeColor,
                    width: '100%',
                    height: '100%',
                  }}
                  defaultValue={textAnn.text}
                  autoFocus
                  onBlur={(e) => handleTextEditBlur(textAnn, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                />
              ) : (
                <div
                  className="annotation-text-element"
                  style={{
                    width: '100%',
                    height: '100%',
                    fontSize: `${textAnn.fontSize}px`,
                    color: strokeColor,
                    opacity: opacity,
                    padding: '4px',
                  }}
                  onDoubleClick={() => handleTextDoubleClick(textAnn)}
                >
                  {textAnn.text || <span style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '12px' }}>Double click to edit</span>}
                </div>
              )}
            </foreignObject>
          );
        }

        return null;
      })}

      {/* 2. Drawing Previews */}
      {dragAction === 'draw' && (
        <g>
          {activeTool === 'ink' && drawingPoints.length > 0 && (
            <path
              d={getInkPath(drawingPoints)}
              stroke={drawingStyle.strokeColor}
              strokeWidth={drawingStyle.strokeWidth}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={drawingStyle.opacity}
              className="annotation-shape drawing"
            />
          )}

          {activeTool === 'arrow' && drawingArrow && (
            renderArrow({
              id: 'draw-preview-arrow',
              pageNumber,
              type: 'arrow',
              startX: drawingArrow.sx,
              startY: drawingArrow.sy,
              endX: drawingArrow.ex,
              endY: drawingArrow.ey,
              strokeColor: drawingStyle.strokeColor,
              strokeWidth: drawingStyle.strokeWidth,
              fillColor: 'none',
              opacity: drawingStyle.opacity,
              createdAt: 0,
            } as ArrowAnnotation, true)
          )}

          {drawingRect && (
            <>
              {activeTool === 'rect' && (
                <rect
                  x={drawingRect.x}
                  y={drawingRect.y}
                  width={drawingRect.w}
                  height={drawingRect.h}
                  stroke={drawingStyle.strokeColor}
                  strokeWidth={drawingStyle.strokeWidth}
                  fill={drawingStyle.fillColor}
                  opacity={drawingStyle.opacity}
                  className="annotation-shape drawing"
                />
              )}

              {activeTool === 'oval' && (
                <ellipse
                  cx={drawingRect.x + drawingRect.w / 2}
                  cy={drawingRect.y + drawingRect.h / 2}
                  rx={drawingRect.w / 2}
                  ry={drawingRect.h / 2}
                  stroke={drawingStyle.strokeColor}
                  strokeWidth={drawingStyle.strokeWidth}
                  fill={drawingStyle.fillColor}
                  opacity={drawingStyle.opacity}
                  className="annotation-shape drawing"
                />
              )}

              {activeTool === 'cloud' && (
                <path
                  d={getCloudPath(drawingRect.x, drawingRect.y, drawingRect.w, drawingRect.h, 12)}
                  stroke={drawingStyle.strokeColor}
                  strokeWidth={drawingStyle.strokeWidth}
                  fill={drawingStyle.fillColor}
                  opacity={drawingStyle.opacity}
                  className="annotation-shape drawing"
                />
              )}

              {activeTool === 'text' && (
                <rect
                  x={drawingRect.x}
                  y={drawingRect.y}
                  width={drawingRect.w}
                  height={drawingRect.h}
                  stroke={drawingStyle.strokeColor}
                  strokeWidth={1}
                  strokeDasharray="2 2"
                  fill="rgba(99, 102, 241, 0.05)"
                  className="annotation-shape drawing"
                />
              )}
            </>
          )}
        </g>
      )}

      {/* 3. Selection Box & Handles Overlay */}
      {renderSelectionUI()}
    </svg>
  );
};
