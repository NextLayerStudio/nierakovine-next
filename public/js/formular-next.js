// Stránka je predgenerovaná, ale formulár potrebuje čerstvý bezpečnostný token a cookie
// z pôvodného systému. Dotiahne ich hneď po načítaní.
(function () {
  var formulare = document.querySelectorAll('form[method="post" i]')
  if (!formulare.length) return
  fetch('/povodny' + location.pathname + location.search, { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.text() : Promise.reject(r.status) })
    .then(function (html) {
      var nove = new DOMParser().parseFromString(html, 'text/html')
      nove.querySelectorAll('form[method="post" i] input[type="hidden"][name]').forEach(function (n) {
        document.querySelectorAll('form[method="post" i] input[type="hidden"][name="' + CSS.escape(n.name) + '"]').forEach(function (s) { if (!s.value || /^(_fg|_token|.*\[_token\])$/.test(s.name)) s.value = n.value })
      })
    })
    .catch(function (e) { console.warn('Formulár: nepodarilo sa načítať bezpečnostný token', e) })
})()
