// Payment receipt utilities (aspect-ratio Canvas compression + PDF validation)
// and native <dialog>.showModal() preview modal bridge (`window.KdReceiptModal`).
window.KdReceiptUtils = (function () {
  const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
  const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
  const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024;
  const MAX_RAW_PDF_BYTES = 225280; // 220 KB raw -> <= ~300 KB base64
  const TARGET_IMAGE_DATA_URL_CHARS = 75000; // ~56 KB raw so 10-12 receipts fit comfortably in 1 MiB pilot workspaces
  const HARD_MAX_DATA_URL_CHARS = 320000;

  function inferMime(file) {
    const raw = String((file && file.type) || '').trim().toLowerCase();
    if (raw === 'image/jpg') return 'image/jpeg';
    if (ALLOWED_TYPES.includes(raw)) return raw;
    const name = String((file && file.name) || '').toLowerCase();
    if (/\.pdf$/.test(name)) return 'application/pdf';
    if (/\.png$/.test(name)) return 'image/png';
    if (/\.(jpe?g)$/.test(name)) return 'image/jpeg';
    if (/\.webp$/.test(name)) return 'image/webp';
    return raw;
  }

  function sanitizeReceiptName(name, mimeType) {
    const fallbackExt = mimeType === 'application/pdf' ? '.pdf' : mimeType === 'image/png' ? '.png' : mimeType === 'image/webp' ? '.webp' : '.jpg';
    const cleaned = String(name || '')
      .replace(/[\\/]+/g, '-')
      .replace(/[^\x20-\x7E]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);
    return cleaned || ('payment-receipt' + fallbackExt);
  }

  function dataUrlToBlob(dataUrl) {
    const str = String(dataUrl || '');
    const m = str.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return null;
    try {
      const mime = m[1];
      const bin = atob(m[2]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    } catch {
      return null;
    }
  }

  function readAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read the selected file.'));
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
  }

  function compressImage(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode this receipt image.'));
      img.onload = () => {
        const srcW = img.naturalWidth || img.width || 1;
        const srcH = img.naturalHeight || img.height || 1;
        const ladders = [
          [1280, 0.72],
          [1080, 0.56],
          [900, 0.52],
          [720, 0.48],
          [640, 0.42],
        ];
        let best = '';
        let bestMime = 'image/jpeg';

        for (let i = 0; i < ladders.length; i++) {
          const maxEdge = ladders[i][0];
          const quality = ladders[i][1];
          const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
          const w = Math.max(1, Math.round(srcW * scale));
          const h = Math.max(1, Math.round(srcH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Image compression is unavailable in this browser.'));
          // Fill white background so transparent PNG bank slips never render black in JPEG.
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          let candidate = '';
          let candidateMime = 'image/jpeg';
          try {
            const webp = canvas.toDataURL('image/webp', quality);
            if (webp.startsWith('data:image/webp;base64,')) {
              candidate = webp;
              candidateMime = 'image/webp';
            }
          } catch {}
          const jpeg = canvas.toDataURL('image/jpeg', quality);
          if (jpeg.startsWith('data:image/jpeg;base64,')) {
            if (!candidate || jpeg.length < candidate.length) {
              candidate = jpeg;
              candidateMime = 'image/jpeg';
            }
          }
          if (candidate && (!best || candidate.length < best.length)) {
            best = candidate;
            bestMime = candidateMime;
          }
          if (best && best.length <= TARGET_IMAGE_DATA_URL_CHARS) break;
        }

        if (!best || best.length > HARD_MAX_DATA_URL_CHARS) {
          return reject(new Error('Compressed receipt image is still too large (max 320 KB). Crop the transfer slip and try again.'));
        }
        resolve({ receiptData: best, receiptType: bestMime });
      };
      img.src = dataUrl;
    });
  }

  async function prepareReceiptFile(file) {
    if (!file) throw new Error('Choose a bank receipt image (PNG, JPEG, WebP) or PDF.');
    const mime = inferMime(file);
    if (!ALLOWED_TYPES.includes(mime)) {
      throw new Error('Unsupported file type. Upload a PNG, JPEG, WebP image or a PDF bank receipt.');
    }

    if (mime === 'application/pdf') {
      if (typeof file.size === 'number' && file.size > MAX_RAW_PDF_BYTES) {
        throw new Error('PDF receipt is too large (max 220 KB). Take a screenshot of the bank transfer slip as an image so Klozdesk can compress it automatically.');
      }
      const rawDataUrl = await readAsDataUrl(file);
      const comma = rawDataUrl.indexOf(',');
      const b64 = comma >= 0 ? rawDataUrl.slice(comma + 1) : '';
      // %PDF- in base64 always starts with JVBERi0
      if (!b64 || !b64.startsWith('JVBERi0')) {
        throw new Error('Selected file is not a valid PDF document.');
      }
      const normalizedUrl = 'data:application/pdf;base64,' + b64;
      if (normalizedUrl.length > HARD_MAX_DATA_URL_CHARS) {
        throw new Error('PDF receipt exceeds the 220 KB attachment limit. Screenshot the receipt as an image instead.');
      }
      return {
        receiptName: sanitizeReceiptName(file.name, 'application/pdf'),
        receiptType: 'application/pdf',
        receiptData: normalizedUrl,
      };
    }

    if (IMAGE_TYPES.includes(mime)) {
      if (typeof file.size === 'number' && file.size > MAX_RAW_IMAGE_BYTES) {
        throw new Error('Image is too large (max 10 MB before compression).');
      }
      const rawDataUrl = await readAsDataUrl(file);
      const compressed = await compressImage(rawDataUrl);
      const baseName = sanitizeReceiptName(file.name, compressed.receiptType);
      const ext = compressed.receiptType === 'image/webp' ? '.webp' : compressed.receiptType === 'image/png' ? '.png' : '.jpg';
      const finalName = /\.(png|jpe?g|webp)$/i.test(baseName)
        ? baseName.replace(/\.(png|jpe?g|webp)$/i, ext)
        : baseName;
      return {
        receiptName: finalName.slice(0, 180),
        receiptType: compressed.receiptType,
        receiptData: compressed.receiptData,
      };
    }

    throw new Error('Unsupported receipt format.');
  }

  return {
    ALLOWED_TYPES,
    MAX_RAW_PDF_BYTES,
    TARGET_IMAGE_DATA_URL_CHARS,
    HARD_MAX_DATA_URL_CHARS,
    sanitizeReceiptName,
    dataUrlToBlob,
    prepareReceiptFile,
  };
})();

window.KdReceiptModal = function KdReceiptModal({ config: c }) {
  const R = window.React;
  const h = R.createElement;
  const dialogRef = R.useRef(null);
  const closeBtnRef = R.useRef(null);
  const [blobUrl, setBlobUrl] = R.useState('');
  const data = c && c.receipt ? c.receipt : null;

  R.useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (data) {
      if (!el.open && typeof el.showModal === 'function') {
        try { el.showModal(); } catch {}
      }
      if (closeBtnRef.current && typeof closeBtnRef.current.focus === 'function') {
        closeBtnRef.current.focus();
      }
    } else if (el.open) {
      try { el.close(); } catch {}
    }
  }, [data]);

  // Blob object URL for PDF preview + safe download/open links, revoked strictly on change/unmount.
  R.useEffect(() => {
    if (!data || !data.receiptData || !window.KdReceiptUtils || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      setBlobUrl('');
      return;
    }
    const blob = window.KdReceiptUtils.dataUrlToBlob(data.receiptData);
    if (!blob) {
      setBlobUrl('');
      return;
    }
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => {
      try { URL.revokeObjectURL(url); } catch {}
    };
  }, [data?.receiptData]);

  // Safari fallback for closedby="any" light dismiss.
  R.useEffect(() => {
    const el = dialogRef.current;
    if (!el || (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype)) return;
    const isOutside = (e) => {
      const r = el.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e) => { pressedOutside = isOutside(e); };
    const onUp = (e) => { if (pressedOutside && isOutside(e) && el.open) el.close(); pressedOutside = false; };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleClose = () => {
    c?.onClose?.();
  };

  const isPdf = data?.receiptType === 'application/pdf';
  const downloadHref = blobUrl || data?.receiptData || '#';

  return h('dialog', {
    ref: dialogRef,
    className: 'kd-receipt-dialog',
    closedby: 'any',
    'aria-labelledby': data ? 'kd-receipt-title' : undefined,
    onClose: handleClose,
  },
    data ? h('div', { className: 'kd-receipt-shell' },
      h('header', { className: 'kd-receipt-head' },
        h('div', { className: 'kd-receipt-head-copy' },
          h('span', { className: 'kd-eyebrow' }, data.company || 'Payment receipt'),
          h('h2', { id: 'kd-receipt-title' }, (data.milestoneLabel || 'Milestone') + (data.amountLabel ? ' · ' + data.amountLabel : ''))
        ),
        h('button', {
          ref: closeBtnRef,
          type: 'button',
          className: 'kd-stage-panel-close',
          'aria-label': 'Close receipt preview',
          onClick: () => {
            const el = dialogRef.current;
            if (el && el.open) el.close();
            else c?.onClose?.();
          },
        }, h('i', { className: 'hgi-stroke hgi-cancel-01', 'aria-hidden': true }))
      ),
      h('div', { className: 'kd-receipt-meta' },
        h('span', { className: 'kd-tag' }, isPdf ? 'PDF' : 'Image'),
        h('strong', { className: 'kd-receipt-filename' }, data.receiptName || 'Receipt'),
        data.uploadedMeta ? h('small', null, data.uploadedMeta) : null,
        data.statusLabel ? h('span', { className: 'kd-status-pill kd-tone-' + (data.pillTone || 'idle') }, data.statusLabel) : null
      ),
      h('div', { className: 'kd-receipt-stage' },
        isPdf
          ? h('div', { className: 'kd-receipt-pdf-wrap' },
              blobUrl
                ? h('iframe', {
                    className: 'kd-receipt-pdf',
                    src: blobUrl,
                    title: data.receiptName || 'Payment receipt PDF',
                  })
                : null,
              h('div', { className: 'kd-receipt-pdf-fallback' },
                h('p', null, 'On some mobile browsers, embedded PDFs open best in a full tab or download.'),
                h('div', { className: 'kd-actions' },
                  blobUrl ? h('a', {
                    className: 'kd-evidence-button kd-secondary kd-compact-btn',
                    href: blobUrl,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                  }, h('i', { className: 'hgi-stroke hgi-link-square-01', 'aria-hidden': true }), 'Open PDF') : null,
                  h('a', {
                    className: 'kd-evidence-button kd-secondary kd-compact-btn',
                    href: downloadHref,
                    download: data.receiptName || 'payment-receipt.pdf',
                  }, h('i', { className: 'hgi-stroke hgi-download-01', 'aria-hidden': true }), 'Download PDF')
                )
              )
            )
          : h('img', {
              className: 'kd-receipt-img',
              src: data.receiptData,
              alt: data.receiptName || 'Payment receipt image',
            })
      ),
      h('footer', { className: 'kd-receipt-foot' },
        h('div', { className: 'kd-actions' },
          h('a', {
            className: 'kd-evidence-button kd-secondary kd-compact-btn',
            href: downloadHref,
            download: data.receiptName || 'payment-receipt',
          }, h('i', { className: 'hgi-stroke hgi-download-01', 'aria-hidden': true }), 'Download'),
          data.canShareFinance ? h('button', {
            type: 'button',
            className: 'kd-evidence-button kd-secondary kd-compact-btn',
            onClick: () => c?.onCopyVerifyLink?.(),
          }, h('i', { className: 'hgi-stroke hgi-link-01', 'aria-hidden': true }), 'Copy verify link') : null,
          data.canManageReceipt ? h('button', {
            type: 'button',
            className: 'kd-evidence-button kd-secondary kd-compact-btn',
            onClick: () => c?.onReplace?.(),
          }, h('i', { className: 'hgi-stroke hgi-upload-04', 'aria-hidden': true }), 'Replace receipt') : null,
          data.canManageReceipt ? h('button', {
            type: 'button',
            className: 'kd-evidence-button kd-confirm-btn-danger kd-compact-btn',
            onClick: () => c?.onRemove?.(),
          }, h('i', { className: 'hgi-stroke hgi-delete-02', 'aria-hidden': true }), 'Remove receipt') : null
        ),
        h('div', { className: 'kd-actions' },
          data.canVerify ? h('button', {
            type: 'button',
            className: 'kd-evidence-button kd-primary kd-compact-btn',
            onClick: () => c?.onVerify?.(),
          }, h('i', { className: 'hgi-stroke hgi-checkmark-circle-02', 'aria-hidden': true }), 'Verify payment') : null,
          h('button', {
            type: 'button',
            className: 'kd-evidence-button kd-secondary kd-compact-btn',
            onClick: () => {
              const el = dialogRef.current;
              if (el && el.open) el.close();
              else c?.onClose?.();
            },
          }, 'Close')
        )
      )
    ) : null
  );
};
