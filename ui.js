/* n0gym - ui.js
 * Utilidades de interfaz: escapado de HTML, avisos y diálogos.
 */
(function (global) {
  'use strict';

  var Forge = (global.Forge = global.Forge || {});
  var t = Forge.i18n.t;

  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var toastTimer = null;

  function toast(message, kind) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.className = 'show' + (kind === 'error' ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = ''; }, kind === 'error' ? 5000 : 2500);
  }

  /* Abre un <dialog> modal con el HTML dado y devuelve una promesa con el valor
   * pasado a close(valor). Si se cierra con Esc o tocando fuera, resuelve null. */
  function openDialog(html, onMount) {
    return new Promise(function (resolve) {
      var dlg = document.createElement('dialog');
      dlg.className = 'dlg';
      dlg.innerHTML = html;
      document.body.appendChild(dlg);

      var result = null;
      function close(value) {
        result = value === undefined ? null : value;
        if (dlg.open) dlg.close();
      }

      dlg.addEventListener('close', function () {
        dlg.remove();
        resolve(result);
      });
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg) close(null); // clic en el fondo
      });

      dlg.showModal();
      if (onMount) onMount(dlg, close);
    });
  }

  /* Diálogo de confirmación. Devuelve true solo si se pulsa el botón de confirmar. */
  function confirmDialog(options) {
    var html =
      '<div class="dlg-body">' +
      '<h2>' + esc(options.title) + '</h2>' +
      '<p>' + esc(options.message) + '</p>' +
      '<div class="dlg-actions">' +
      '<button type="button" class="btn btn-ghost" data-close="no">' + esc(t('Cancel')) + '</button>' +
      '<button type="button" class="btn' + (options.danger ? ' btn-danger' : '') + '" data-close="yes">' +
      esc(options.confirmText || t('OK')) + '</button>' +
      '</div></div>';
    return openDialog(html, function (dlg, close) {
      dlg.addEventListener('click', function (e) {
        var button = e.target.closest('[data-close]');
        if (button) close(button.getAttribute('data-close') === 'yes');
      });
    }).then(function (result) { return result === true; });
  }

  /* Aviso fijo arriba con botones (versión nueva, etc.). Solo hay uno a la vez.
   * actions: [{ label, primary?, href?, run? }]. Cualquier botón cierra el aviso. */
  function notice(message, actions) {
    var old = document.getElementById('notice');
    if (old) old.remove();
    var box = document.createElement('div');
    box.id = 'notice';
    box.className = 'notice';
    box.setAttribute('role', 'status');
    var text = document.createElement('p');
    text.textContent = message;
    box.appendChild(text);
    var row = document.createElement('div');
    row.className = 'notice-actions';
    (actions || []).forEach(function (a) {
      var el = document.createElement(a.href ? 'a' : 'button');
      el.className = 'btn btn-sm' + (a.primary ? '' : ' btn-ghost');
      el.textContent = a.label;
      if (a.href) {
        el.href = a.href;
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
      } else {
        el.type = 'button';
      }
      el.addEventListener('click', function () {
        box.remove();
        if (a.run) a.run();
      });
      row.appendChild(el);
    });
    box.appendChild(row);
    document.body.appendChild(box);
  }

  Forge.ui = {
    esc: esc,
    notice: notice,
    toast: toast,
    openDialog: openDialog,
    confirm: confirmDialog
  };
})(window);
