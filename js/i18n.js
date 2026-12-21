/*
 * Budgetwise's words in English and Spanish. The language follows the phone: the Android app passes on the app's own
 * language (which can be set apart from the phone's on Android 13 and later), and the browser its first language.
 * Spanish of any region gets Spanish; everything else gets English.
 *
 *   T('Left over')                       the phrase in the current language (English is the key)
 *   T('payday the {d}', { d: 25 })       with its blanks filled in
 *   n(4, 'week')                         a count and its noun: "4 weeks", "4 semanas"
 *
 * Amounts keep Nova's digits (16,500,000) in both languages. Names you type (lines, accounts) stay as typed.
 * Loaded by the page and by Node's tests (tests/i18n.test.js checks every phrase has its Spanish).
 */
(function (root) {
  const ES = {
    // pages and the tab bar
    'Planner': 'Planeador', 'Spending': 'Gastos', 'Balance': 'Balance', 'Settings': 'Ajustes', 'Pages': 'Páginas',

    // a new planner's first lines and accounts (js/store.js)
    'Salary': 'Salario', 'Rent': 'Arriendo', 'Groceries': 'Mercado', 'Transport': 'Transporte', 'Bills': 'Servicios',
    'Phone and internet': 'Celular e internet', 'Emergency fund': 'Fondo de emergencia', 'Credit card': 'Tarjeta de crédito',
    'Debit card': 'Tarjeta débito', 'Cash': 'Efectivo',

    // times
    'never': 'nunca', 'just now': 'justo ahora', '{n} min ago': 'hace {n} min', '{n} h ago': 'hace {n} h',

    // amounts and sums
    "That sum doesn't add up": 'Esa suma no da un resultado', 'Done': 'Listo', 'OK': 'OK', 'Cancel': 'Cancelar',
    'Create': 'Crear', 'Delete': 'Eliminar', 'Remove': 'Quitar', 'Add': 'Agregar', 'Restore': 'Restaurar', 'Untitled': 'Sin nombre',

    // the planner
    'Income': 'Ingresos', 'Expenses': 'Gastos', 'Savings': 'Ahorros', 'Debt': 'Deudas',
    'income': 'ingreso', 'expense': 'gasto', 'saving': 'ahorro', 'debt': 'deuda',
    'Add income': 'Agregar ingreso', 'Add expense': 'Agregar gasto', 'Add saving': 'Agregar ahorro', 'Add debt': 'Agregar deuda',
    'Weekly': 'Semanal', ', rounded up': ', redondeado hacia arriba', 'Same as {line}': 'Igual que {line}',
    'Every month': 'Cada mes', 'Not set': 'Sin valor', 'Changes by month': 'Cambia según el mes', 'Tracked': 'Con presupuesto',
    'Left over': 'Sobrante', 'left over': 'sobrante', 'Where the income goes': 'A dónde va el ingreso',
    'Budget capacity': 'Capacidad del presupuesto',
    '{p} of the income assigned': '{p} del ingreso asignado', '{p} assigned · {q} left': '{p} asignado · {q} libre',
    '{p} assigned · {q} short': '{p} asignado · {q} faltante', 'Nothing planned yet': 'Nada planeado todavía',
    'No income for {v} planned': 'Sin ingresos para {v} planeados',
    'Coming from a backup?': '¿Vienes de una copia de seguridad?',
    'Restore it from Google Drive or a file in Settings, or start filling in this planner.':
      'Restáurala desde Google Drive o un archivo en Ajustes, o empieza a llenar este planeador.',
    'Start fresh': 'Empezar de cero', 'Planners': 'Planeadores', 'Manage this planner': 'Administrar este planeador',
    'payday the {d}': 'pago el {d}', 'New planner': 'Planeador nuevo',
    'How the weeks are counted': 'Cómo se cuentan las semanas',
    'How debt capacity is worked out': 'Cómo se calcula la capacidad de endeudamiento', 'Debt capacity': 'Capacidad de endeudamiento',
    '{p} of the salary': '{p} del salario', '{p} of the income': '{p} del ingreso',
    '{p} assigned · {v} left over': '{p} asignado · {v} de sobrante', '{p} assigned · {v} short': '{p} asignado · faltan {v}',
    '{n} tracked on Spending': '{n} con seguimiento en Gastos', 'Planner sections': 'Secciones del planificador',
    'Each month runs from its payday to the next one. Weekly lines count the Sundays in between.':
      'Cada mes va de su día de pago al siguiente. Las líneas semanales cuentan los domingos que hay entre ambos.',

    // a line
    'Amount': 'Monto', 'Same as': 'Igual a', 'Name': 'Nombre', 'What it is': 'Qué es', 'Kind': 'Tipo', 'Each month': 'Cada mes',
    'Numbers': 'Números', 'Sums': 'Sumas', 'Same every month': 'Igual todos los meses', 'All 12': 'Los 12',
    'Each time': 'Cada vez', 'Times a week': 'Veces por semana', 'Once less': 'Una vez menos', 'Once more': 'Una vez más',
    'Round up': 'Redondear', 'As it comes': 'Tal cual', 'To the thousand': 'Al millar', 'Note': 'Nota',
    'Public transport and a car ride…': 'Transporte público y un carro…', 'The same as': 'Igual a', 'No': 'No',
    'Counts as salary': 'Cuenta como salario', 'A bill': 'Una factura', 'Track a budget': 'Llevar un presupuesto',
    'Section': 'Sección', 'Move up': 'Subir', 'Delete this line': 'Eliminar esta línea', 'New line': 'Línea nueva',
    '{v} in {y}': '{v} en {y}', '{v} saved by {m}': '{v} acumulado a {m}',

    // planners
    'The usual lines, empty': 'Las líneas de siempre, vacías', 'A copy of {y}': 'Una copia de {y}',
    'One planner a year; add as many as you like': 'Un planeador por año; agrega todos los que quieras', 'Year': 'Año',
    'There is a planner for this year already': 'Ya hay un planeador para este año', 'Its months start on payday': 'Sus meses empiezan el día de pago',
    'A year earlier': 'Un año antes', 'A year later': 'Un año después', 'Start from': 'Empezar con',
    "A copy keeps every line and amount; weekly lines follow the new year's weeks.":
      'Una copia conserva cada línea y monto; las líneas semanales siguen las semanas del año nuevo.',
    '{n} lines · left over {v} in the year': '{n} líneas · sobrante de {v} en el año',
    'Move this planner to another year': 'Pasar este planeador a otro año', 'Copy to {y}': 'Copiar a {y}',
    'Delete this planner': 'Eliminar este planeador', 'Delete {y}?': '¿Eliminar {y}?',
    'Its lines and amounts go. Spending and balance stay.': 'Se van sus líneas y montos. Los gastos y el balance se quedan.',

    // weeks and debt capacity
    'Weeks in {m}': 'Semanas de {m}',
    '{m} runs from its payday, {a}, to the next one, {b}. It has {n}: the Sundays in between, as the workbook counted them. Weekly lines multiply by this.':
      '{m} va de su día de pago, {a}, al siguiente, {b}. Tiene {n}: los domingos que hay entre ambos, como los contaba el libro. Las líneas semanales se multiplican por esto.',
    'Payday is the {d}; on a weekend it moves as set in Settings.': 'El pago es el {d}; si cae en fin de semana se mueve según Ajustes.',
    'What is left of the salary after expenses, times {p}: how much a month a new loan could take.':
      'Lo que queda del salario después de los gastos, por {p}: cuánto al mes podría tomar un crédito nuevo.',
    '{p} of the salary. The salary is the income line marked Salary.': '{p} del salario. El salario es la línea de ingreso marcada como Salario.',

    // spending
    'Pay periods': 'Periodos de pago', 'Own budget': 'Presupuesto propio', 'Track another expense': 'Llevar otro gasto',
    'left of {budget}': 'libres de {budget}', 'over {budget}': 'pasado de {budget}',
    'Spent this period': 'Gastado en el periodo', 'of {budget}': 'de {budget}', 'in the budgets': 'en los presupuestos',
    'Budgets {v}': 'Presupuestos {v}', 'Spent so far': 'Gastado hasta hoy', 'Even pace': 'Ritmo parejo',
    'At this pace': 'A este ritmo',
    'Spent so far each day of the pay period, against an even pace': 'Lo gastado cada día del periodo, frente a un ritmo parejo',
    'At this pace the budgets reach {v} by payday, {d} over.': 'A este ritmo los presupuestos llegan a {v} el día de pago: {d} de más.',
    'At this pace the budgets reach {v} by payday, {d} to spare.': 'A este ritmo los presupuestos llegan a {v} el día de pago: sobran {d}.',
    'There is no {y} planner yet, so budgets start at nothing. Add one on the Planner page.':
      'Aún no hay planeador de {y}, así que los presupuestos empiezan en cero. Agrega uno en la página Planeador.',
    'Spending · this pay period': 'Gastos · este periodo de pago', 'Spending · a past pay period': 'Gastos · un periodo pasado',
    'Spending · next pay period': 'Gastos · el próximo periodo',
    'Spent': 'Gastado', 'Bills to pay': 'Por pagar',
    '{v} set aside': '{v} apartados',
    'Set aside for {month}': 'Apartado para {month}', 'paid every {n} months': 'se paga cada {n} meses',
    'Paid': 'Se paga', 'Every 2 months': 'Cada 2 meses', 'Every 3 months': 'Cada 3 meses', 'Paid in': 'Se paga en',
    'The planner keeps its amount every month. Between payments that amount is set aside on the Balance page; in the month it is paid, the months since the last payment come together to tick off once.':
      'El planeador guarda su valor cada mes. Entre pagos, ese valor queda apartado en la página de Balance; el mes en que se paga, los meses desde el último pago se juntan para marcarlos una sola vez.',
    'Type a sum and only its total is kept: 1200000+350000 keeps 1,550,000. Switch to Sums for a keyboard with + and ×.':
      'Escribe una suma y solo se guarda su total: 1200000+350000 guarda 1.550.000. Cambia a Sumas para un teclado con + y ×.',
    "{m}'s budgets and bills count too.": 'Cuentan también los presupuestos y facturas de {m}.',
    'Only {m}': 'Solo {m}', 'With {m}': 'Con {m}',
    "Paid early? Count {m}'s budgets and bills too, so the early pay doesn't show as free. On its payday, {d}, it goes back to one pay period.":
      '¿Te pagaron antes? Cuenta también los presupuestos y facturas de {m}, para que el pago adelantado no se vea como libre. En su día de pago, el {d}, vuelve a un solo periodo.',
    'Net pay a month': 'Salario neto al mes', 'From {v} gross, in Colombia': 'De {v} brutos, en Colombia',
    'Type a gross salary to see what it leaves.': 'Escribe un salario bruto para ver cuánto te queda.',
    'Gross a month': 'Bruto al mes', 'Law': 'Normativa', 'Current law': 'Ley actual', 'Ley de Rescate': 'Ley de Rescate',
    'Ordinary': 'Ordinario', 'Integral': 'Integral', 'Dependents': 'Dependientes', 'Yes, some': 'Sí',
    'Gross salary': 'Salario bruto', 'Health': 'Salud', 'of {v}': 'sobre {v}', 'Solidarity fund': 'Fondo de solidaridad',
    'Withholding tax': 'Retención en la fuente', 'Transport allowance': 'Auxilio de transporte',
    'Up to two minimum wages': 'Hasta dos salarios mínimos', 'Net pay': 'Salario neto',
    'Withholding': 'Retención', 'Procedure 1': 'Procedimiento 1', 'Procedure 2': 'Procedimiento 2',
    'Percentage on your payslip': 'Porcentaje de tu desprendible', 'Allowances not taxed': 'Auxilios no gravados',
    'Benefits paid for you, taxed': 'Beneficios en especie, gravados',
    'Allowances paid in cash that are not income (telework, …) add to the net; benefits paid for you in kind that are taxed (a life insurance, …) only raise the withholding base.':
      'Los auxilios en dinero que no son ingreso (teletrabajo, …) suman al neto; los beneficios en especie gravados (un seguro de vida, …) solo suben la base de retención.',
    'Procedure 2: {p} of {v}': 'Procedimiento 2: {p} de {v}', 'Procedure 1, on {v}': 'Procedimiento 1, sobre {v}',
    "The Ley de Rescate as Congress passed it on 21 December 2026; it still needs the President's signature. From 1 January 2027: minimum wage {w}, UVT {u}. The solidarity fund takes the pension reform's rates from 1 April.":
      'La Ley de Rescate como la aprobó el Congreso el 21 de diciembre de 2026; aún falta la sanción presidencial. Desde el 1 de enero de 2027: salario mínimo {w}, UVT {u}. El fondo de solidaridad toma las tarifas de la reforma pensional desde el 1 de abril.',
    'The law in force in 2026: minimum wage {w}, UVT {u}.': 'La ley vigente en 2026: salario mínimo {w}, UVT {u}.',
    'Free to use until {d}': 'Libre hasta el {d}', 'Free to use': 'Libre para usar', 'Until {d}': 'Hasta el {d}',
    'How free to use is worked out': 'Cómo se calcula lo libre para usar',
    'The budgets and bills still ahead need more than you have to spend.': 'Los presupuestos y facturas que faltan necesitan más de lo que tienes para gastar.',
    'Yours to use once the budgets and bills still ahead are paid.': 'Es tuyo para usar una vez cubiertos los presupuestos y facturas que faltan.',
    'You have to spend': 'Tienes para gastar', 'In your accounts': 'En tus cuentas', 'Saved in the pots': 'Ahorrado en los bolsillos',
    'Savings accounts and investments stay out of it: what is in them is not for spending.': 'Las cuentas de ahorro y las inversiones quedan por fuera: lo que hay en ellas no es para gastar.',
    'Budgets': 'Presupuestos',
    "A budget is the planner's amount for this month, unless you set your own for this period. Expenses you don't track are bills.":
      'Un presupuesto es el monto del planeador para este mes, a menos que pongas uno propio para este periodo. Los gastos que no llevas son facturas.',
    'Expense': 'Gasto', 'No date': 'Sin fecha', '{spent} of {budget} · {left} left': '{spent} de {budget} · quedan {left}',
    'Budget this period': 'Presupuesto de este periodo', "Plan's": 'El del plan',
    'The planner has {v} for this month.': 'El planeador tiene {v} para este mes.',
    'This expense is not in the planner for this year.': 'Este gasto no está en el planeador de este año.',
    'Nothing spent yet': 'Nada gastado aún', 'Stop tracking': 'Dejar de llevarlo', 'New expense': 'Gasto nuevo', 'For': 'Para',
    'What': 'Qué', 'Lunch, a taxi…': 'Almuerzo, un taxi…', 'Day': 'Día', 'Delete this expense': 'Eliminar este gasto',
    'Track an expense': 'Llevar un gasto', 'Its budget comes from the {y} planner': 'Su presupuesto sale del planeador de {y}',
    'Every expense in the planner is tracked already.': 'Ya llevas todos los gastos del planeador.',

    // balance
    'By December: {v}': 'A diciembre: {v}', 'Savings account': 'Cuenta de ahorros', 'Estimate': 'Estimado', 'Today': 'Hoy',
    '×{f} since {when}': '×{f} desde {when}', '{p} a year on average': '{p} al año en promedio',
    'Balance · today': 'Balance · hoy', 'Saved': 'Ahorrado',
    'Accounts': 'Cuentas', 'Add account': 'Agregar cuenta',
    'Left in the budgets': 'Lo que queda en los presupuestos', 'Tick a bill once it is paid.': 'Marca una factura cuando la pagues.',
    'Add savings pot': 'Agregar bolsillo de ahorro', 'Funds': 'Fondos', 'Add fund': 'Agregar fondo', 'Add salary': 'Agregar salario',
    'To spend from': 'Para gastar', 'Owed on a card': 'Deuda de tarjeta', 'Investment, not counted': 'Inversión, no se cuenta',
    'To spend': 'Para gastar', 'Card debt': 'Tarjeta', 'Invested': 'Inversión',
    'Counts in what you have.': 'Cuenta en lo que tienes.', 'Counts in what you have, and as saved.': 'Cuenta en lo que tienes, y como ahorro.',
    'What you owe on it comes off what you have.': 'Lo que debes en ella se resta de lo que tienes.',
    "Kept apart: it isn't counted in what you have, but a savings pot can count on it.":
      'Va aparte: no se cuenta en lo que tienes, pero un bolsillo de ahorro puede contar con ella.',
    'New account': 'Cuenta nueva', 'Debit card, cash…': 'Tarjeta débito, efectivo…', 'Owed': 'Deuda', 'Delete this account': 'Eliminar esta cuenta',
    'The latest salary': 'El último salario', 'An amount': 'Un monto', 'New savings pot': 'Bolsillo de ahorro nuevo',
    'Mortgage, a trip…': 'Vivienda, un viaje…', 'Fed by the planner line': 'Alimentado por la línea del planeador', 'None': 'Ninguna',
    'Also counts on': 'También cuenta con',
    '{saved} saved + {extras} + {toCome} still to come from the planner this year':
      '{saved} ahorrado + {extras} + {toCome} que faltan del planeador este año',
    'Delete this pot': 'Eliminar este bolsillo', 'Account': 'Cuenta', 'Fund': 'Fondo', 'From the salary history': 'Del historial de salarios',
    'Typed in': 'Escrito a mano', "Added to the pot's year-end estimate": 'Se suma al estimado de fin de año del bolsillo',
    'A bonus…': 'Una prima…', 'New fund': 'Fondo nuevo', 'Pension fund…': 'Fondo de pensiones…', 'Value': 'Valor',
    'Pension': 'Pensión', 'Severance': 'Cesantías', 'Other': 'Otro', 'Delete this fund': 'Eliminar este fondo',
    'New salary': 'Salario nuevo', '{p} on the one before': '{p} sobre el anterior', 'Company': 'Empresa', 'Where': 'Dónde',
    'Since': 'Desde', 'Actual': 'Real', 'Rise on the one before': 'Aumento sobre el anterior', 'Estimated': 'Estimado',
    'Monthly salary': 'Salario mensual',
    'Balance sections': 'Secciones del balance', 'What you have': 'Lo que tienes',
    'In funds': 'En fondos',
    "{p} of December's": '{p} de lo previsto a diciembre', 'Salary now': 'Salario actual', 'since {when}': 'desde {when}',
    'Add your salary to see it over the years.': 'Agrega tu salario para verlo a lo largo de los años.',
    'Salaries': 'Salarios', 'Still to come': 'Por venir',
    'Salary in {y}': 'Salario en {y}', 'Estimate for {y}': 'Estimado para {y}', 'Salary from {when}': 'Salario desde {when}', 'from {when}': 'desde {when}',
    '1 day left': 'queda 1 día', '{n} days left': 'quedan {n} días', 'Paid {d}': 'Pago {d}', 'Day {n} of {t}': 'Día {n} de {t}', 'Payday {d}': 'Próximo pago {d}',

    // settings and backups
    'Google Drive': 'Google Drive',
    'Backups to Google Drive run in the Android app. Here, keep a backup file instead.':
      'Las copias a Google Drive funcionan en la app de Android. Aquí, guarda un archivo de copia.',
    'Working…': 'Trabajando…', 'Not connected. Connect it once, then backups run on their own.':
      'Sin conectar. Conéctalo una vez y las copias se hacen solas.',
    "Couldn't connect: {e}": 'No se pudo conectar: {e}', 'Last try failed: {e}': 'Falló el último intento: {e}', 'Last backup {when} · {size}': 'Última copia {when} · {size}',
    'No backup yet': 'Aún no hay copias', 'Off': 'Nunca', 'Daily': 'Diaria', 'Monthly': 'Mensual',
    'Wi-Fi only': 'Solo Wi-Fi', 'Any network': 'Cualquier red', 'Back up now': 'Copiar ahora', 'Disconnect': 'Desconectar',
    'Connect Google Drive': 'Conectar Google Drive',
    "Google lets the app into Drive only once it's registered in Google Cloud, a one-time setup (see the README). Register it with these two, exactly:":
      'Google deja entrar a la app a Drive solo cuando está registrada en Google Cloud, algo que se hace una vez (mira el README). Regístrala con estos dos datos, tal cual:',
    'Backups, payday and money': 'Copias, día de pago y dinero', 'Google Drive backup': 'Copia en Google Drive',
    'Like a chat app: a copy of everything goes to your own Google Drive, in a Budgetwise folder, as often as you choose. Android also keeps the app in its own phone backup.':
      'Como en una app de chat: una copia de todo va a tu propio Google Drive, en una carpeta Budgetwise, tan seguido como elijas. Android también guarda la app en la copia del teléfono.',
    'Backup file': 'Archivo de copia',
    'Take away or add, in all 12': 'Quitar o sumar, en los 12', 'An amount': 'Un monto', 'Undo': 'Deshacer',
    'Take it away from every month': 'Quitarlo de cada mes', 'Add it to every month': 'Sumarlo a cada mes',
    '{v} taken away from each month: {y} less in {year}.': '{v} menos en cada mes: {y} menos en {year}.',
    '{v} added to each month: {y} more in {year}.': '{v} más en cada mes: {y} más en {year}.',
    'Up to {v} taken away from each month: {y} less in {year}.': 'Hasta {v} menos en cada mes: {y} menos en {year}.',
    '{months} had less, so they stop at 0.': '{months} tenían menos, así que quedan en 0.',
    'Take away or add': 'Quitar o sumar', 'Take it away': 'Quitarlo', 'Add it': 'Sumarlo',
    '{v} taken away: it was {was}, now {now}.': '{v} menos: era {was}, ahora {now}.',
    '{v} added: it was {was}, now {now}.': '{v} más: era {was}, ahora {now}.',
    'It had only {was}, so it stops at 0.': 'Solo tenía {was}, así que queda en 0.',
    'Backing up…': 'Copiando…', 'Backed up': 'Copia hecha', 'Set up Google Drive backup': 'Configurar la copia en Google Drive',
    "Couldn't back up": 'No se pudo hacer la copia', 'Backup settings': 'Ajustes de copia', 'Save a backup': 'Guardar una copia', 'Restore from a file': 'Restaurar desde un archivo',
    'A backup holds every planner, budget, expense, account and salary. Restoring one replaces what is on this phone.':
      'Una copia guarda cada planeador, presupuesto, gasto, cuenta y salario. Restaurar una reemplaza lo que hay en este teléfono.',
    'Payday': 'Día de pago', 'Day of the month': 'Día del mes', 'The month runs from this day to the same day next month':
      'El mes va de este día al mismo día del mes siguiente',
    'A day earlier': 'Un día antes', 'A day later': 'Un día después', 'Friday before': 'Viernes antes', 'Monday after': 'Lunes después',
    'Same day': 'El mismo día',
    "When payday falls on a weekend, it moves to the Friday before (or the Monday after). Changing it changes every month's weeks.":
      'Si el pago cae en fin de semana, se mueve al viernes anterior (o al lunes siguiente). Cambiarlo cambia las semanas de cada mes.',
    'Money': 'Dinero', 'Currency': 'Moneda',
    'Debt capacity is what is left of the salary after expenses, times this share: what a new loan could take each month.':
      'La capacidad de endeudamiento es lo que queda del salario después de los gastos, por este porcentaje: lo que un crédito nuevo podría tomar cada mes.',
    'Your figures stay on this phone, and in your own Google Drive if you turn backups on. Budgetwise has no server.':
      'Tus cifras se quedan en este teléfono, y en tu propio Google Drive si activas las copias. Budgetwise no tiene servidor.',
    'Restore this backup?': '¿Restaurar esta copia?', 'From Google Drive': 'Desde Google Drive',
    'It replaces everything on this phone with the backup: {plans}.': 'Reemplaza todo lo que hay en este teléfono por la copia: {plans}.',
    'planners for {y}': 'planeadores de {y}', 'no planners': 'sin planeadores', 'Made {when}.': 'Hecha el {when}.',
    "Couldn't restore": 'No se pudo restaurar',
    "That isn't a Budgetwise backup. Save one from Settings, or make one from the workbook with tools/import_workbook.py.":
      'Esa no es una copia de Budgetwise. Guarda una desde Ajustes, o crea una desde el libro con tools/import_workbook.py.',
    'Restored': 'Restaurado', 'Everything from the backup is on this phone now.': 'Todo lo de la copia ya está en este teléfono.',
  };

  /** Count words: [English one, English many, Spanish one, Spanish many]. */
  const NOUNS = {
    week: ['week', 'weeks', 'semana', 'semanas'], wk: ['wk', 'wks', 'sem', 'sem'], time: ['time', 'times', 'vez', 'veces'],
    line: ['line', 'lines', 'línea', 'líneas'], month: ['month', 'months', 'mes', 'meses'],
  };

  /** 'es' when the app or the browser is set to Spanish, else 'en'. */
  function detect() {
    try {
      const fromApp = root.MonthAndroid && typeof root.MonthAndroid.locale === 'function' ? root.MonthAndroid.locale() : '';
      const nav = typeof navigator !== 'undefined' ? navigator : {};
      const first = fromApp || (nav.languages && nav.languages[0]) || nav.language || '';
      return /^es(?![a-z])/i.test(String(first).trim()) ? 'es' : 'en'; // es, es-CO, es_419
    } catch (e) {
      return 'en';
    }
  }

  let lang = detect();
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  function T(phrase, vars) {
    let out = lang === 'es' && has(ES, phrase) ? ES[phrase] : phrase;
    if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return out;
  }

  function n(count, noun) {
    const w = NOUNS[noun] || [noun, noun + 's', noun, noun + 's'];
    return `${count} ${w[(lang === 'es' ? 2 : 0) + (count === 1 ? 0 : 1)]}`;
  }

  const api = { T, n, ES, NOUNS, get lang() { return lang; }, setLang(l) { lang = l === 'es' ? 'es' : 'en'; } };
  root.MonthI18n = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
