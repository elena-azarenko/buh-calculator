'use strict';

const rates = {
  usn: ['УСН «Доходы»', 5000], usnr: ['УСН «Доходы минус расходы»', 6500],
  osno: ['ОСНО', 8000], eshn: ['ЕСХН', 7000], ausn: ['АУСН', 5000], psn: ['ПСН', 5000],
  ipDiscount: ['Снижение базовой цены для ИП, ₽', 1000],
  operation: ['Операция сверх 30, ₽', 50], patent: ['Дополнительный патент, ₽', 2000],
  vatSpecial: ['НДС по специальным ставкам, ₽', 2500], vatRegular: ['НДС по общим ставкам, ₽', 3500],
  vatMixed: ['Раздельный учёт НДС, доплата ₽', 3000],
  payrollMin: ['Зарплата и отчёты, минимум ₽', 2000], payrollPerson: ['Зарплата и отчёты, за человека ₽', 750],
  hrMin: ['Кадровый учёт, минимум ₽', 1000], hrPerson: ['Кадровый учёт, за человека ₽', 500],
  managementBasic: ['ДДС и ОПиУ, ₽', 26000], managementFull: ['Баланс и план-факт с ДДС и ОПиУ, ₽', 46500],
  cash: ['Онлайн-касса, %', 15], foreign: ['ВЭД, %', 30], marketplaces: ['Маркетплейсы, %', 20],
  complex: ['Сложная отрасль, %', 25], primary: ['Подготовка первички, %', 20], branches: ['За подразделение, %', 15]
};

function calculate(input, tariff) {
  const fullBase = tariff[input.tax] - (input.entity === 'ip' ? tariff.ipDiscount : 0);
  const base = Math.max(0, fullBase);
  const operations = Math.max(0, input.operations - 30) * tariff.operation;
  const workload = base + operations;
  const percent = (rate, count = 1) => Math.round(workload * rate * count / 100);
  const regularVat = input.tax === 'osno' || input.vat === 'none' ? 0
    : input.vat === 'special' ? tariff.vatSpecial : tariff.vatRegular;
  return [
    ['Бухгалтерский и налоговый учёт', base],
    ['Операции сверх 30', operations],
    ['Дополнительные патенты и раздельный учёт режимов', (input.patents - Number(input.tax === 'psn')) * tariff.patent],
    ['Доплата за НДС', regularVat],
    ['Раздельный учёт НДС', input.vat === 'mixed' ? tariff.vatMixed : 0],
    ['Зарплата, взносы и отчётность', input.payroll && input.staff ? Math.max(tariff.payrollMin, input.staff * tariff.payrollPerson) : 0],
    ['Кадровое делопроизводство', input.hr && input.staff ? Math.max(tariff.hrMin, input.staff * tariff.hrPerson) : 0],
    ['Управленческий учёт', input.management === 'basic' ? tariff.managementBasic : input.management === 'full' ? tariff.managementFull : 0],
    ['Розница и онлайн-касса', input.cash ? percent(tariff.cash) : 0],
    ['ВЭД и валютные операции', input.foreign ? percent(tariff.foreign) : 0],
    ['Маркетплейсы', input.marketplaces ? percent(tariff.marketplaces) : 0],
    ['Сложная отрасль', input.complex ? percent(tariff.complex) : 0],
    ['Подготовка первичных документов', input.primary ? percent(tariff.primary) : 0],
    ['Обособленные подразделения', percent(tariff.branches, input.branches)]
  ].filter((line, index) => index === 0 || line[1] > 0);
}

if (typeof module !== 'undefined') module.exports = { calculate, rates };

if (typeof document !== 'undefined') {
  const byId = id => document.getElementById(id);
  const form = byId('form');
  const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
  for (const [key, [title, value]] of Object.entries(rates)) {
    const label = document.createElement('label');
    label.className = 'field';
    label.textContent = title;
    const field = document.createElement('input');
    Object.assign(field, { id: 'rate-' + key, type: 'number', min: 0, max: title.endsWith('%') ? 1000 : 10000000, step: 1, defaultValue: value });
    label.append(field);
    byId('rates').append(label);
  }

  const number = id => {
    const field = byId(id);
    return Math.max(+field.min, Math.min(+field.max, Math.trunc(field.valueAsNumber || 0)));
  };
  const selected = id => byId(id).selectedOptions[0].textContent;
  let quote = '';

  function update() {
    const entity = byId('entity').value;
    const taxField = byId('tax');
    const psn = taxField.querySelector('[value="psn"]');
    psn.disabled = entity !== 'ip';
    if (psn.disabled && taxField.value === 'psn') taxField.value = 'usn';
    const tax = taxField.value;
    const allowPatents = entity === 'ip' && tax !== 'ausn';
    const patentField = byId('patents');
    patentField.disabled = !allowPatents;
    patentField.min = tax === 'psn' ? '1' : '0';
    if (tax === 'psn' && +patentField.value < 1) patentField.value = '1';
    const vatField = byId('vat');
    vatField.disabled = tax === 'psn' || tax === 'ausn';
    vatField.querySelector('[value="special"]').disabled = !['usn', 'usnr'].includes(tax);
    if (vatField.selectedOptions[0].disabled || vatField.disabled) vatField.value = 'none';
    const notes = [];
    if (!allowPatents) notes.push(entity !== 'ip' ? 'Патент доступен для ИП.' : 'АУСН применяется без совмещения с патентом.');
    if (allowPatents && tax !== 'psn') notes.push('Укажите число патентов, чтобы добавить ПСН к основному режиму.');
    if (tax === 'osno') notes.push('Обычный учёт НДС входит в базовый тариф ОСНО.');
    byId('taxHint').textContent = notes.join(' ');
    const input = {
      entity, tax, vat: vatField.value, patents: allowPatents ? number('patents') : 0,
      management: byId('management').value
    };
    for (const id of ['operations', 'staff', 'branches']) input[id] = number(id);
    for (const id of ['payroll', 'hr', 'cash', 'foreign', 'marketplaces', 'complex', 'primary']) input[id] = byId(id).checked;

    const tariff = Object.fromEntries(Object.keys(rates).map(key => [key, number('rate-' + key)]));
    const lines = calculate(input, tariff);
    const total = lines.reduce((sum, [, amount]) => sum + amount, 0);
    const range = money.format(Math.round(total * 0.8)) + ' – ' + money.format(Math.round(total * 1.2));
    byId('total').textContent = money.format(total);
    byId('range').textContent = 'Рабочий диапазон ' + range;
    byId('breakdown').replaceChildren(...lines.map(([title, amount]) => {
      const row = document.createElement('div');
      row.className = 'line';
      const label = document.createElement('dt');
      label.textContent = title;
      const price = document.createElement('dd');
      price.textContent = money.format(amount);
      row.append(label, price);
      return row;
    }));

    const notices = [];
    if (input.operations > 500 || input.staff > 50) notices.push('При таком объёме уточните индивидуальный тариф.');
    if (input.operations === 0) notices.push('Применён базовый абонентский тариф. Разовая нулевая отчётность оценивается отдельно.');
    if (tax === 'osno' && input.vat === 'none') notices.push('Базовый тариф ОСНО сохраняется при освобождении от НДС.');
    const notice = byId('notice');
    notice.textContent = notices.join(' ');
    notice.hidden = !notices.length;
    quote = [
      'Бухгалтерское обслуживание · Челябинск',
      selected('entity') + ' · ' + selected('tax') + (input.patents ? ' · Патентов: ' + input.patents : ''),
      'НДС: ' + selected('vat'),
      'Операций в месяц: ' + input.operations + ' · Сотрудников и ГПХ: ' + input.staff,
      ...lines.map(([title, amount]) => title + ' — ' + money.format(amount)),
      'Итого в месяц: ' + money.format(total),
      'Рабочий диапазон: ' + range,
      ...notices
    ].join('\n');
    byId('copyStatus').hidden = true;
    byId('copyFallback').hidden = true;
  }

  form.addEventListener('input', update);
  form.addEventListener('change', event => {
    const field = event.target;
    if (field.type === 'number' && field.value !== '') field.value = number(field.id);
    update();
  });
  form.addEventListener('reset', () => setTimeout(update, 0));
  form.addEventListener('submit', event => event.preventDefault());
  byId('copy').addEventListener('click', async () => {
    const status = byId('copyStatus');
    try {
      await navigator.clipboard.writeText(quote);
      status.textContent = 'Смета скопирована.';
    } catch {
      const field = byId('copyFallback');
      field.value = quote;
      field.hidden = false;
      field.select();
      status.textContent = 'Текст выделен. Используйте Ctrl+C или меню копирования.';
    }
    status.hidden = false;
  });
  update();
}

