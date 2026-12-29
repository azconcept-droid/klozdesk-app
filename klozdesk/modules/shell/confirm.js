// Accessible Klozdesk confirmation modal built on native <dialog>.showModal().
window.KdConfirmModal = function KdConfirmModal({ config: c }) {
  const R = window.React, h = R.createElement;
  const dialogRef = R.useRef(null);
  const cancelBtnRef = R.useRef(null);
  const confirmBtnRef = R.useRef(null);
  const data = c && c.dialog ? c.dialog : null;

  R.useEffect(() => {
    c?.onMount?.(true);
    return () => c?.onMount?.(false);
  }, []);

  R.useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (data) {
      if (!el.open && typeof el.showModal === 'function') {
        try { el.showModal(); } catch {}
      }
      const isPositive = data.tone === 'positive';
      const target = isPositive ? confirmBtnRef.current : cancelBtnRef.current;
      if (target && typeof target.focus === 'function') target.focus();
    } else if (el.open) {
      try { el.close(); } catch {}
    }
  }, [data]);

  // Safari fallback for closedby="any" light dismiss (press + release outside dialog bounds).
  R.useEffect(() => {
    const el = dialogRef.current;
    if (!el || (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype)) return;
    const isOutside = (e) => {
      const r = el.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e) => { pressedOutside = isOutside(e); };
    const onUp = (e) => { if (pressedOutside && isOutside(e) && el.open) el.close('cancel'); pressedOutside = false; };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleClose = () => {
    const el = dialogRef.current;
    const confirmed = el?.returnValue === 'confirm';
    if (el) el.returnValue = '';
    c?.onResolve?.(confirmed);
  };

  const tone = data?.tone || 'warning';
  const iconMap = { danger: 'hgi-alert-02', warning: 'hgi-alert-02', positive: 'hgi-checkmark-circle-02', info: 'hgi-information-circle' };
  const iconToneMap = { danger: 'red', warning: 'amber', positive: 'green', info: 'blue' };
  const iconName = data?.icon || iconMap[tone] || 'hgi-alert-02';
  const iconTone = iconToneMap[tone] || 'amber';
  const confirmCls = tone === 'danger'
    ? 'kd-evidence-button kd-confirm-btn-danger'
    : 'kd-evidence-button kd-primary kd-set-sm-btn';

  return h('dialog', {
    ref: dialogRef,
    className: 'kd-confirm-dialog',
    closedby: 'any',
    'aria-labelledby': data ? 'kd-confirm-title' : undefined,
    'aria-describedby': data?.message ? 'kd-confirm-desc' : undefined,
    onClose: handleClose,
  },
    data ? h('form', { method: 'dialog', className: 'kd-confirm-form' },
      h('div', { className: 'kd-confirm-body' },
        h('span', { className: 'kd-set-icon kd-confirm-badge kd-set-icon-' + iconTone, 'aria-hidden': true },
          h('i', { className: 'hgi-stroke ' + iconName, 'aria-hidden': true })
        ),
        h('div', { className: 'kd-confirm-copy' },
          h('h1', { id: 'kd-confirm-title' }, data.title || 'Confirm action'),
          data.message ? h('p', { id: 'kd-confirm-desc' }, data.message) : null
        )
      ),
      h('div', { className: 'kd-confirm-foot' },
        h('button', {
          ref: cancelBtnRef,
          type: 'submit',
          value: 'cancel',
          className: 'kd-evidence-button kd-secondary kd-set-sm-btn',
        }, data.cancelLabel || 'Cancel'),
        h('button', {
          ref: confirmBtnRef,
          type: 'submit',
          value: 'confirm',
          className: confirmCls,
        }, data.confirmLabel || 'Confirm')
      )
    ) : null
  );
};
