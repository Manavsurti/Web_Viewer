import type { Annotation } from '../types';
import { Trash2 } from 'lucide-react';

interface StylePanelProps {
  selectedAnnotation: Annotation | null;
  drawingStyle: {
    strokeColor: string;
    strokeWidth: number;
    fillColor: string;
    opacity: number;
  };
  onUpdateDrawingStyle: (style: any) => void;
  onUpdateAnnotation: (ann: Annotation) => void;
  onDeleteAnnotation: (id: string) => void;
}

const PRESET_COLORS = [
  '#ef4444', // Red
  '#3b82f6', // Blue
  '#10b981', // Green
  '#eab308', // Yellow
  '#8b5cf6', // Violet
  '#f97316', // Orange
  '#06b6d4', // Cyan
  '#ec4899', // Pink
  '#ffffff', // White
  '#0f172a', // Slate Dark
];

export const StylePanel: React.FC<StylePanelProps> = ({
  selectedAnnotation,
  drawingStyle,
  onUpdateDrawingStyle,
  onUpdateAnnotation,
  onDeleteAnnotation,
}) => {
  const isSelected = selectedAnnotation !== null;

  // Active styles to display (either of selected annotation or defaults)
  const strokeColor = isSelected ? selectedAnnotation.strokeColor : drawingStyle.strokeColor;
  const strokeWidth = isSelected ? selectedAnnotation.strokeWidth : drawingStyle.strokeWidth;
  const fillColor = isSelected ? selectedAnnotation.fillColor : drawingStyle.fillColor;
  const opacity = isSelected ? selectedAnnotation.opacity : drawingStyle.opacity;

  // Stroke Width Presets
  const strokeWidths = [1, 2, 4, 8, 12];

  const handleStrokeColorChange = (color: string) => {
    if (isSelected && selectedAnnotation) {
      onUpdateAnnotation({ ...selectedAnnotation, strokeColor: color });
    } else {
      onUpdateDrawingStyle({ ...drawingStyle, strokeColor: color });
    }
  };

  const handleStrokeWidthChange = (width: number) => {
    if (isSelected && selectedAnnotation) {
      onUpdateAnnotation({ ...selectedAnnotation, strokeWidth: width });
    } else {
      onUpdateDrawingStyle({ ...drawingStyle, strokeWidth: width });
    }
  };

  const handleFillColorChange = (color: string) => {
    let finalColor = color;
    if (color !== 'none') {
      // Map stroke preset color to a semi-translucent fill color by default
      // e.g. converting #ef4444 to rgba(239, 68, 68, 0.15)
      if (color.startsWith('#')) {
        const r = parseInt(color.slice(1, 3), 16);
        const g = parseInt(color.slice(3, 5), 16);
        const b = parseInt(color.slice(5, 7), 16);
        finalColor = `rgba(${r}, ${g}, ${b}, 0.15)`;
      }
    }

    if (isSelected && selectedAnnotation) {
      onUpdateAnnotation({ ...selectedAnnotation, fillColor: finalColor });
    } else {
      onUpdateDrawingStyle({ ...drawingStyle, fillColor: finalColor });
    }
  };

  const handleOpacityChange = (val: number) => {
    if (isSelected && selectedAnnotation) {
      onUpdateAnnotation({ ...selectedAnnotation, opacity: val });
    } else {
      onUpdateDrawingStyle({ ...drawingStyle, opacity: val });
    }
  };

  // Convert fill opacity/rgba back to solid hex to find active preset fill
  const getActiveFillPreset = () => {
    if (fillColor === 'none') return 'none';
    if (fillColor.startsWith('rgba')) {
      const match = fillColor.match(/\d+/g);
      if (match && match.length >= 3) {
        const r = parseInt(match[0]).toString(16).padStart(2, '0');
        const g = parseInt(match[1]).toString(16).padStart(2, '0');
        const b = parseInt(match[2]).toString(16).padStart(2, '0');
        return `#${r}${g}${b}`;
      }
    }
    return fillColor;
  };

  const activeFillPreset = getActiveFillPreset();

  return (
    <div className="style-panel">
      <div className="style-panel-title">
        {isSelected ? 'Edit Annotation' : 'Default Style'}
      </div>

      {/* 1. Stroke / Text Color */}
      {selectedAnnotation?.type !== 'ink' && (
        <div className="style-section">
          <div className="style-label">
            {selectedAnnotation?.type === 'text' ? 'Text Color' : 'Stroke Color'}
          </div>
          <div className="color-swatches">
            {PRESET_COLORS.map((c) => (
              <div
                key={c}
                className={`color-swatch ${strokeColor === c ? 'active' : ''}`}
                style={{ backgroundColor: c }}
                onClick={() => handleStrokeColorChange(c)}
              />
            ))}
          </div>
        </div>
      )}

      {/* 2. Fill Color (for Shapes only) */}
      {(!isSelected || (selectedAnnotation.type !== 'text' && selectedAnnotation.type !== 'ink' && selectedAnnotation.type !== 'arrow')) && (
        <div className="style-section">
          <div className="style-label">Fill Color</div>
          <div className="color-swatches">
            {/* Transparent option */}
            <div
              className={`color-swatch color-swatch-none ${fillColor === 'none' ? 'active' : ''}`}
              onClick={() => handleFillColorChange('none')}
            />
            {PRESET_COLORS.map((c) => (
              <div
                key={c}
                className={`color-swatch ${activeFillPreset === c ? 'active' : ''}`}
                style={{ backgroundColor: c }}
                onClick={() => handleFillColorChange(c)}
              />
            ))}
          </div>
        </div>
      )}

      {/* 3. Border Thickness */}
      {(!isSelected || (selectedAnnotation.type !== 'text' && selectedAnnotation.type !== 'ink')) && (
        <div className="style-section">
          <div className="style-label">Stroke Thickness</div>
          <div style={{ display: 'flex', gap: '4px' }}>
            {strokeWidths.map((w) => (
              <button
                key={w}
                className={`btn-tool ${strokeWidth === w ? 'active' : ''}`}
                style={{ flex: 1, padding: 0 }}
                onClick={() => handleStrokeWidthChange(w)}
              >
                {w}px
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4. Opacity */}
      <div className="style-section">
        <div className="style-label">Opacity</div>
        <div className="style-slider-container">
          <input
            type="range"
            min="0.1"
            max="1.0"
            step="0.05"
            value={opacity}
            className="style-slider"
            onChange={(e) => handleOpacityChange(parseFloat(e.target.value))}
          />
          <div className="style-value-display">{Math.round(opacity * 100)}%</div>
        </div>
      </div>

      {/* 5. Delete Action (Selected only) */}
      {isSelected && selectedAnnotation && (
        <div className="style-section" style={{ marginTop: 'auto' }}>
          <button
            className="btn-tool btn-primary"
            style={{ width: '100%', backgroundColor: '#ef4444', borderColor: '#ef4444', color: '#ffffff' }}
            onClick={() => onDeleteAnnotation(selectedAnnotation.id)}
          >
            <Trash2 size={16} />
            Delete Annotation
          </button>
        </div>
      )}
    </div>
  );
};
