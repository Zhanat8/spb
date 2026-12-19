/* Калькулятор /spb/. Загружается только по первому клику. Цены и формула — с действующего сайта montazh-izolyacii.ru. */
window.CalcIzol = (() => {
  const STATUSES = [
    ['urgent', 'Да, нужны срочно', 'kalk_srochno'],
    ['soon', 'Да, в ближайшие 1–2 месяца', 'kalk_skoro'],
    ['periodic', 'Да, периодически требуются', 'kalk_periodichno'],
    ['maybe', 'Возможно, потребуются', 'kalk_vozmozhno'],
    ['materials', 'Нужны только материалы / окожушка', 'kalk_materialy'],
    ['none', 'Нет, не нужны', 'kalk_ne_nuzhny'],
    ['isolator', 'Я изолировщик', 'kalk_izolirovshik'],
  ];
  // [id, название, цена]
  const INSULATION = [
    [1, 'Минеральная вата', 8500], [2, 'Базальтовая вата', 9000], [3, 'Каменная вата', 9000], [4, 'Стекловата', 8000],
    [5, 'Вспененный каучук', 100000], [6, 'Теплоизоляционные цилиндры', 42000], [7, 'Навивные цилиндры', 58000],
    [8, 'Навивные цилиндры с фольгой', 65000], [9, 'Вырезные цилиндры', 21000], [10, 'Вырезные цилиндры с фольгой', 23000],
    [11, 'ТЕХ МАТ', 8500], [12, 'Wired mat', 15000], [13, 'Без утеплителя', 0],
  ];
  const COATING = [
    [1, 'Оцинкованная сталь 0,35 мм', 380], [2, 'Оцинкованная сталь 0,5 мм', 495], [3, 'Оцинкованная сталь 0,55 мм', 505],
    [4, 'Оцинкованная сталь 0,8 мм', 700], [5, 'Нержавеющая сталь 0,5 мм', 1250], [6, 'Алюминий 0,5 мм', 650],
    [7, 'Алюминий 0,8 мм', 1050], [0, 'Без покрытия', 0],
  ];
  const HEIGHT = [[1, 'До 2 метров'], [1.5, '2–4 метра'], [1.8, '4–6 метров'], [2, 'Выше 6 метров']];
  const PLACE = ['В помещении', 'На улице', 'В помещении и на улице'];
  const SYSTEM = ['Система отопления', 'Водоснабжение', 'Система теплоснабжения', 'Тепловая сеть', 'Котельная',
    'Тепловой пункт (ИТП, ЦТП)', 'Технологический тр-д', 'Паропровод', 'Нефтепровод', 'Криогенная система', 'Другое'];

  const price = (list, id) => list.find((x) => x[0] === id)[2];

  function cost({ diameter: D, length: L, thickness: T, bends, height, insulation, coating }) {
    const waste = insulation >= 5 && insulation <= 10 ? 1.1 : 1.24;
    const kCoat = coating === 0 ? 0 : coating >= 5 ? 1.5 : 1;
    const kIns = insulation === 5 ? 2 : insulation === 12 ? 4 : 1;
    const insCost = (price(INSULATION, insulation) * (D + T) * T * 3.14 * L * waste) / 1e6;
    const coatCost = (price(COATING, coating) * (D + 2 * T) * 3.14 * L * (coating === 0 ? 0 : 1.1)) / 1000;
    const outer = (D + 2 * T) * 0.00314;
    const base = (L * 100) / ((1 + outer) / (25 * outer));
    const work = base * height * (0.2 * kIns + 0.8 * kCoat) * (1 + (bends / L) * 1.5);
    return { materials: insCost + coatCost, work, total: insCost + coatCost + work };
  }

  const CSS = `
  .ci-o{display:grid;gap:8px;margin-top:18px}
  .ci-o label{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid #cdd2da;border-radius:10px;cursor:pointer}
  .ci-o label:hover,.ci-o :checked+span{color:#b81d38}.ci-o label:has(:checked){border-color:#b81d38;background:#fdf2f4}
  .ci-o input{width:20px;height:20px;margin:0;accent-color:#b81d38;flex:none}
  .ci-g{display:grid;grid-template-columns:1fr 1fr;gap:0 14px;align-items:end}.ci-g .wide{grid-column:1/-1}
  .ci-p{background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #b81d38;border-radius:8px;padding:16px 18px;margin:0 34px 4px 0}
  .ci-p span{display:block;font-size:14px;color:#475569}.ci-p b{display:block;font-size:28px;margin-top:4px}
  .ci-h{margin-top:10px!important;font-size:13px;color:#64748b;text-align:center}
  .ci-s{font-size:14px;color:#565d68}`;
  if (!document.getElementById('ci-css')) {
    const s = document.createElement('style');
    s.id = 'ci-css';
    s.textContent = CSS;
    document.head.append(s);
  }

  const opts = (list) => list.map((x) => (Array.isArray(x) ? `<option value="${x[0]}">${x[1]}</option>` : `<option>${x}</option>`)).join('');
  const rub = (n) => Math.round(n).toLocaleString('ru-RU');

  let mounted = false;

  function mount(root, api) {
    if (mounted) return;
    mounted = true;
    const $ = (s) => root.querySelector(s);
    let status = null;
    let lead = null; // { id, token }: на рабочем сайте выдаёт сервер
    const saved = { diameter: '', len: '', bends: '0', thickness: '50', height: '1', insulation: '1', coating: '2', place: PLACE[0], system: SYSTEM[0] };

    const top = () => root.closest('dialog').scrollTo(0, 0);

    function stepStatus() {
      root.innerHTML = `<p class="ci-s">Шаг 1 из 2</p><h3>Нужны ли вам услуги по тепловой изоляции?</h3>
        <div class="ci-o">${STATUSES.map(([c, t]) => `<label><input type="radio" name="ci-st" value="${c}"${c === status ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
        <button class="b" type="button" id="ci-n">Далее</button><p class="st" role="status"></p>`;
      $('#ci-n').onclick = () => {
        const c = $('[name=ci-st]:checked');
        if (!c) return api.say($('.st'), 'Выберите один из вариантов.', 1);
        status = c.value;
        api.goal(STATUSES.find((s) => s[0] === status)[2]);
        stepParams();
      };
      top();
    }

    function stepParams() {
      root.innerHTML = `<p class="ci-s">Шаг 2 из 2</p><h3>Параметры трубопровода</h3>
        <form class="ci-g" novalidate>
          <label class="f">Диаметр, мм<input name="diameter" inputmode="decimal" placeholder="219"></label>
          <label class="f">Длина, м<input name="len" inputmode="decimal" placeholder="30"></label>
          <label class="f">Отводы, шт<input name="bends" inputmode="numeric"></label>
          <label class="f">Высота работ<select name="height">${opts(HEIGHT)}</select></label>
          <label class="f wide">Утеплитель<select name="insulation">${opts(INSULATION)}</select></label>
          <label class="f" id="ci-t">Толщина, мм<input name="thickness" inputmode="decimal"></label>
          <label class="f">Расположение<select name="place">${opts(PLACE)}</select></label>
          <label class="f wide">Покрытие (окожушка)<select name="coating">${opts(COATING)}</select></label>
          <label class="f wide">Тип системы<select name="system">${opts(SYSTEM)}</select></label>
          <div class="wide"><button class="b" type="submit">Рассчитать</button><p class="st" role="status"></p>
          <button class="lk" type="button" id="ci-b">Назад</button></div>
        </form>`;
      const f = $('form');
      Object.entries(saved).forEach(([k, v]) => { f.elements[k].value = v; });
      const thick = () => { $('#ci-t').style.visibility = f.elements.insulation.value === '13' ? 'hidden' : ''; };
      f.elements.insulation.onchange = thick;
      thick();
      const keep = () => Object.keys(saved).forEach((k) => { saved[k] = f.elements[k].value; });
      $('#ci-b').onclick = () => { keep(); stepStatus(); };
      f.onsubmit = (e) => {
        e.preventDefault();
        keep();
        const num = (k) => Number(String(saved[k]).trim().replace(',', '.') || NaN);
        const p = { diameter: num('diameter'), length: num('len'), bends: num('bends'), thickness: num('thickness'),
          height: num('height'), insulation: num('insulation'), coating: num('coating') };
        if (p.insulation === 13) p.thickness = 0;
        const bad = !(p.diameter > 0) ? ['diameter', 'Укажите диаметр трубы в миллиметрах.']
          : !(p.length > 0) ? ['len', 'Укажите длину трубопровода в метрах.']
          : !(Number.isInteger(p.bends) && p.bends >= 0) ? ['bends', 'Укажите число отводов: 0 или больше.']
          : p.insulation !== 13 && !(p.thickness > 0) ? ['thickness', 'Укажите толщину утеплителя в миллиметрах.'] : null;
        if (bad) { f.elements[bad[0]].focus(); return api.say($('.st'), bad[1], 1); }
        lead = null; // пересчёт = новая запись в БД
        stepResult(cost(p));
      };
      top();
    }

    function stepResult(sum) {
      root.innerHTML = `<div class="ci-p"><span>Ориентировочная стоимость материалов и монтажа:</span><b>~${rub(sum.total)} руб.</b></div>
        <button class="b" type="button" id="ci-m">Получить подробный расчет в MAX</button>
        <p class="ci-h">Разбивка на материалы и монтаж — сразу в чате, без ввода телефона</p><p class="st" id="ci-ms" role="status"></p>
        <button class="lk" type="button" id="ci-e">Нет MAX? Отправить расчет на электронную почту</button>
        <form data-goal="kalk_zayavka_email" hidden novalidate>
          <label class="f">Email *<input name="email" type="email" autocomplete="email" placeholder="name@company.ru"></label>
          <label class="f">Телефон (необязательно)<input name="phone" type="tel" autocomplete="tel" placeholder="+7 (___) ___-__-__"><small>Для консультации инженера по снижению цены</small></label>
          ${document.querySelector('#call .ag').outerHTML}
          <button class="b" type="submit">Отправить на почту</button><p class="st" role="status"></p>
        </form>
        <button class="lk" type="button" id="ci-r">Изменить параметры и пересчитать</button>`;
      $('#ci-m').onclick = () => {
        lead = lead || { id: 482, token: Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => (x % 36).toString(36)).join('') };
        api.goal('kalk_zayavka_max');
        api.toMax(`calc_${lead.id}_${lead.token}`, $('#ci-ms'));
      };
      const f = $('form');
      $('#ci-e').onclick = () => { f.hidden = !f.hidden; };
      $('#ci-r').onclick = stepParams;
      f.onsubmit = (e) => {
        e.preventDefault();
        api.submit(f, () => {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.elements.email.value.trim())) return 'Укажите корректный email.';
          if (f.elements.phone.value && !api.phoneOk(f.elements.phone.value)) return 'Укажите телефон полностью или оставьте поле пустым.';
          return api.agree(f);
        }, 'смета придёт на указанную почту.');
      };
      top();
    }

    stepStatus();
  }

  return { mount, cost };
})();
