/* Shared popup presentation for add forms that previously expanded inline. */
(function () {
  'use strict';
  let active = null, observer = null;
  function closeFormModal(syncToggle) {
    if (!active) return;
    const current = active; active = null;
    if (observer) { observer.disconnect(); observer = null; }
    if (current.target && current.placeholder && current.placeholder.parentNode) {
      current.placeholder.parentNode.insertBefore(current.target, current.placeholder);
      current.placeholder.remove(); current.target.classList.add('hidden');
    } else if (current.target && current.target.isConnected) current.target.remove();
    current.overlay.remove(); document.body.classList.remove('form-modal-open');
    if (syncToggle && typeof current.onClose === 'function') current.onClose();
    if (current.trigger && current.trigger.isConnected) current.trigger.focus({ preventScroll: true });
  }
  function openFormModal(target, title, onClose) {
    if (!target || active) return;
    const placeholder = document.createComment('form-modal-return');
    target.parentNode.insertBefore(placeholder, target);
    const overlay = document.createElement('div');
    overlay.className = 'form-modal-overlay';
    overlay.innerHTML = '<section class="form-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="financeFormModalTitle"><header class="form-modal-header"><h2 id="financeFormModalTitle"></h2><button type="button" class="form-modal-close" aria-label="Close dialog">×</button></header><div class="form-modal-content"></div></section>';
    overlay.querySelector('#financeFormModalTitle').textContent = title;
    overlay.querySelector('.form-modal-content').appendChild(target);
    target.classList.remove('hidden'); document.body.appendChild(overlay); document.body.classList.add('form-modal-open');
    const trigger = document.activeElement; active = { target, placeholder, overlay, trigger, onClose };
    const close = () => closeFormModal(true);
    overlay.querySelector('.form-modal-close').addEventListener('click', close);
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    observer = new MutationObserver(() => { if (active && (!target.isConnected || target.classList.contains('hidden'))) closeFormModal(false); });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
    const first = target.querySelector('input:not([type=hidden]),select,textarea,button');
    if (first) requestAnimationFrame(() => first.focus({ preventScroll: true }));
  }
  function wrapToggle(name, targetId, title) {
    const original = window[name];
    if (typeof original !== 'function' || original.__modalWrapped) return;
    const wrapped = function () {
      const target = document.getElementById(targetId);
      if (active && active.target === target) { closeFormModal(false); return original.apply(this, arguments); }
      const result = original.apply(this, arguments);
      const candidate = document.getElementById(targetId);
      if (candidate && !candidate.classList.contains('hidden')) openFormModal(candidate, title, () => original.apply(this, []));
      return result;
    };
    wrapped.__modalWrapped = true; window[name] = wrapped;
  }
  function installModalCloseControls(root) {
    (root || document).querySelectorAll('.modal-overlay').forEach(overlay => {
      if (overlay.id === 'salaryAddForm') return; // The shared popup supplies its only close control.
      const dialog = overlay.querySelector('.modal');
      if (!dialog) return;
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      const heading = dialog.querySelector('h1, h2, h3, h4, .modal-title');
      if (heading) {
        if (!heading.id) heading.id = 'dialog-title-' + (overlay.id || Math.random().toString(36).slice(2, 8));
        dialog.setAttribute('aria-labelledby', heading.id);
      }
      if (dialog.querySelector('.modal-close-btn,[onclick*="closeModal"],[onclick*="closeConfirmModal"],[aria-label*="Close"],.modal-header button,.modal-header .icon-btn')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'modal-close-btn';
      button.setAttribute('aria-label', 'Close dialog');
      button.title = 'Close';
      button.textContent = '×';
      button.addEventListener('click', () => {
        if (overlay.id === 'confirmModal' && typeof window.closeConfirmModal === 'function') window.closeConfirmModal();
        else if (typeof window.closeModal === 'function' && overlay.id) window.closeModal(overlay.id);
        else overlay.classList.add('hidden');
      });
      dialog.appendChild(button);
    });
  }
  installModalCloseControls(document);
  const modalObserver = new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(node => {
      if (node.nodeType === 1) {
        if (node.matches?.('.modal-overlay')) installModalCloseControls(node.parentNode || document);
        else if (node.querySelector?.('.modal-overlay')) installModalCloseControls(node);
      }
    }));
  });
  modalObserver.observe(document.body, { childList: true, subtree: true });

  window.openFinanceFormModal = function (id, title) {
    const target = document.getElementById(id);
    if (target && !active) openFormModal(target, title || 'Add details', function () {});
  };
  window.closeFinanceFormModal = function () { closeFormModal(false); };

  function trapFocusInVisibleModal(event) {
    if (event.key !== 'Tab') return;
    const overlays = Array.from(document.querySelectorAll('.modal-overlay'))
      .filter(overlay => !overlay.classList.contains('hidden'));
    const overlay = overlays[overlays.length - 1];
    if (!overlay) return;
    const dialog = overlay.querySelector('.modal');
    if (!dialog) return;
    const focusable = Array.from(dialog.querySelectorAll('a[href],button:not([disabled]),input:not([type="hidden"]):not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'))
      .filter(element => element.offsetParent !== null);
    if (!focusable.length) {
      event.preventDefault();
      dialog.setAttribute('tabindex', '-1');
      dialog.focus({ preventScroll: true });
      return;
    }
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (!overlay.contains(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus({ preventScroll: true });
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }
  function trapFocusInActiveFormModal(event) {
    if (event.key !== 'Tab' || !active) return;
    const focusable = Array.from(active.overlay.querySelectorAll('a[href],button:not([disabled]),input:not([type="hidden"]):not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'))
      .filter(element => element.offsetParent !== null);
    if (!focusable.length) {
      event.preventDefault();
      const dialog = active.overlay.querySelector('.form-modal-dialog');
      if (dialog) {
        dialog.setAttribute('tabindex', '-1');
        dialog.focus({ preventScroll: true });
      }
      return;
    }
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (!active.overlay.contains(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus({ preventScroll: true });
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }
  document.addEventListener('keydown', event => {
    if (!active) { trapFocusInVisibleModal(event); return; }
    if (event.key === 'Escape') { event.preventDefault(); closeFormModal(true); return; }
    trapFocusInActiveFormModal(event);
  });
  wrapToggle('toggleAccountsForm', 'accountsFormBox', 'Add account');
  window.setFormFieldError = function (inputId, message) {
    const field = document.getElementById(inputId);
    if (!field) return;
    const wrap = field.closest('.ff') || field.parentElement;
    field.setAttribute('aria-invalid', 'true');
    if (wrap) {
      wrap.classList.add('is-invalid');
      let error = wrap.querySelector('.field-error');
      if (!error) { error = document.createElement('span'); error.className = 'field-error'; wrap.appendChild(error); }
      error.id = (field.id || inputId) + '-error';
      error.textContent = message || 'Please check this field.';
      const descriptions = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      if (!descriptions.includes(error.id)) descriptions.push(error.id);
      field.setAttribute('aria-describedby', descriptions.join(' '));
    }
    field.focus({ preventScroll: true });
  };
  window.validateRequiredFields = function (requirements, message) {
    const invalid = [];
    (requirements || []).forEach(requirement => {
      const spec = typeof requirement === 'string' ? { id: requirement } : requirement || {};
      const field = document.getElementById(spec.id);
      if (!field) return;
      const value = String(field.value ?? '').trim();
      let valid = value.length > 0;
      if (valid && spec.type === 'money') {
        const parsed = typeof window.parseMoney === 'function'
          ? window.parseMoney(value)
          : Number(value.replace(/[^0-9.-]/g, ''));
        valid = Number.isFinite(parsed) && parsed > 0;
      }
      if (!valid) {
        window.setFormFieldError?.(spec.id, spec.type === 'money' ? 'Enter an amount greater than zero.' : 'This field is required.');
        invalid.push(field);
      }
    });
    if (invalid.length) {
      if (typeof window.toast === 'function') window.toast(message || 'Please check the highlighted fields.');
      invalid[0].focus?.({ preventScroll: true });
      return false;
    }
    return true;
  };
  window.clearFormFieldError = function (field) {
    if (!field) return;
    field.removeAttribute('aria-invalid');
    const errorId = (field.id || '') + '-error';
    const descriptions = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    const remaining = descriptions.filter(id => id !== errorId);
    if (remaining.length) field.setAttribute('aria-describedby', remaining.join(' '));
    else field.removeAttribute('aria-describedby');
    const wrap = field.closest('.ff') || field.parentElement;
    if (wrap) { wrap.classList.remove('is-invalid'); wrap.querySelector('.field-error')?.remove(); }
  };
  ['input', 'change'].forEach(type => document.addEventListener(type, event => { if (event.target.matches('input,select,textarea')) window.clearFormFieldError(event.target); }));
  // Validate required controls consistently before any modal action can save.
  document.addEventListener('click', function (event) {
    const button = event.target.closest('button');
    if (!button || !/save|add|update|submit|confirm/i.test((button.textContent || '') + ' ' + (button.getAttribute('onclick') || ''))) return;
    const overlay = button.closest('.modal-overlay,.form-modal-overlay');
    if (!overlay) return;
    const dialog = button.closest('.modal') || button.closest('.form-modal-dialog');
    if (!dialog) return;
    const fields = Array.from(dialog.querySelectorAll('input[required],select[required],textarea[required]'))
      .filter(field => !field.disabled && field.type !== 'hidden' && field.getClientRects().length);
    const invalid = fields.find(field => !field.checkValidity());
    if (invalid) {
      event.preventDefault();
      event.stopImmediatePropagation();
      fields.forEach(field => {
        if (!field.checkValidity()) window.setFormFieldError(field.id, field.validationMessage || 'This field is required.');
        else window.clearFormFieldError(field);
      });
      invalid.focus({ preventScroll: true });
      invalid.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, true);

  // Render data tooltips in a body-level layer so animated cards and the
  // sidebar cannot create a lower stacking context than the tooltip.
  let globalDataTooltip = null;
  let globalDataTooltipOwner = null;
  function closeGlobalDataTooltip() {
    if (globalDataTooltip) globalDataTooltip.remove();
    globalDataTooltip = null;
    globalDataTooltipOwner = null;
  }
  function showGlobalDataTooltip(tip) {
    if (!tip) return;
    if (globalDataTooltip && globalDataTooltipOwner === tip) return;
    closeGlobalDataTooltip();
    const bubble = document.createElement('div');
    bubble.className = 'global-data-tooltip';
    bubble.setAttribute('role', 'tooltip');
    bubble.textContent = tip.getAttribute('data-tooltip') || '';
    bubble._owner = tip;
    document.body.appendChild(bubble);
    globalDataTooltip = bubble;
    globalDataTooltipOwner = tip;
    tip.setAttribute('tabindex', '0');
    const rect = tip.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 24);
    bubble.style.width = width + 'px';
    const measured = bubble.getBoundingClientRect();
    const left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.left + rect.width / 2 - width / 2));
    let top = rect.top - measured.height - 10;
    if (top < 12) top = Math.min(window.innerHeight - measured.height - 12, rect.bottom + 10);
    bubble.style.left = left + 'px';
    bubble.style.top = Math.max(12, top) + 'px';
  }
  document.addEventListener('pointerover', function (event) {
    const tip = event.target.closest?.('.info-icon[data-tooltip],.info-tooltip[data-tooltip]');
    if (tip) showGlobalDataTooltip(tip);
  });
  // Keep the bubble open long enough to read; a click elsewhere, Escape,
  // scroll or resize dismisses it.
  document.addEventListener('focusin', function (event) {
    const tip = event.target.closest?.('.info-icon[data-tooltip],.info-tooltip[data-tooltip]');
    if (tip) showGlobalDataTooltip(tip);
  });
  document.addEventListener('click', function (event) {
    const tip = event.target.closest?.('.info-icon[data-tooltip],.info-tooltip[data-tooltip]');
    if (!tip) { closeGlobalDataTooltip(); return; }
    event.preventDefault();
    event.stopPropagation();
    showGlobalDataTooltip(tip);
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeGlobalDataTooltip(); });
  window.addEventListener('scroll', closeGlobalDataTooltip, true);
  window.addEventListener('resize', closeGlobalDataTooltip);
  window.togglePasswordVisibility = function (inputId, button) {
    const input = document.getElementById(inputId);
    if (!input || !button) return;
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    button.textContent = reveal ? 'Hide' : 'Show';
    button.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
    button.setAttribute('aria-pressed', String(reveal));
  };
  wrapToggle('toggleAddDebtForm', 'addDebtFormBox', 'Add debt');
  wrapToggle('toggleAddCreditScoreForm', 'addCreditScoreFormBox', 'Add credit score');
  wrapToggle('toggleAddBillForm', 'addBillDrawer', 'Add bill');

  const originalProperty = window.toggleAddPropertyForm;
  if (typeof originalProperty === 'function' && !originalProperty.__modalWrapped) {
    const wrapped = function () {
      if (active?.target?.id === 'addPropertyCard') { closeFormModal(false); return originalProperty.apply(this, arguments); }
      const result = originalProperty.apply(this, arguments), target = document.getElementById('addPropertyCard');
      if (target) openFormModal(target, 'Add property', () => originalProperty.apply(this, []));
      return result;
    };
    wrapped.__modalWrapped = true; window.toggleAddPropertyForm = wrapped;
  }
  const originalEditProperty = window.openEditProperty;
  if (typeof originalEditProperty === 'function' && !originalEditProperty.__modalWrapped) {
    const wrapped = function (index) {
      const result = originalEditProperty.apply(this, arguments);
      const target = document.getElementById('propCard_' + index);
      if (target) openFormModal(target, 'Edit property', () => window.cancelEditProperty?.(index));
      return result;
    };
    wrapped.__modalWrapped = true;
    window.openEditProperty = wrapped;
  }

  const originalRented = window.toggleAddRentedPropertyForm;
  if (typeof originalRented === 'function' && !originalRented.__modalWrapped) {
    const wrapped = function () {
      if (active?.target?.id === 'addRentedPropertyCard') { closeFormModal(false); return originalRented.apply(this, arguments); }
      const result = originalRented.apply(this, arguments), target = document.getElementById('addRentedPropertyCard');
      if (target) openFormModal(target, 'Add rental details', () => originalRented.apply(this, []));
      return result;
    };
    wrapped.__modalWrapped = true; window.toggleAddRentedPropertyForm = wrapped;
  }
})();

// Shared inline validation feedback for native form constraints.
(() => {
  const clearError = field => {
    field.removeAttribute("aria-invalid");
    const id = field.getAttribute("aria-describedby");
    if (id) { const error = document.getElementById(id); if (error?.classList.contains("form-field-error")) error.remove(); }
  };
  const showError = field => {
    if (!field || !field.willValidate || field.validity.valid) { if (field) clearError(field); return; }
    field.setAttribute("aria-invalid","true");
    const id = field.id ? field.id + "-validation-error" : "field-error-" + Math.random().toString(36).slice(2);
    let error = document.getElementById(id);
    if (!error) { error = document.createElement("small"); error.id = id; error.className = "form-field-error"; field.insertAdjacentElement("afterend",error); }
    error.textContent = field.validationMessage || "Check this value and try again.";
    const described = new Set((field.getAttribute("aria-describedby") || "").split(/\\s+/).filter(Boolean)); described.add(id); field.setAttribute("aria-describedby",[...described].join(" "));
  };
  document.addEventListener("invalid",event => showError(event.target),true);
  document.addEventListener("focusout",event => { const field=event.target; if(field?.matches?.("input,select,textarea")) { field.dataset.validationTouched="true"; showError(field); } },true);
  document.addEventListener("input",event => { const field=event.target; if(field?.dataset?.validationTouched==="true" && field.checkValidity()) clearError(field); else if(field?.dataset?.validationTouched==="true") showError(field); },true);
  document.addEventListener("change",event => { const field=event.target; if(field?.dataset?.validationTouched==="true") showError(field); },true);
})();


// Apply consistent thousands separators to labelled GBP and money fields on blur.
(() => {
  document.addEventListener("focusout", event => {
    const field = event.target;
    if (!field?.matches?.('input[type="text"],input:not([type])')) return;
    const label = field.closest("label")?.textContent || (field.id ? document.querySelector('label[for="' + field.id.replace(/["\\\\]/g,"") + '"]')?.textContent : "") || "";
    const moneyField = field.matches(".money-input,[data-format=\"money\"]") || /£|\\b(amount|balance|salary|price|deposit|rent|value|income|cost|payment)\\b/i.test(label);
    if (!moneyField || !field.value.trim()) return;
    const amount = typeof parseMoney === "function" ? parseMoney(field.value) : Number(String(field.value).replace(/[£,\\s]/g,""));
    if (!Number.isFinite(amount)) return;
    const currency = field.value.trim().startsWith("£") || label.includes("£");
    field.value = (currency ? "£" : "") + amount.toLocaleString("en-GB",{maximumFractionDigits:2});
  }, true);
})();
