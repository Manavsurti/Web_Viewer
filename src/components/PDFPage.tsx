import { useEffect, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import type { Annotation, ToolType, PDFPageDimensions } from '../types';
import { AnnotationLayer } from './AnnotationLayer';

interface PDFPageProps {
  pageNumber: number;
  pdfDocument: pdfjs.PDFDocumentProxy | null;
  zoom: number;
  isActive: boolean;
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
  initialDimensions?: PDFPageDimensions;
  onPageVisible: (pageNumber: number) => void;
}

export const PDFPage: React.FC<PDFPageProps> = ({
  pageNumber,
  pdfDocument,
  zoom,
  isActive,
  annotations,
  selectedAnnotationId,
  onSelectAnnotation,
  onUpdateAnnotation,
  onAddAnnotation,
  activeTool,
  drawingStyle,
  initialDimensions,
  onPageVisible,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [page, setPage] = useState<pdfjs.PDFPageProxy | null>(null);
  const [rendered, setRendered] = useState(false);

  // Compute scale-adjusted dimensions
  const baseWidth = initialDimensions?.width || 612; // Default Letter width
  const baseHeight = initialDimensions?.height || 792; // Default Letter height
  const width = baseWidth * zoom;
  const height = baseHeight * zoom;

  // 1. Intersection Observer for lazy loading (virtualization)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            onPageVisible(pageNumber);
          } else {
            setIsVisible(false);
          }
        });
      },
      {
        root: null, // Viewport
        rootMargin: '400px 0px 400px 0px', // Pre-render pages 400px before they enter view
        threshold: 0.05,
      }
    );

    observer.observe(container);

    return () => {
      observer.unobserve(container);
    };
  }, [pageNumber, onPageVisible]);

  // 2. Fetch the PDF.js page object when visible
  useEffect(() => {
    if (!isVisible || !pdfDocument || page) return;

    let isCancelled = false;
    pdfDocument.getPage(pageNumber).then((pageObj) => {
      if (isCancelled) return;
      setPage(pageObj);
    }).catch((err) => {
      console.error(`Error loading page ${pageNumber}:`, err);
    });

    return () => {
      isCancelled = true;
    };
  }, [isVisible, pdfDocument, pageNumber, page]);

  // 3. Render page onto Canvas
  useEffect(() => {
    if (!isVisible || !page || !canvasRef.current) {
      // Clear canvas when scrolled away to save memory
      if (!isVisible && rendered && canvasRef.current) {
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (context) {
          context.clearRect(0, 0, canvas.width, canvas.height);
        }
        setRendered(false);
      }
      return;
    }

    let renderTask: any = null;
    let isCancelled = false;

    const render = async () => {
      try {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const context = canvas.getContext('2d');
        if (!context) return;

        const viewport = page.getViewport({ scale: zoom, rotation: initialDimensions?.rotation || 0 });

        // Account for high-density displays (sharp text rendering)
        const dpr = window.devicePixelRatio || 1;
        canvas.width = viewport.width * dpr;
        canvas.height = viewport.height * dpr;
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        context.scale(dpr, dpr);

        const renderContext = {
          canvasContext: context,
          viewport: viewport,
          canvas: canvas,
        };

        renderTask = page.render(renderContext);
        await renderTask.promise;
        
        if (!isCancelled) {
          setRendered(true);
        }
      } catch (err: any) {
        if (err.name !== 'RenderingCancelledException') {
          console.error(`Error rendering page ${pageNumber}:`, err);
        }
      }
    };

    render();

    return () => {
      isCancelled = true;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [isVisible, page, zoom, rendered, initialDimensions?.rotation, pageNumber]);

  return (
    <div
      ref={containerRef}
      id={`pdf-page-${pageNumber}`}
      className={`pdf-page-wrapper ${isActive ? 'active' : ''}`}
      style={{
        width: `${width}px`,
        height: `${height}px`,
      }}
    >
      {isVisible ? (
        <>
          {/* Main PDF background canvas */}
          <canvas ref={canvasRef} className="pdf-canvas" />

          {/* Interactive annotation overlay */}
          <AnnotationLayer
            pageNumber={pageNumber}
            width={baseWidth}
            height={baseHeight}
            annotations={annotations}
            selectedAnnotationId={selectedAnnotationId}
            onSelectAnnotation={onSelectAnnotation}
            onUpdateAnnotation={onUpdateAnnotation}
            onAddAnnotation={onAddAnnotation}
            activeTool={activeTool}
            drawingStyle={drawingStyle}
          />
        </>
      ) : (
        // High-performance placeholder skeleton
        <div className="pdf-page-placeholder" style={{ width: '100%', height: '100%' }}>
          <div className="spinner" />
          <span>Loading Page {pageNumber}...</span>
        </div>
      )}
    </div>
  );
};
