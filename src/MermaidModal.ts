import { domElement, panel } from './dom'
import { getSurface } from './diagram'
import { exportMermaid, importMermaid } from './mermaid-codec.js'
export default function MermaidModal() {
  let open = false
  function setOpen(next) {
    const value = typeof next === 'function' ? next(open) : next
    if (!Object.is(open, value)) {
      open = value
      redraw()
    }
  }
  let tab = 'export'
  function setTab(next) {
    const value = typeof next === 'function' ? next(tab) : next
    if (!Object.is(tab, value)) {
      tab = value
      redraw()
    }
  }
  let copied = false
  function setCopied(next) {
    const value = typeof next === 'function' ? next(copied) : next
    if (!Object.is(copied, value)) {
      copied = value
      redraw()
    }
  }
  let importText = ''
  function setImportText(next) {
    const value = typeof next === 'function' ? next(importText) : next
    if (!Object.is(importText, value)) {
      importText = value
      redraw()
    }
  }
  let feedback = null
  function setFeedback(next) {
    const value = typeof next === 'function' ? next(feedback) : next
    if (!Object.is(feedback, value)) {
      feedback = value
      redraw()
    }
  }
  const fileInputRef = {
    current: null,
  }

  const { host, refresh: redraw, show } = panel('MermaidModal', draw)
  function draw() {
    const getExported = () => {
      if (!getSurface()?.model) return ''
      return exportMermaid(getSurface().model.exportData())
    }
    const handleOpen = () => {
      setImportText(getExported())
      setFeedback(null)
      setTab('export')
      setOpen(true)
    }
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(getExported())
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
      } catch {
        setFeedback({
          type: 'error',
          message: 'Clipboard copy failed — select and copy manually.',
        })
      }
    }
    const handleDownload = () => {
      const blob = new Blob([getExported()], {
        type: 'text/plain;charset=utf-8',
      })
      const href = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = href
      a.download = 'kanban.mmd'
      a.click()
      URL.revokeObjectURL(href)
    }
    const handleFileLoad = (e) => {
      const file = e.target.files?.[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        setImportText(String(reader.result || ''))
        setFeedback(null)
      }
      reader.readAsText(file)
      e.target.value = ''
    }
    const handleImport = () => {
      if (!getSurface()?.model) return
      const { data, warnings } = importMermaid(importText)
      if (data.groups.length === 0) {
        setFeedback({
          type: 'error',
          message: 'No columns found in the Mermaid kanban input.',
        })
        return
      }
      getSurface().model.clear()
      getSurface().model.load({
        data,
      })
      setTimeout(() => getSurface().relayout?.(), 0)
      if (warnings.length > 0) {
        setFeedback({
          type: 'warning',
          message: warnings.slice(0, 3).join('; '),
        })
      } else {
        setOpen(false)
      }
    }
    return [
      domElement(
        'button',
        {
          type: 'button',
          className: 'vjs-kanban-mermaid-btn',
          onClick: handleOpen,
        },
        'Mermaid',
      ),
      open &&
        domElement(
          'div',
          {
            className: 'vjs-mermaid-backdrop',
            onClick: () => setOpen(false),
            onWheel: (e) => e.stopPropagation(),
          },
          domElement(
            'div',
            {
              className: 'vjs-mermaid-modal',
              onClick: (e) => e.stopPropagation(),
            },
            domElement(
              'div',
              {
                className: 'vjs-mermaid-header',
              },
              domElement('h3', {}, 'Mermaid Kanban'),
              domElement(
                'button',
                {
                  type: 'button',
                  className: 'vjs-mermaid-close',
                  onClick: () => setOpen(false),
                  'aria-label': 'Close',
                },
                '\xD7',
              ),
            ),
            domElement(
              'div',
              {
                className: 'vjs-mermaid-tabs',
              },
              domElement(
                'button',
                {
                  type: 'button',
                  className: `vjs-mermaid-tab ${tab === 'export' ? 'active' : ''}`,
                  onClick: () => {
                    setTab('export')
                    setFeedback(null)
                  },
                },
                'Export',
              ),
              domElement(
                'button',
                {
                  type: 'button',
                  className: `vjs-mermaid-tab ${tab === 'import' ? 'active' : ''}`,
                  onClick: () => {
                    setTab('import')
                    setFeedback(null)
                  },
                },
                'Import',
              ),
            ),
            tab === 'export'
              ? domElement(
                  'div',
                  {
                    className: 'vjs-mermaid-body',
                  },
                  domElement('textarea', {
                    className: 'vjs-mermaid-code',
                    readOnly: true,
                    value: getExported(),
                    rows: 16,
                  }),
                  feedback &&
                    domElement(
                      'div',
                      {
                        className: `vjs-mermaid-feedback ${feedback.type}`,
                      },
                      feedback.message,
                    ),
                  domElement(
                    'div',
                    {
                      className: 'vjs-mermaid-actions',
                    },
                    domElement(
                      'button',
                      {
                        type: 'button',
                        className: 'vjs-mermaid-btn',
                        onClick: handleCopy,
                      },
                      copied ? 'Copied!' : 'Copy Mermaid',
                    ),
                    domElement(
                      'button',
                      {
                        type: 'button',
                        className: 'vjs-mermaid-btn vjs-mermaid-btn-primary',
                        onClick: handleDownload,
                      },
                      'Download .mmd',
                    ),
                  ),
                )
              : domElement(
                  'div',
                  {
                    className: 'vjs-mermaid-body',
                  },
                  domElement('textarea', {
                    className: 'vjs-mermaid-code',
                    value: importText,
                    onChange: (e) => {
                      setImportText(e.target.value)
                      setFeedback(null)
                    },
                    placeholder:
                      'kanban\n  todo[Todo]\n    task1[Build feature]@{ assigned: "Alex", priority: "High" }\n  done[Done]',
                    rows: 16,
                  }),
                  feedback &&
                    domElement(
                      'div',
                      {
                        className: `vjs-mermaid-feedback ${feedback.type}`,
                      },
                      feedback.message,
                    ),
                  domElement(
                    'div',
                    {
                      className: 'vjs-mermaid-actions',
                    },
                    domElement('input', {
                      ref: fileInputRef,
                      type: 'file',
                      accept: '.mmd,.mermaid,.txt',
                      style: {
                        display: 'none',
                      },
                      onChange: handleFileLoad,
                    }),
                    domElement(
                      'button',
                      {
                        type: 'button',
                        className: 'vjs-mermaid-btn',
                        onClick: () => fileInputRef.current?.click(),
                      },
                      'Load .mmd File',
                    ),
                    domElement(
                      'button',
                      {
                        type: 'button',
                        className: 'vjs-mermaid-btn vjs-mermaid-btn-primary',
                        onClick: handleImport,
                      },
                      'Import to Board',
                    ),
                  ),
                ),
          ),
        ),
    ]
  }
  return show()
}
