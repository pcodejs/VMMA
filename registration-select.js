(() => {
  'use strict';
  let active;
  const controls = [];
  const source = option => window.VMAA_I18N.sourceText(option);

  function close() {
    if (!active) return;
    const { button, popup } = active;
    if (popup.popover && popup.matches(':popover-open')) popup.hidePopover();
    popup.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.removeAttribute('aria-activedescendant');
    active = null;
  }

  function enhance(form) {
    form.querySelectorAll('select').forEach((select, index) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'registration-select';
      select.before(wrapper);
      wrapper.append(select);
      select.classList.add('registration-select-native');
      select.tabIndex = -1;
      select.setAttribute('aria-hidden', 'true');

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'registration-select-trigger';
      button.setAttribute('role', 'combobox');
      button.setAttribute('aria-haspopup', 'listbox');
      button.setAttribute('aria-expanded', 'false');
      const label = select.closest('label').querySelector('span');
      label.id ||= `registration-select-label-${index}`;
      const value = document.createElement('span');
      value.id = `registration-select-value-${index}`;
      button.setAttribute('aria-labelledby', `${label.id} ${value.id}`);
      button.append(value);
      const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      arrow.setAttribute('viewBox', '0 0 24 24');
      arrow.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'm6 9 6 6 6-6');
      arrow.append(path);
      button.append(arrow);
      wrapper.append(button);

      const error = document.createElement('small');
      error.id = `registration-select-error-${index}`;
      error.className = 'registration-select-error';
      error.hidden = true;
      select.closest('label').append(error);
      button.setAttribute('aria-describedby', [select.getAttribute('aria-describedby'), error.id].filter(Boolean).join(' '));

      const popup = document.createElement('div');
      popup.className = 'registration-select-menu';
      popup.id = `registration-select-menu-${index}`;
      popup.setAttribute('role', 'listbox');
      popup.setAttribute('aria-labelledby', label.id);
      popup.hidden = true;
      if (typeof popup.showPopover === 'function') popup.popover = 'manual';
      select.closest('dialog').append(popup);
      button.setAttribute('aria-controls', popup.id);
      button.setAttribute('aria-required', String(select.required));
      let cursor = 0;
      let search = '';
      let lastTyped = 0;

      function sync() {
        value.textContent = source(select.selectedOptions[0] || select.options[0]);
        const disabled = select.matches(':disabled');
        if (button.disabled !== disabled) button.disabled = disabled;
        button.setAttribute('aria-required', String(select.required));
        if (button.disabled && active?.button === button) close();
        if (select.validity.valid) {
          button.removeAttribute('aria-invalid');
          error.hidden = true;
          error.textContent = '';
        }
      }

      function highlight(next) {
        const options = [...popup.children];
        cursor = Math.max(0, Math.min(next, options.length - 1));
        options.forEach((option, optionIndex) => option.classList.toggle('is-active', optionIndex === cursor));
        button.setAttribute('aria-activedescendant', options[cursor].id);
        const option = options[cursor];
        if (option.offsetTop < popup.scrollTop) popup.scrollTop = option.offsetTop;
        else if (option.offsetTop + option.offsetHeight > popup.scrollTop + popup.clientHeight) popup.scrollTop = option.offsetTop + option.offsetHeight - popup.clientHeight;
      }

      function choose(optionIndex) {
        if (select.options[optionIndex].disabled) return;
        select.selectedIndex = optionIndex;
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
        sync();
        close();
        button.focus({ preventScroll: true });
      }

      function position() {
        const bounds = button.getBoundingClientRect();
        const dialog = select.closest('dialog').getBoundingClientRect();
        const toolbarBottom = select.closest('dialog').querySelector('.registration-toolbar').getBoundingClientRect().bottom;
        const topLimit = Math.max(dialog.top, toolbarBottom) + 8;
        const bottomLimit = Math.min(innerHeight, dialog.bottom) - 8;
        if (bounds.bottom <= topLimit || bounds.top >= bottomLimit) { close(); return; }
        const below = bottomLimit - bounds.bottom - 6;
        const above = bounds.top - topLimit - 6;
        const upwards = below < 200 && above > below;
        popup.style.width = `${Math.min(bounds.width, innerWidth - 32)}px`;
        popup.style.left = `${Math.max(16, Math.min(bounds.left, innerWidth - bounds.width - 16))}px`;
        popup.style.maxHeight = `${Math.min(320, Math.max(96, upwards ? above : below))}px`;
        popup.style.top = `${upwards ? bounds.top - popup.offsetHeight - 6 : bounds.bottom + 6}px`;
      }

      function open() {
        if (button.disabled) return;
        close();
        popup.replaceChildren();
        [...select.options].forEach((option, optionIndex) => {
          const item = document.createElement('div');
          item.id = `${popup.id}-${optionIndex}`;
          item.setAttribute('role', 'option');
          item.setAttribute('aria-selected', String(option.selected));
          item.setAttribute('aria-disabled', String(option.disabled));
          item.textContent = window.VMAA_I18N.t(source(option));
          item.addEventListener('pointermove', () => highlight(optionIndex));
          item.addEventListener('pointerdown', event => event.preventDefault());
          item.addEventListener('click', () => choose(optionIndex));
          popup.append(item);
        });
        popup.hidden = false;
        if (popup.popover) popup.showPopover();
        active = { button, popup, position };
        position();
        if (!active) return;
        button.setAttribute('aria-expanded', 'true');
        highlight(Math.max(0, select.selectedIndex));
      }

      button.addEventListener('click', () => active?.button === button ? close() : open());
      button.addEventListener('keydown', event => {
        const isOpen = active?.button === button;
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          event.preventDefault();
          if (!isOpen) open();
          highlight(event.key === 'Home' ? 0 : event.key === 'End' ? select.options.length - 1 : isOpen ? cursor + (event.key === 'ArrowDown' ? 1 : -1) : cursor);
        } else if (['Enter', ' '].includes(event.key)) {
          event.preventDefault();
          if (isOpen) choose(cursor); else open();
        } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          if (!isOpen) open();
          search = Date.now() - lastTyped > 700 ? event.key : search + event.key;
          lastTyped = Date.now();
          const match = [...select.options].findIndex(option => window.VMAA_I18N.t(source(option)).toLocaleLowerCase().startsWith(search.toLocaleLowerCase()));
          if (match >= 0) highlight(match);
        }
      });
      select.addEventListener('change', sync);
      select.addEventListener('focus', () => button.focus());
      select.addEventListener('invalid', event => {
        event.preventDefault();
        error.textContent = select.validationMessage;
        error.hidden = false;
        button.setAttribute('aria-invalid', 'true');
        button.focus();
      });
      controls.push(sync);
      sync();
    });
    new MutationObserver(() => controls.forEach(sync => sync())).observe(form, { subtree: true, attributes: true, attributeFilter: ['disabled', 'required'] });
    form.addEventListener('reset', () => { close(); queueMicrotask(() => controls.forEach(sync => sync())); });
    form.closest('dialog').addEventListener('close', close);
  }

  document.addEventListener('pointerdown', event => {
    if (active && !active.button.contains(event.target) && !active.popup.contains(event.target)) close();
  });
  document.addEventListener('keydown', event => {
    if (!active) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    else if (event.key === 'Tab') close();
  }, true);
  document.addEventListener('scroll', event => { if (active && event.target !== active.popup) active.position(); }, true);
  window.addEventListener('resize', close);
  document.addEventListener('vmaa:languagechange', () => { close(); controls.forEach(sync => sync()); });
  window.VMAA_SELECTS = { enhance };
})();
