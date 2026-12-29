(function () {
  var dp = document.querySelector('.dp')
  if (!dp) return
  dp.classList.add('dp-js')
  var taby = [].slice.call(dp.querySelectorAll('[role=tab]'))
  function vyber(id) {
    taby.forEach(function (t) {
      var ano = t.getAttribute('aria-controls') === id, p = document.getElementById(t.getAttribute('aria-controls'))
      t.setAttribute('aria-selected', ano); t.tabIndex = ano ? 0 : -1
      p.setAttribute('role', 'tabpanel'); p.hidden = !ano
    })
  }
  function zAdresy() {
    var id = location.hash.slice(1)
    return taby.some(function (t) { return t.getAttribute('aria-controls') === id }) ? id : null
  }
  taby.forEach(function (t, i) {
    t.addEventListener('click', function (e) {
      e.preventDefault(); var id = t.getAttribute('aria-controls'); vyber(id); history.replaceState(null, '', '#' + id)
    })
    t.addEventListener('keydown', function (e) {
      var k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (k) { e.preventDefault(); var d = taby[(i + k + taby.length) % taby.length]; d.focus(); d.click() }
      else if (e.key === ' ') { e.preventDefault(); t.click() }
    })
  })
  vyber(zAdresy() || 'zamestnanec')
  if (zAdresy()) document.getElementById('postup').scrollIntoView()
  window.addEventListener('hashchange', function () { if (zAdresy()) vyber(zAdresy()) })

  var hlasenie = dp.querySelector('.dp-hlasenie')
  function zaloha(text) {
    var a = document.createElement('textarea'); a.value = text; a.style.position = 'fixed'; a.style.opacity = 0
    document.body.appendChild(a); a.select(); var ok = document.execCommand('copy'); a.remove()
    return ok ? Promise.resolve() : Promise.reject()
  }
  dp.querySelectorAll('.dp-kopirovat').forEach(function (b) {
    var napis = b.querySelector('span'), povodny = napis.textContent, cas
    function ukaz(t) { napis.textContent = hlasenie.textContent = t; clearTimeout(cas); cas = setTimeout(function () { napis.textContent = povodny; hlasenie.textContent = '' }, 2000) }
    b.addEventListener('click', function () {
      var t = b.dataset.text
      ;(navigator.clipboard ? navigator.clipboard.writeText(t).catch(function () { return zaloha(t) }) : zaloha(t))
        .then(function () { ukaz('Skopírované') }, function () { ukaz('Nepodarilo sa') })
    })
  })

  // kúsok za 1 € sa odtrhne, keď k nemu návštevník príde
  var ustrizok = dp.querySelector('.dp-ustrizok')
  if (window.IntersectionObserver) {
    dp.classList.add('dp-anim')
    new IntersectionObserver(function (z, o) { if (z[0].isIntersecting) { ustrizok.classList.add('je'); o.disconnect() } }, { threshold: 0.6 }).observe(ustrizok)
  }

  var f = dp.querySelector('.dp-kalk'), dan = f.querySelector('#dp-dan'), von = f.querySelector('output')
  function rataj() {
    var n = Number(dan.value.replace(/[\s€]/g, '').replace(',', '.')), p = Number(f.querySelector('[name=dp-podiel]:checked').value)
    von.textContent = dan.value.trim() && isFinite(n) && n >= 0 ? (Math.round(n * p) / 100).toLocaleString('sk-SK', { minimumFractionDigits: 2 }) + '\u00a0€' : 'Zadajte sumu'
  }
  f.addEventListener('input', rataj); f.addEventListener('submit', function (e) { e.preventDefault() }); rataj()
})()
