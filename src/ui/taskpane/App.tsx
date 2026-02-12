import React, { useState, useCallback, useEffect, useRef } from 'react';
import './taskpane.css';
import { convertMarkupWithSettings } from '../../pipeline';
import { insertIntoWord } from '../../renderer/word-inserter';
import { DEFAULT_STYLE_MAPPING } from '../../settings';
import { formatSingleDiagnostic } from '../../diagnostics';
import { StyleMapping } from '../../types/settings';
import { DiagnosticMessage } from '../../types/diagnostics';
import { RenderResult } from '../../types/renderer';

type TabId = 'input' | 'preview' | 'settings';

const App: React.FC = () => {
  const [markupInput, setMarkupInput] = useState('');
  const [previewHtml, setPreviewHtml] = useState('');
  const [renderResult, setRenderResult] = useState<RenderResult | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticMessage[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>('input');
  const [settings, setSettings] = useState<StyleMapping>({
    ...DEFAULT_STYLE_MAPPING,
    heading: { ...DEFAULT_STYLE_MAPPING.heading },
  });
  const [isConverting, setIsConverting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Ready');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Live preview: debounce conversion on input change
  const updatePreview = useCallback(
    (input: string, currentSettings: StyleMapping) => {
      if (!input.trim()) {
        setPreviewHtml('');
        setRenderResult(null);
        setDiagnostics([]);
        setStatusMessage('Ready');
        return;
      }

      try {
        const result = convertMarkupWithSettings(input, currentSettings);
        setPreviewHtml(result.renderResult.html ?? '');
        setRenderResult(result.renderResult);
        setDiagnostics(result.diagnostics);
        setStatusMessage(`Converted — ${result.diagnostics.length} diagnostic(s)`);
      } catch (err) {
        setDiagnostics([
          {
            severity: 'error',
            message: `Conversion error: ${err instanceof Error ? err.message : String(err)}`,
          },
        ]);
        setStatusMessage('Conversion failed');
      }
    },
    []
  );

  // Debounced preview update
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      updatePreview(markupInput, settings);
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [markupInput, settings, updatePreview]);

  // Insert into Word
  const handleConvert = useCallback(async () => {
    if (!renderResult) return;
    setIsConverting(true);
    setStatusMessage('Inserting into Word...');
    try {
      await insertIntoWord(renderResult);
      setStatusMessage('Inserted successfully');
    } catch (err) {
      setStatusMessage(
        `Insertion failed: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setIsConverting(false);
    }
  }, [renderResult]);

  // Clear input
  const handleClear = useCallback(() => {
    setMarkupInput('');
    setPreviewHtml('');
    setRenderResult(null);
    setDiagnostics([]);
    setStatusMessage('Ready');
  }, []);

  // File import
  const handleFileImport = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text === 'string') {
        setMarkupInput(text);
      }
    };
    reader.readAsText(file);
    // Reset the input so the same file can be re-imported
    e.target.value = '';
  }, []);

  // Settings change handler
  const handleSettingChange = useCallback(
    (key: string, value: string) => {
      setSettings((prev) => {
        if (key.startsWith('heading.')) {
          const level = key.split('.')[1];
          return {
            ...prev,
            heading: { ...prev.heading, [level]: value },
          };
        }
        return { ...prev, [key]: value };
      });
    },
    []
  );

  return (
    <div className="app">
      <header className="header" role="banner">
        Markup Converter
      </header>

      <nav className="tab-bar" role="tablist" aria-label="Main navigation">
        <button
          role="tab"
          aria-selected={activeTab === 'input'}
          aria-controls="panel-input"
          className={activeTab === 'input' ? 'active' : ''}
          onClick={() => setActiveTab('input')}
        >
          Input
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'preview'}
          aria-controls="panel-preview"
          className={activeTab === 'preview' ? 'active' : ''}
          onClick={() => setActiveTab('preview')}
        >
          Preview
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'settings'}
          aria-controls="panel-settings"
          className={activeTab === 'settings' ? 'active' : ''}
          onClick={() => setActiveTab('settings')}
        >
          Settings
        </button>
      </nav>

      <div className="content">
        {/* Input tab */}
        {activeTab === 'input' && (
          <div id="panel-input" role="tabpanel" className="input-area">
            <div className="file-import">
              <label htmlFor="file-input">
                Import file:{' '}
                <input
                  id="file-input"
                  type="file"
                  accept=".md,.markdown,.txt"
                  onChange={handleFileImport}
                  aria-label="Import Markdown file"
                />
              </label>
            </div>
            <textarea
              value={markupInput}
              onChange={(e) => setMarkupInput(e.target.value)}
              placeholder="Paste or type Markdown here..."
              aria-label="Markdown input editor"
              spellCheck={false}
            />
          </div>
        )}

        {/* Preview tab */}
        {activeTab === 'preview' && (
          <div id="panel-preview" role="tabpanel" className="preview-area">
            {previewHtml ? (
              <div
                className="preview-content"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            ) : (
              <div className="preview-empty">
                No preview available. Enter Markdown in the Input tab.
              </div>
            )}
          </div>
        )}

        {/* Settings tab */}
        {activeTab === 'settings' && (
          <div id="panel-settings" role="tabpanel" className="settings-panel">
            <h3>Style Mapping</h3>
            {['1', '2', '3', '4', '5', '6'].map((level) => (
              <div className="setting-row" key={`heading-${level}`}>
                <label htmlFor={`heading-${level}`}>Heading {level}:</label>
                <input
                  id={`heading-${level}`}
                  type="text"
                  value={settings.heading[level] ?? ''}
                  onChange={(e) =>
                    handleSettingChange(`heading.${level}`, e.target.value)
                  }
                />
              </div>
            ))}
            <div className="setting-row">
              <label htmlFor="setting-paragraph">Paragraph:</label>
              <input
                id="setting-paragraph"
                type="text"
                value={settings.paragraph}
                onChange={(e) => handleSettingChange('paragraph', e.target.value)}
              />
            </div>
            <div className="setting-row">
              <label htmlFor="setting-codeBlock">Code Block:</label>
              <input
                id="setting-codeBlock"
                type="text"
                value={settings.codeBlock}
                onChange={(e) => handleSettingChange('codeBlock', e.target.value)}
              />
            </div>
            <div className="setting-row">
              <label htmlFor="setting-inlineCode">Inline Code:</label>
              <input
                id="setting-inlineCode"
                type="text"
                value={settings.inlineCode}
                onChange={(e) => handleSettingChange('inlineCode', e.target.value)}
              />
            </div>
            <div className="setting-row">
              <label htmlFor="setting-blockquote">Blockquote:</label>
              <input
                id="setting-blockquote"
                type="text"
                value={settings.blockquote}
                onChange={(e) => handleSettingChange('blockquote', e.target.value)}
              />
            </div>
            <div className="setting-row">
              <label htmlFor="setting-table">Table:</label>
              <input
                id="setting-table"
                type="text"
                value={settings.table}
                onChange={(e) => handleSettingChange('table', e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Diagnostics */}
      {diagnostics.length > 0 && (
        <div
          className="diagnostics-panel"
          role="log"
          aria-label="Conversion diagnostics"
          aria-live="polite"
        >
          {diagnostics.map((d, i) => (
            <div
              key={i}
              className={`diagnostic-item diagnostic-${d.severity}`}
            >
              {formatSingleDiagnostic(d)}
            </div>
          ))}
        </div>
      )}

      {/* Action bar */}
      <div className="action-bar">
        <button
          className="btn-primary"
          onClick={handleConvert}
          disabled={!renderResult || isConverting}
          aria-label="Convert and insert into Word document"
        >
          {isConverting ? 'Inserting...' : 'Convert'}
        </button>
        <button
          className="btn-secondary"
          onClick={handleClear}
          aria-label="Clear input and preview"
        >
          Clear
        </button>
      </div>

      {/* Status bar */}
      <div className="status-bar" role="status" aria-live="polite">
        {statusMessage}
      </div>
    </div>
  );
};

export default App;
